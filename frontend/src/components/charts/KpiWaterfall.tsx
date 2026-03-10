"use client";
/**
 * KpiWaterfall — Waterfall chart for P&L bridge analysis.
 * Best for: Ingresos → COGS → OpEx → EBITDA → Impuestos → Utilidad Neta.
 *
 * Features:
 *  - Positive bars (green), negative bars (red), total bars (gold)
 *  - Floating bars built from stacked BarChart with invisible base
 *  - Connector lines between bars
 *  - Value labels on every bar
 *  - Custom tooltip with cumulative total
 */
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, Cell, LabelList, ReferenceLine,
} from "recharts";
import type { WaterfallItem } from "./types";
import {
    CHART_GRID_COLOR, CHART_AXIS_COLOR, CHART_TEXT_COLOR,
    CHART_FONT, CHART_COLORS,
} from "./types";

interface KpiWaterfallProps {
    items: WaterfallItem[];
    unit?: string;
    format?: "number" | "currency";
    height?: number;
}

function fmt(v: number, format: string, unit: string): string {
    if (format === "currency") {
        const abs = Math.abs(v);
        if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
        if (abs >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
        return `${v.toFixed(0)}`;
    }
    return `${v.toLocaleString("es-CL", { maximumFractionDigits: 0 })}${unit}`;
}

function CustomTooltip({ active, payload, label, unit, format, cumulative }: any) {
    if (!active || !payload?.length) return null;
    const item = payload.find((p: any) => p.dataKey === "displayValue");
    if (!item) return null;
    return (
        <div
            style={{
                background: "var(--bg-3)",
                border: "1px solid var(--b2)",
                borderRadius: 10,
                padding: "10px 14px",
                fontFamily: CHART_FONT,
                minWidth: 160,
            }}
        >
            <div style={{ fontSize: 10, color: "var(--txt3)", letterSpacing: "0.1em", marginBottom: 6, textTransform: "uppercase" }}>
                {label}
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: item.fill }}>
                {item.value > 0 ? "+" : ""}{fmt(item.value, format, unit ?? "")}
            </div>
            {cumulative?.[label] != null && (
                <div style={{ fontSize: 10, color: "var(--txt3)", marginTop: 4 }}>
                    Acumulado: <span style={{ color: CHART_COLORS.gold }}>
                        {fmt(cumulative[label], format, unit ?? "")}
                    </span>
                </div>
            )}
        </div>
    );
}

export function KpiWaterfall({ items, unit = "", format = "currency", height = 260 }: KpiWaterfallProps) {
    // Build chart data: base (invisible stack) + displayValue (visible bar)
    let running = 0;
    const cumulative: Record<string, number> = {};

    const chartData = items.map(item => {
        const isTotal = item.type === "total";
        const base = isTotal ? 0 : (item.value >= 0 ? running : running + item.value);
        const displayValue = Math.abs(item.value);
        if (!isTotal) running += item.value;
        cumulative[item.label] = running;

        return {
            label: item.label,
            base,
            displayValue,
            originalValue: item.value,
            type: item.type,
            tooltip: item.tooltip,
        };
    });

    const allValues = items.map(i => i.value);
    const minVal = Math.min(0, ...allValues, ...chartData.map(d => d.base));
    const maxVal = Math.max(...chartData.map(d => d.base + d.displayValue));
    const barColor = (d: any) =>
        d.type === "total" ? CHART_COLORS.gold :
            d.originalValue >= 0 ? CHART_COLORS.cyan : CHART_COLORS.red;

    return (
        <ResponsiveContainer width="100%" height={height}>
            <BarChart data={chartData} margin={{ top: 20, right: 16, left: 8, bottom: 0 }} barCategoryGap="22%">
                <CartesianGrid stroke={CHART_GRID_COLOR} strokeDasharray="3 3" vertical={false} />
                <XAxis
                    dataKey="label"
                    tick={{ fill: CHART_TEXT_COLOR, fontSize: 10, fontFamily: CHART_FONT }}
                    axisLine={{ stroke: CHART_AXIS_COLOR }} tickLine={false} dy={6}
                />
                <YAxis
                    tickFormatter={v => fmt(v, format, unit)}
                    tick={{ fill: CHART_TEXT_COLOR, fontSize: 10, fontFamily: CHART_FONT }}
                    axisLine={false} tickLine={false} width={56}
                    domain={[minVal * 1.05, maxVal * 1.1]}
                />
                <ReferenceLine y={0} stroke={CHART_AXIS_COLOR} strokeWidth={1} />
                <Tooltip content={
                    <CustomTooltip unit={unit} format={format} cumulative={cumulative} />
                } cursor={{ fill: "rgba(255,255,255,0.03)" }} />

                {/* Invisible base bar for floating effect */}
                <Bar dataKey="base" stackId="wf" fill="transparent" />

                {/* Visible value bar */}
                <Bar dataKey="displayValue" stackId="wf" radius={[3, 3, 0, 0]}>
                    {chartData.map((d, i) => (
                        <Cell key={i} fill={barColor(d)} opacity={d.type === "total" ? 1 : 0.85} />
                    ))}
                    <LabelList
                        dataKey="originalValue"
                        position="top"
                        formatter={(v: number) => `${v >= 0 ? "+" : ""}${fmt(v, format, unit)}`}
                        style={{ fontSize: 9, fontFamily: CHART_FONT, fill: CHART_TEXT_COLOR }}
                    />
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    );
}
