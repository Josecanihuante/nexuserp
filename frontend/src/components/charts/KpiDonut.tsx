"use client";
/**
 * KpiDonut — Donut/Pie chart for portfolio composition and distribution.
 * Best for: Distribución de ingresos por cliente, composición de gastos,
 *           Semáforo BSC G/Y/R, estructura de balance.
 *
 * Features:
 *  - Animated arc expansion on mount
 *  - Center slot for title + total value
 *  - Hover: segment lifts with outer glow
 *  - Custom formatted legend with percentages
 *  - Fully responsive via Recharts container
 */
import { useState } from "react";
import {
    ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend, Sector,
} from "recharts";
import { CHART_FONT, CHART_TEXT_COLOR } from "./types";

interface DonutSegment {
    label: string;
    value: number;
    color?: string;
}

interface KpiDonutProps {
    segments: DonutSegment[];
    center?: { title: string; value: string; color?: string };
    height?: number;
    innerRadius?: number;
    outerRadius?: number;
    showLegend?: boolean;
    format?: "number" | "percent" | "currency";
    unit?: string;
}

const DEFAULT_COLORS = [
    "#34d399", "#5b9cf6", "#e8b84b", "#a78bfa",
    "#fb923c", "#f87171", "#22d3ee", "#818cf8",
];

function fmt(v: number, format: string, unit: string): string {
    if (format === "currency") return `$${(v / 1_000_000).toFixed(1)}M`;
    if (format === "percent") return `${v.toFixed(1)}%`;
    return `${v.toLocaleString("es-CL", { maximumFractionDigits: 1 })}${unit}`;
}

function CustomTooltip({ active, payload, format, unit }: any) {
    if (!active || !payload?.length) return null;
    const d = payload[0];
    return (
        <div
            style={{
                background: "var(--bg-3)",
                border: "1px solid var(--b2)",
                borderRadius: 10,
                padding: "10px 14px",
                fontFamily: CHART_FONT,
                minWidth: 150,
            }}
        >
            <div style={{ fontSize: 10, color: "var(--txt3)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>
                {d.name}
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: d.payload.fill }}>
                {fmt(d.value, format, unit ?? "")}
            </div>
            <div style={{ fontSize: 10, color: "var(--txt3)", marginTop: 2 }}>
                {d.payload.percent ? `${(d.payload.percent * 100).toFixed(1)}%` : ""}
            </div>
        </div>
    );
}

function ActiveShape(props: any) {
    const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
    return (
        <Sector
            cx={cx} cy={cy}
            innerRadius={innerRadius - 2}
            outerRadius={outerRadius + 6}
            startAngle={startAngle}
            endAngle={endAngle}
            fill={fill}
            opacity={1}
        />
    );
}

function CustomLegend({ payload, format, unit }: any) {
    const total = payload?.reduce((s: number, p: any) => s + p.payload.value, 0) ?? 1;
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "0 8px" }}>
            {payload?.map((p: any, i: number) => {
                const pct = ((p.payload.value / total) * 100).toFixed(1);
                return (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{
                            width: 8, height: 8, borderRadius: "50%",
                            background: p.color, flexShrink: 0,
                        }} />
                        <span style={{
                            fontSize: 10, fontFamily: CHART_FONT,
                            color: "var(--txt2)", flex: 1, whiteSpace: "nowrap",
                            overflow: "hidden", textOverflow: "ellipsis", maxWidth: 100,
                        }}>
                            {p.value}
                        </span>
                        <span style={{ fontSize: 10, fontFamily: CHART_FONT, color: p.color, fontWeight: 700, marginLeft: "auto" }}>
                            {pct}%
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

export function KpiDonut({
    segments, center, height = 240,
    innerRadius = 58, outerRadius = 85,
    showLegend = true, format = "number", unit = "",
}: KpiDonutProps) {
    const [activeIdx, setActiveIdx] = useState<number | undefined>(undefined);

    const data = segments.map((s, i) => ({
        name: s.label,
        value: s.value,
        fill: s.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length],
    }));

    return (
        <ResponsiveContainer width="100%" height={height}>
            <PieChart>
                <Pie
                    data={data}
                    cx="50%" cy="50%"
                    innerRadius={innerRadius}
                    outerRadius={outerRadius}
                    paddingAngle={2}
                    dataKey="value"
                    activeIndex={activeIdx}
                    activeShape={<ActiveShape />}
                    onMouseEnter={(_, idx) => setActiveIdx(idx)}
                    onMouseLeave={() => setActiveIdx(undefined)}
                    animationBegin={0}
                    animationDuration={700}
                    animationEasing="ease-out"
                >
                    {data.map((d, i) => (
                        <Cell key={i} fill={d.fill} stroke="var(--bg-1)" strokeWidth={2} />
                    ))}
                </Pie>

                {/* Center label */}
                {center && (
                    <text>
                        <tspan
                            x="50%" y="47%" textAnchor="middle"
                            fontFamily={CHART_FONT}
                            fontSize={11}
                            fill="var(--txt3)"
                        >
                            {center.title}
                        </tspan>
                        <tspan
                            x="50%" y="53%"
                            dy="1.2em"
                            textAnchor="middle"
                            fontFamily={CHART_FONT}
                            fontSize={17}
                            fontWeight={700}
                            fill={center.color ?? "var(--txt)"}
                        >
                            {center.value}
                        </tspan>
                    </text>
                )}

                <Tooltip content={<CustomTooltip format={format} unit={unit} />} />

                {showLegend && (
                    <Legend
                        layout="vertical"
                        align="right"
                        verticalAlign="middle"
                        content={<CustomLegend format={format} unit={unit} />}
                    />
                )}
            </PieChart>
        </ResponsiveContainer>
    );
}
