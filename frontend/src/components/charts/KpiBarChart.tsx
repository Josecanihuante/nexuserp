"use client";
/**
 * KpiBarChart — Grouped / stacked bar chart for period comparison.
 *
 * Best for: Ingresos vs Gastos, Presupuesto vs Real por cuenta,
 *           Comparativa de márgenes por período.
 *
 * Features:
 *  - Traffic-light fill per bar via Cell
 *  - Single or grouped (actual + target/budget) bars
 *  - Custom rounded-top bars via shape prop
 *  - Horizontal mode for long category names
 *  - Animated entry via Recharts animation
 */
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
    Tooltip, Cell, LabelList, Legend,
} from "recharts";
import type { ChartDataPoint } from "./types";
import {
    CHART_GRID_COLOR, CHART_AXIS_COLOR, CHART_TEXT_COLOR,
    CHART_FONT, TL_COLOR, CHART_COLORS,
} from "./types";

interface KpiBarChartProps {
    data: ChartDataPoint[];
    unit?: string;
    format?: "number" | "percent" | "currency";
    showTarget?: boolean;
    horizontal?: boolean;
    height?: number;
    /** Color override — otherwise uses traffic light */
    color?: string;
    showLabels?: boolean;
}

function fmt(v: number, format: string, unit: string): string {
    if (format === "currency") return `$${(v / 1_000_000).toFixed(1)}M`;
    if (format === "percent") return `${v.toFixed(1)}%`;
    return `${v.toLocaleString("es-CL", { maximumFractionDigits: 1 })}${unit}`;
}

function CustomTooltip({ active, payload, label, unit, format }: any) {
    if (!active || !payload?.length) return null;
    return (
        <div
            className="rounded-xl px-3 py-2.5 shadow-2xl"
            style={{
                background: "var(--bg-3)",
                border: "1px solid var(--b2)",
                minWidth: 150,
                fontFamily: CHART_FONT,
            }}
        >
            <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--txt3)" }}>
                {label}
            </div>
            {payload.map((p: any) => (
                <div key={p.dataKey} className="flex items-center gap-2 mb-1">
                    <div className="w-2.5 h-2.5 rounded" style={{ background: p.fill ?? p.color }} />
                    <span className="text-[11px]" style={{ color: "var(--txt2)" }}>
                        {p.name === "value" ? "Real" : "Meta"}:
                    </span>
                    <span className="text-[12px] font-bold" style={{ color: p.fill ?? p.color }}>
                        {fmt(p.value, format, unit ?? "")}
                    </span>
                </div>
            ))}
        </div>
    );
}

// Rounded-top bar shape
function RoundedBar(props: any) {
    const { x, y, width, height, fill } = props;
    const r = Math.min(4, width / 2, height / 2);
    if (height <= 0) return null;
    return (
        <path
            d={`M${x},${y + r} Q${x},${y} ${x + r},${y} L${x + width - r},${y} Q${x + width},${y} ${x + width},${y + r} L${x + width},${y + height} L${x},${y + height} Z`}
            fill={fill} opacity={0.9}
        />
    );
}

export function KpiBarChart({
    data, unit = "", format = "number", showTarget = false,
    horizontal = false, height = 240, color, showLabels = false,
}: KpiBarChartProps) {
    const Layout = horizontal ? BarChart : BarChart;

    return (
        <ResponsiveContainer width="100%" height={height}>
            <BarChart
                data={data}
                layout={horizontal ? "vertical" : "horizontal"}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                barGap={4}
                barCategoryGap="28%"
            >
                <CartesianGrid stroke={CHART_GRID_COLOR} strokeDasharray="3 3"
                    horizontal={!horizontal} vertical={horizontal} />

                {horizontal ? (
                    <>
                        <YAxis dataKey="period" type="category"
                            tick={{ fill: CHART_TEXT_COLOR, fontSize: 10, fontFamily: CHART_FONT }}
                            axisLine={false} tickLine={false} width={90} />
                        <XAxis type="number"
                            tickFormatter={v => fmt(v, format, unit)}
                            tick={{ fill: CHART_TEXT_COLOR, fontSize: 10, fontFamily: CHART_FONT }}
                            axisLine={{ stroke: CHART_AXIS_COLOR }} tickLine={false} />
                    </>
                ) : (
                    <>
                        <XAxis dataKey="period"
                            tick={{ fill: CHART_TEXT_COLOR, fontSize: 10, fontFamily: CHART_FONT }}
                            axisLine={{ stroke: CHART_AXIS_COLOR }} tickLine={false} dy={6} />
                        <YAxis
                            tickFormatter={v => fmt(v, format, unit)}
                            tick={{ fill: CHART_TEXT_COLOR, fontSize: 10, fontFamily: CHART_FONT }}
                            axisLine={false} tickLine={false} width={52} />
                    </>
                )}

                <Tooltip content={<CustomTooltip unit={unit} format={format} />}
                    cursor={{ fill: "rgba(255,255,255,0.03)" }} />

                {/* Actual bars — traffic-light colored */}
                <Bar dataKey="value" name="value" shape={<RoundedBar />}>
                    {data.map((d, i) => (
                        <Cell key={i}
                            fill={color ?? (d.tl ? TL_COLOR[d.tl] : CHART_COLORS.cyan)}
                        />
                    ))}
                    {showLabels && (
                        <LabelList
                            dataKey="value"
                            position={horizontal ? "right" : "top"}
                            formatter={(v: number) => fmt(v, format, unit)}
                            style={{ fontSize: 9, fontFamily: CHART_FONT, fill: CHART_TEXT_COLOR }}
                        />
                    )}
                </Bar>

                {/* Target / budget bars */}
                {showTarget && (
                    <Bar dataKey="target" name="target" shape={<RoundedBar />}
                        fill={`${CHART_COLORS.gold}60`}
                    />
                )}

                {showTarget && (
                    <Legend
                        iconType="square" iconSize={10}
                        wrapperStyle={{ fontSize: 10, fontFamily: CHART_FONT, color: CHART_TEXT_COLOR, paddingTop: 8 }}
                        formatter={(v: string) => v === "value" ? "Real" : "Presupuesto"}
                    />
                )}
            </BarChart>
        </ResponsiveContainer>
    );
}
