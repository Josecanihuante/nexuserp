"""
finance.py — Finance Module REST API
NexusERP · Developer Backend · 2026-03-09

Endpoints:
  Chart of Accounts  → GET/POST/PUT /accounts
  Journal Entries    → GET/POST /journals, POST /journals/{id}/void
  Invoices           → GET/POST /invoices, POST /invoices/{id}/pay, /void
  Budget             → GET/POST /budget, GET /budget/variance
  Reports            → GET /reports/trial-balance, /p-and-l, /ar-aging
"""
from __future__ import annotations

from datetime import date
from typing import Any, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Body
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from decimal import Decimal

from app.core.database import get_db
from app.core.security import require_permission
from app.models import Account, JournalEntry, JournalLine, Invoice, Budget, Customer
from app.services.finance_service import (
    list_accounts, create_account, update_account,
    create_journal_entry, void_journal_entry, list_journal_entries,
    create_invoice, register_payment, void_invoice, list_invoices,
    get_trial_balance, get_income_statement, get_accounts_receivable_aging,
    get_budget_variance, get_account_or_404,
)

router = APIRouter()


# ══════════════════════════════════════════════════════════════════════════════
# ── Schemas (local DTOs) ─────────────────────────────────────────────────────
# ══════════════════════════════════════════════════════════════════════════════

class _Base(BaseModel):
    model_config = {"from_attributes": True}


class AccountIn(_Base):
    number: str = Field(..., min_length=1, max_length=20, examples=["1-1100"])
    name: str = Field(..., min_length=1, max_length=200, examples=["Caja"])
    account_type: str = Field(..., examples=["Bank"])
    parent_id: Optional[uuid.UUID] = None
    currency: str = Field(default="CLP", max_length=3)
    description: Optional[str] = None
    external_id: Optional[str] = None


class AccountUpdate(_Base):
    name: Optional[str] = None
    account_type: Optional[str] = None
    is_active: Optional[bool] = None
    description: Optional[str] = None


class AccountOut(_Base):
    id: uuid.UUID
    number: str
    name: str
    account_type: str
    currency: str
    is_active: bool
    parent_id: Optional[uuid.UUID]
    description: Optional[str]
    external_id: Optional[str]
    created_at: Any


class JournalLineIn(_Base):
    account_number: str
    debit: Decimal = Decimal("0")
    credit: Decimal = Decimal("0")
    memo: Optional[str] = None

    @model_validator(mode="after")
    def check(self):
        if self.debit == 0 and self.credit == 0:
            raise ValueError("Línea debe tener Debe o Haber > 0")
        if self.debit > 0 and self.credit > 0:
            raise ValueError("Línea no puede tener Debe y Haber simultáneamente")
        return self


class JournalLineOut(_Base):
    id: uuid.UUID
    account_id: uuid.UUID
    debit: Decimal
    credit: Decimal
    memo: Optional[str]


class JournalEntryIn(_Base):
    entry_date: date
    memo: str = Field(..., max_length=500)
    lines: list[JournalLineIn] = Field(..., min_length=2)
    external_id: Optional[str] = None
    source_module: str = Field(default="MANUAL")
    status: str = Field(default="posted", pattern="^(draft|posted)$")


class JournalEntryOut(_Base):
    id: uuid.UUID
    entry_date: date
    posting_period: str
    memo: str
    status: str
    source_module: str
    lines: list[JournalLineOut] = []
    created_at: Any


class InvoiceIn(_Base):
    customer_id: uuid.UUID
    invoice_number: str = Field(..., max_length=50)
    issue_date: date
    due_date: Optional[date] = None
    product: Optional[str] = None
    quantity: Optional[int] = None
    unit_price: Optional[Decimal] = None
    subtotal: Decimal = Field(..., ge=0)
    tax_amount: Decimal = Field(default=Decimal("0"), ge=0)
    total: Decimal = Field(..., ge=0)
    currency: str = Field(default="CLP", max_length=3)
    memo: Optional[str] = None
    status: str = Field(default="posted", pattern="^(draft|posted)$")

    @model_validator(mode="after")
    def check_total(self):
        expected = self.subtotal + self.tax_amount
        if abs(self.total - expected) > Decimal("0.01"):
            raise ValueError(f"total ({self.total}) debe ser subtotal + IVA ({expected})")
        return self


class InvoiceOut(_Base):
    id: uuid.UUID
    invoice_number: str
    customer_id: uuid.UUID
    issue_date: date
    due_date: Optional[date]
    posting_period: str
    subtotal: Decimal
    tax_amount: Decimal
    total: Decimal
    currency: str
    status: str
    memo: Optional[str]
    created_at: Any


