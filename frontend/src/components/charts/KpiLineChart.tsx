"use client";
/**
 * KpiLineChart — Multi-series time-series line chart for KPI trends.
 * Uses: Recharts LineChart + custom dark tooltip + reference lines.
 *
 * Best for: Margen Neto, ROE, Liquidez, DSO evolution over time.
 *
 * Features:
 *  - Target / goal reference line (dashed gold)
 *  - Traffic-light colored dots at data points
 *  - Custom animated tooltip with variance from target
 *  - Y-axis formatted with unit
 *  - Gradient area fill under the main line
 *  - Responsive container
 */
import {
    ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid,
    Tooltip, ReferenceLine, Legend, Area, ComposedChart, Dot,
} from "recharts";
import type { ChartDataPoint } from "./types";
import {
    CHART_GRID_COLOR, CHART_AXIS_COLOR, CHART_TEXT_COLOR,
    CHART_FONT, TL_COLOR, CHART_COLORS,
} from "./types";

interface KpiLineChartProps {
    data: ChartDataPoint[];
    unit?: string;
    color?: string;
    showTarget?: boolean;
    showArea?: boolean;
    height?: number;
    /** Formato Y-axis: "number" | "percent" | "currency" */
    format?: "number" | "percent" | "currency";
}

function formatValue(v: number, format: string, unit: string): string {
    if (format === "currency") return `$${(v / 1_000_000).toFixed(1)}M`;
    if (format === "percent") return `${v.toFixed(1)}%`;
    return `${v.toLocaleString("es-CL", { maximumFractionDigits: 2 })}${unit}`;
}

function CustomTooltip({ active, payload, label, unit, format }: any) {
    if (!active || !payload?.length) return null;
    const main = payload.find((p: any) => p.dataKey === "value");
    const target = payload.find((p: any) => p.dataKey === "target");
    const tl = main?.payload?.tl ?? "G";
    const diff = main && target ? (main.value - target.value) : null;

    return (
        <div
            className="rounded-xl px-3 py-2.5 shadow-2xl"
            style={{
                background: "var(--bg-3)",
                border: "1px solid var(--b2)",
                minWidth: 160,
                fontFamily: CHART_FONT,
            }}
        >
            <div className="text-[10px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--txt3)" }}>
                {label}
            </div>
            <div className="flex items-baseline gap-1.5 mb-1">
                <div className="w-2 h-2 rounded-full" style={{ background: TL_COLOR[tl] ?? CHART_COLORS.cyan }} />
                <span className="text-[14px] font-bold" style={{ color: TL_COLOR[tl] ?? CHART_COLORS.cyan }}>
                    {main ? formatValue(main.value, format, unit ?? "") : "—"}
                </span>
            </div>
            {target && (
                <div className="text-[10px]" style={{ color: "var(--txt3)" }}>
                    Meta:{" "}
                    <span style={{ color: CHART_COLORS.gold }}>
                        {formatValue(target.value, format, unit ?? "")}
                    </span>
                </div>
            )}
            {diff !== null && (
                <div
                    className="text-[10px] mt-0.5 font-bold"
                    style={{ color: diff >= 0 ? CHART_COLORS.cyan : CHART_COLORS.red }}
                >
                    {diff >= 0 ? "+" : ""}{formatValue(diff, format, unit ?? "")} vs meta
                </div>
            )}
        </div>
    );
}

function TlDot(props: any) {
    const { cx, cy, payload } = props;
    const tl = payload?.tl ?? "G";
    return (
        <Dot
            cx={cx} cy={cy} r={4}
            fill={TL_COLOR[tl] ?? CHART_COLORS.cyan}
            stroke="var(--bg-1)" strokeWidth={2}
        />
    );
}

export function KpiLineChart({
    data, unit = "", color = CHART_COLORS.cyan,
    showTarget = true, showArea = true, height = 240,
    format = "number",
}: KpiLineChartProps) {
    const id = `grad-${color.replace(/[^a-z0-9]/gi, "")}`;

    return (
        <ResponsiveContainer width="100%" height={height}>
            <ComposedChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <defs>
                    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity={0.25} />
                        <stop offset="100%" stopColor={color} stopOpacity={0.0} />
                    </linearGradient>
                </defs>

                <CartesianGrid stroke={CHART_GRID_COLOR} strokeDasharray="3 3" vertical={false} />

                <XAxis
                    dataKey="period"
                    tick={{ fill: CHART_TEXT_COLOR, fontSize: 10, fontFamily: CHART_FONT }}
                    axisLine={{ stroke: CHART_AXIS_COLOR }}
                    tickLine={false}
                    dy={6}
                />
                <YAxis
                    tickFormatter={v => formatValue(v, format, unit)}
                    tick={{ fill: CHART_TEXT_COLOR, fontSize: 10, fontFamily: CHART_FONT }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                />

                <Tooltip
                    content={<CustomTooltip unit={unit} format={format} />}
                    cursor={{ stroke: "var(--b2)", strokeWidth: 1 }}
                />

                {showArea && (
                    <Area
                        type="monotone" dataKey="value"
                        fill={`url(#${id})`} stroke="none"
                    />
                )}

                {showTarget && (
                    <Line
                        type="monotone" dataKey="target"
                        stroke={CHART_COLORS.gold} strokeWidth={1.5}
                        strokeDasharray="5 4"
                        dot={false}
                    />
                )}

                <Line
                    type="monotone" dataKey="value"
                    stroke={color} strokeWidth={2.5}
                    dot={<TlDot />}
                    activeDot={{ r: 6, stroke: "var(--bg-1)", strokeWidth: 2 }}
                />

                {showTarget && (
                    <Legend
                        iconType="line"
                        iconSize={12}
                        wrapperStyle={{ fontSize: 10, fontFamily: CHART_FONT, color: CHART_TEXT_COLOR, paddingTop: 8 }}
                        formatter={(value: string) => value === "value" ? "Real" : "Meta"}
                    />
                )}
            </ComposedChart>
        </ResponsiveContainer>
    );
}
