"use client";
/**
 * ChartCard — Wrapper card for any KPI chart.
 * Provides: header with title/subtitle/badge, loading skeleton,
 * empty state, error state and optional action slot.
 */
import { type ReactNode } from "react";

interface ChartCardProps {
    title: string;
    subtitle?: string;
    badge?: string;
    badgeColor?: string;
    /** Right-side slot: period selector, download button, etc. */
    action?: ReactNode;
    children: ReactNode;
    isLoading?: boolean;
    isEmpty?: boolean;
    error?: string | null;
    height?: number;
    className?: string;
}

function SkeletonLine({ w = "100%", h = 12 }: { w?: string | number; h?: number }) {
    return (
        <div
            style={{
                width: w,
                height: h,
                background: "var(--bg-3)",
                borderRadius: 4,
                animation: "pulse 1.5s ease-in-out infinite",
            }}
        />
    );
}

export function ChartCard({
    title, subtitle, badge, badgeColor = "var(--gold)",
    action, children, isLoading, isEmpty, error, height = 280, className = "",
}: ChartCardProps) {
    return (
        <article
            className={`flex flex-col rounded-xl overflow-hidden ${className}`}
            style={{ background: "var(--bg-1)", border: "1px solid var(--b1)" }}
        >
            {/* Header */}
            <div
                className="flex items-start justify-between gap-3 px-5 py-4"
                style={{ borderBottom: "1px solid var(--b1)" }}
            >
                <div className="flex items-start gap-3 min-w-0">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3
                                className="font-serif text-[15px] leading-tight truncate"
                                style={{ color: "var(--txt)" }}
                            >
                                {title}
                            </h3>
                            {badge && (
                                <span
                                    className="font-mono text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full flex-shrink-0"
                                    style={{
                                        color: badgeColor,
                                        background: `${badgeColor}18`,
                                        border: `1px solid ${badgeColor}40`,
                                    }}
                                >
                                    {badge}
                                </span>
                            )}
                        </div>
                        {subtitle && (
                            <p className="text-[10px] font-mono mt-0.5 truncate" style={{ color: "var(--txt3)" }}>
                                {subtitle}
                            </p>
                        )}
                    </div>
                </div>
                {action && <div className="flex-shrink-0">{action}</div>}
            </div>

            {/* Body */}
            <div className="flex-1 p-4" style={{ minHeight: height }}>
                {isLoading ? (
                    <div className="space-y-3 pt-2" aria-label="Cargando gráfico" role="status">
                        <SkeletonLine h={height - 60} />
                        <div className="flex gap-2">
                            <SkeletonLine w="30%" h={10} />
                            <SkeletonLine w="25%" h={10} />
                            <SkeletonLine w="20%" h={10} />
                        </div>
                    </div>
                ) : error ? (
                    <div
                        className="flex flex-col items-center justify-center h-full gap-2 py-8"
                        role="alert"
                    >
                        <span className="text-3xl opacity-40">⚠️</span>
                        <p className="text-[11px] text-center" style={{ color: "var(--red)" }}>
                            {error}
                        </p>
                    </div>
                ) : isEmpty ? (
                    <div
                        className="flex flex-col items-center justify-center h-full gap-2 py-8"
                        role="status"
                        aria-label="Sin datos disponibles"
                    >
                        <span className="text-4xl opacity-25">📈</span>
                        <p className="text-[11px]" style={{ color: "var(--txt3)" }}>
                            Sin datos para este período
                        </p>
                    </div>
                ) : (
                    children
                )}
            </div>

            <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
        </article>
    );
}