class InvoiceDetailOut(InvoiceOut):
    customer_name: str = ""


class PaymentIn(_Base):
    payment_account_number: str = Field(..., description="Número de cuenta Caja/Banco")
    payment_date: date
    notes: Optional[str] = None


class VoidIn(_Base):
    reason: str = Field(..., min_length=5, max_length=300)


class BudgetIn(_Base):
    account_id: uuid.UUID
    period_start: date
    amount: Decimal = Field(..., gt=0)
    budget_type: str = Field(default="ORIGINAL", pattern="^(ORIGINAL|REVISED|FORECAST)$")
    currency: str = Field(default="CLP", max_length=3)
    notes: Optional[str] = None


class BudgetOut(_Base):
    id: uuid.UUID
    account_id: uuid.UUID
    period_start: date
    amount: Decimal
    actual_amount: Optional[Decimal]
    budget_type: str
    currency: str
    notes: Optional[str]


class PaginatedOut(_Base):
    items: list[Any]
    total: int
    skip: int
    limit: int


# ══════════════════════════════════════════════════════════════════════════════
# ── Chart of Accounts ─────────────────────────────────────────────────────────
# ══════════════════════════════════════════════════════════════════════════════

@router.get("/accounts", response_model=list[AccountOut], summary="Listar Plan de Cuentas")
async def list_accounts_route(
    account_type: Optional[str] = Query(None, description="Filtrar por tipo de cuenta"),
    include_inactive: bool = Query(False),
    parent_id: Optional[uuid.UUID] = None,
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    """
    Retorna el plan de cuentas del tenant.
    Filtra por tipo (Bank, Income, Expense, Accounts Receivable, etc.)
    """
    accounts = await list_accounts(
        db, current_user._tenant_id,
        account_type=account_type,
        include_inactive=include_inactive,
        parent_id=parent_id,
    )
    return [AccountOut.model_validate(a) for a in accounts]


@router.post("/accounts", response_model=AccountOut, status_code=201,
             summary="Crear Cuenta Contable")
async def create_account_route(
    data: AccountIn,
    current_user=Depends(require_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    account = await create_account(
        db, current_user._tenant_id, current_user.id, data.model_dump()
    )
    await db.commit()
    await db.refresh(account)
    return AccountOut.model_validate(account)


@router.put("/accounts/{account_id}", response_model=AccountOut,
            summary="Actualizar Cuenta Contable")
async def update_account_route(
    account_id: uuid.UUID,
    data: AccountUpdate,
    current_user=Depends(require_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    account = await update_account(
        db, current_user._tenant_id, current_user.id,
        account_id, data.model_dump(exclude_none=True)
    )
    await db.commit()
    await db.refresh(account)
    return AccountOut.model_validate(account)


@router.get("/accounts/{account_id}", response_model=AccountOut,
            summary="Obtener Cuenta por ID")
async def get_account_route(
    account_id: uuid.UUID,
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    account = await get_account_or_404(db, current_user._tenant_id, account_id)
    return AccountOut.model_validate(account)


# ══════════════════════════════════════════════════════════════════════════════
# ── Journal Entries ────────────────────────────────────────────────────────────
# ══════════════════════════════════════════════════════════════════════════════

@router.get("/journals", summary="Listar Asientos Contables")
async def list_journals_route(
    period: Optional[str] = Query(None, examples=["Mar 2026"]),
    status: Optional[str] = Query(None, pattern="^(draft|posted|void)$"),
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    account_number: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    entries, total = await list_journal_entries(
        db, current_user._tenant_id,
        period=period, status_filter=status,
        date_from=date_from, date_to=date_to,
        account_number=account_number,
        skip=skip, limit=limit,
    )
    return {
        "items": [JournalEntryOut.model_validate(e) for e in entries],
        "total": total,
        "skip": skip,
        "limit": limit,
    }


@router.get("/journals/{entry_id}", response_model=JournalEntryOut,
            summary="Obtener Asiento por ID")
async def get_journal_entry_route(
    entry_id: uuid.UUID,
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy.orm import selectinload
    row = (await db.execute(
        select(JournalEntry)
        .where(JournalEntry.id == entry_id, JournalEntry.tenant_id == current_user._tenant_id)
        .options(selectinload(JournalEntry.lines))
    )).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Asiento no encontrado")
    return JournalEntryOut.model_validate(row)


@router.post("/journals", response_model=JournalEntryOut, status_code=201,
             summary="Registrar Asiento Contable")
async def create_journal_entry_route(
    data: JournalEntryIn,
    current_user=Depends(require_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    """
    Registra un asiento contable de doble partida.
    Valida que sum(Debe) = sum(Haber). Si status=posted, es inmutable.
    """
    entry = await create_journal_entry(
        db=db,
        tenant_id=current_user._tenant_id,
        user_id=current_user.id,
        entry_data=data.model_dump(exclude={"lines"}),
        lines_data=[l.model_dump() for l in data.lines],
        status=data.status,
    )
    await db.commit()
    await db.refresh(entry, ["lines"])
    return JournalEntryOut.model_validate(entry)


@router.post("/journals/{entry_id}/void", response_model=JournalEntryOut,
             summary="Anular Asiento Contable")
async def void_journal_entry_route(
    entry_id: uuid.UUID,
    data: VoidIn,
    current_user=Depends(require_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    """
    Anula un asiento posted. Crea automáticamente un asiento de reverso.
    El asiento original queda con status=void (inmutable, para auditoría).
    """
    entry = await void_journal_entry(
        db, current_user._tenant_id, current_user.id, entry_id, data.reason
    )
    await db.commit()
    await db.refresh(entry, ["lines"])
    return JournalEntryOut.model_validate(entry)


# ══════════════════════════════════════════════════════════════════════════════
# ── Invoices ───────────────────────────────────────────────────────────────────
# ══════════════════════════════════════════════════════════════════════════════

@router.get("/invoices", summary="Listar Facturas")
async def list_invoices_route(
    customer_id: Optional[uuid.UUID] = None,
    status: Optional[str] = Query(None, pattern="^(draft|posted|paid|void)$"),
    period: Optional[str] = None,
    overdue_only: bool = False,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=500),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    invoices, total = await list_invoices(
        db, current_user._tenant_id,
        customer_id=customer_id, status_filter=status,
        period=period, overdue_only=overdue_only,
        skip=skip, limit=limit,
    )

    items = []
    for inv in invoices:
        out = InvoiceDetailOut.model_validate(inv)
        if hasattr(inv, "customer") and inv.customer:
            out.customer_name = inv.customer.company_name
        items.append(out)

    return {"items": items, "total": total, "skip": skip, "limit": limit}


@router.get("/invoices/{invoice_id}", response_model=InvoiceDetailOut,
            summary="Obtener Factura por ID")
async def get_invoice_route(
    invoice_id: uuid.UUID,
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy.orm import selectinload
    row = (await db.execute(
        select(Invoice)
        .where(Invoice.id == invoice_id, Invoice.tenant_id == current_user._tenant_id)
        .options(selectinload(Invoice.customer))
    )).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Factura no encontrada")
    out = InvoiceDetailOut.model_validate(row)
    if row.customer:
        out.customer_name = row.customer.company_name
    return out


@router.post("/invoices", response_model=InvoiceOut, status_code=201,
             summary="Emitir Factura")
async def create_invoice_route(
    data: InvoiceIn,
    current_user=Depends(require_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    """
    Emite una factura. Si status=posted, genera automáticamente el asiento AR
    (Cuentas por Cobrar débito / Ingresos crédito).
    Verifica el límite de crédito del cliente.
    """
    invoice = await create_invoice(
        db, current_user._tenant_id, current_user.id, data.model_dump()
    )
    await db.commit()
    await db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)


@router.post("/invoices/{invoice_id}/pay", response_model=InvoiceOut,
             summary="Registrar Pago de Factura")
async def pay_invoice_route(
    invoice_id: uuid.UUID,
    data: PaymentIn,
    current_user=Depends(require_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    """
    Registra el pago de una factura.
    Genera el asiento: Caja/Banco débito / Cuentas por Cobrar crédito.
    """
    invoice = await register_payment(
        db, current_user._tenant_id, current_user.id,
        invoice_id=invoice_id,
        payment_account_number=data.payment_account_number,
        payment_date=data.payment_date,
        notes=data.notes,
    )
    await db.commit()
    await db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)


@router.post("/invoices/{invoice_id}/void", response_model=InvoiceOut,
             summary="Anular Factura")
async def void_invoice_route(
    invoice_id: uuid.UUID,
    data: VoidIn,
    current_user=Depends(require_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    invoice = await void_invoice(
        db, current_user._tenant_id, current_user.id, invoice_id, data.reason
    )
    await db.commit()
    await db.refresh(invoice)
    return InvoiceOut.model_validate(invoice)


# ══════════════════════════════════════════════════════════════════════════════
# ── Budget ──────────────────────────────────────────────────────────────────
# ══════════════════════════════════════════════════════════════════════════════

@router.get("/budget", response_model=list[BudgetOut], summary="Listar Presupuestos")
async def list_budgets_route(
    period_start: Optional[date] = None,
    budget_type: Optional[str] = None,
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    q = select(Budget).where(Budget.tenant_id == current_user._tenant_id)
    if period_start:
        q = q.where(Budget.period_start == period_start)
    if budget_type:
        q = q.where(Budget.budget_type == budget_type)
    q = q.order_by(Budget.period_start.desc())
    rows = (await db.execute(q)).scalars().all()
    return [BudgetOut.model_validate(r) for r in rows]


@router.post("/budget", response_model=BudgetOut, status_code=201,
             summary="Crear Presupuesto")
async def create_budget_route(
    data: BudgetIn,
    current_user=Depends(require_permission("finance:write")),
    db: AsyncSession = Depends(get_db),
):
    # Verify account exists
    await get_account_or_404(db, current_user._tenant_id, data.account_id)
    budget = Budget(
        id=uuid.uuid4(),
        tenant_id=current_user._tenant_id,
        **data.model_dump(),
    )
    db.add(budget)
    await db.commit()
    await db.refresh(budget)
    return BudgetOut.model_validate(budget)


@router.get("/budget/variance", summary="Variación Presupuesto vs Real")
async def budget_variance_route(
    period_start: date = Query(..., description="Primer día del mes, ej: 2026-03-01"),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    """
    Compara el presupuesto vs los valores reales del período.
    Retorna variación en $ y % con semáforo G/Y/R.
    """
    result = await get_budget_variance(db, current_user._tenant_id, period_start)
    return {
        "period_start": str(period_start),
        "items": result,
        "total_variance": sum(r["variance"] for r in result),
        "items_count": len(result),
    }


# ══════════════════════════════════════════════════════════════════════════════
# ── Financial Reports ──────────────────────────────────────────────────────────
# ══════════════════════════════════════════════════════════════════════════════

@router.get("/reports/trial-balance", summary="Balance de Comprobación")
async def trial_balance_route(
    period: Optional[str] = Query(None, description="Período, ej: 'Mar 2026'"),
    date_to: Optional[date] = Query(None),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    """
    Retorna el Balance de Comprobación: suma de Debe/Haber y saldo por cuenta.
    Filtrar por período mensual O por fecha de corte.
    """
    if not period and not date_to:
        raise HTTPException(status_code=422, detail="Debe especificar 'period' o 'date_to'")
    rows = await get_trial_balance(db, current_user._tenant_id, period=period, date_to=date_to)
    total_debit = sum(r["total_debit"] for r in rows)
    total_credit = sum(r["total_credit"] for r in rows)
    return {
        "period": period,
        "date_to": str(date_to) if date_to else None,
        "accounts": rows,
        "totals": {
            "total_debit": total_debit,
            "total_credit": total_credit,
            "balanced": abs(total_debit - total_credit) < 0.01,
        },
        "account_count": len(rows),
    }


@router.get("/reports/p-and-l", summary="Estado de Resultados (P&L)")
async def income_statement_route(
    period: str = Query(..., description="Período contable, ej: 'Mar 2026'"),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    """
    Retorna el Estado de Resultados (Pérdidas y Ganancias) del período.
    Incluye: Ingresos, COGS, Utilidad Bruta, Gastos, EBITDA y Utilidad Neta.
    """
    return await get_income_statement(db, current_user._tenant_id, period)


@router.get("/reports/ar-aging", summary="Antigüedad de Cuentas por Cobrar")
async def ar_aging_route(
    as_of: Optional[date] = Query(None, description="Fecha de corte (default: hoy)"),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    """
    Reporte de antigüedad de CxC.
    Categoriza facturas vencidas en buckets: Corriente, 1-30, 31-60, 61-90, +90 días.
    """
    return await get_accounts_receivable_aging(db, current_user._tenant_id, as_of=as_of)


@router.get("/reports/revenue-by-customer", summary="Ingresos por Cliente")
async def revenue_by_customer_route(
    period: Optional[str] = Query(None),
    top: int = Query(10, ge=1, le=50, description="Top N clientes"),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    """Top clientes por ingresos facturados."""
    q = (
        select(
            Customer.company_name,
            Customer.segment,
            func.count(Invoice.id).label("invoice_count"),
            func.sum(Invoice.subtotal).label("subtotal_sum"),
            func.sum(Invoice.total).label("total_sum"),
        )
        .join(Invoice, Invoice.customer_id == Customer.id)
        .where(
            Invoice.tenant_id == current_user._tenant_id,
            Invoice.status.in_(["posted", "paid"]),
        )
        .group_by(Customer.id, Customer.company_name, Customer.segment)
        .order_by(func.sum(Invoice.total).desc())
        .limit(top)
    )
    if period:
        q = q.where(Invoice.posting_period == period)

    rows = (await db.execute(q)).all()
    total_revenue = sum(float(r.total_sum or 0) for r in rows)
    return {
        "period": period,
        "top": top,
        "items": [
            {
                "customer": r.company_name,
                "segment": r.segment,
                "invoice_count": r.invoice_count,
                "subtotal": float(r.subtotal_sum or 0),
                "total": float(r.total_sum or 0),
                "pct_of_total": round(float(r.total_sum or 0) / total_revenue * 100, 1) if total_revenue else 0,
            }
            for r in rows
        ],
        "grand_total": total_revenue,
    }


@router.get("/reports/cashflow-summary", summary="Resumen de Flujo de Caja")
async def cashflow_summary_route(
    period: str = Query(..., description="Período, ej: 'Mar 2026'"),
    cash_account_prefix: str = Query("1-1", description="Prefijo de cuentas de caja/banco"),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    """
    Resumen simplificado de flujo de caja: entradas vs salidas en cuentas tipo Bank/Cash.
    """
    from sqlalchemy import or_
    q = (
        select(
            func.sum(JournalLine.debit).label("inflows"),
            func.sum(JournalLine.credit).label("outflows"),
        )
        .join(Account, JournalLine.account_id == Account.id)
        .join(JournalEntry, JournalLine.entry_id == JournalEntry.id)
        .where(
            JournalLine.tenant_id == current_user._tenant_id,
            JournalEntry.posting_period == period,
            JournalEntry.status == "posted",
            or_(
                Account.account_type.in_(["Bank", "Cash"]),
                Account.number.like(f"{cash_account_prefix}%"),
            ),
        )
    )
    row = (await db.execute(q)).one()
    inflows = float(row.inflows or 0)
    outflows = float(row.outflows or 0)
    return {
        "period": period,
        "cash_inflows": inflows,
        "cash_outflows": outflows,
        "net_cashflow": inflows - outflows,
        "status": "G" if inflows >= outflows else "R",
    }


# ══════════════════════════════════════════════════════════════════════════════
# ── Dashboard Summary ─────────────────────────────────────────────────────────
# ══════════════════════════════════════════════════════════════════════════════

@router.get("/dashboard", summary="Resumen Financiero para Dashboard")
async def finance_dashboard_route(
    period: str = Query(..., description="Período mensual, ej: 'Mar 2026'"),
    current_user=Depends(require_permission("finance:read")),
    db: AsyncSession = Depends(get_db),
):
    """
    KPIs financieros rápidos para el panel principal del ERP.
    Retorna: revenue, expenses, net, receivables total, overdue count.
    """
    # Revenue = sum of paid+posted invoices
    revenue_q = select(func.sum(Invoice.total)).where(
        Invoice.tenant_id == current_user._tenant_id,
        Invoice.posting_period == period,
        Invoice.status.in_(["posted", "paid"]),
    )
    revenue = float((await db.execute(revenue_q)).scalar_one_or_none() or 0)

    # Overdue invoices
    overdue_q = select(func.count(Invoice.id), func.sum(Invoice.total)).where(
        Invoice.tenant_id == current_user._tenant_id,
        Invoice.status == "posted",
        Invoice.due_date < date.today(),
    )
    overdue_row = (await db.execute(overdue_q)).one()
    overdue_count = overdue_row[0] or 0
    overdue_total = float(overdue_row[1] or 0)

    # Journal entries this period
    journal_q = select(func.count(JournalEntry.id)).where(
        JournalEntry.tenant_id == current_user._tenant_id,
        JournalEntry.posting_period == period,
        JournalEntry.status == "posted",
    )
    journal_count = (await db.execute(journal_q)).scalar_one_or_none() or 0

    # P&L summary
    pnl = await get_income_statement(db, current_user._tenant_id, period)

    return {
        "period": period,
        "revenue": revenue,
        "net_income": pnl["net_income"],
        "net_margin_pct": pnl["net_margin_pct"],
        "total_expenses": pnl["total_expenses"],
        "overdue_invoices": {"count": overdue_count, "total": overdue_total},
        "journal_entries_posted": journal_count,
        "traffic_lights": {
            "revenue": "G" if revenue > 0 else "R",
            "net_income": "G" if pnl["net_income"] >= 0 else "R",
            "overdue": "G" if overdue_count == 0 else ("Y" if overdue_count <= 5 else "R"),
        },
    }
