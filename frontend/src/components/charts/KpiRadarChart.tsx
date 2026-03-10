"use client";
/**
 * KpiRadarChart — Spider/Radar chart for BSC perspective balance.
 * Best for: Score por perspectiva BSC (Financiera/Clientes/Procesos/Aprendizaje).
 *
 * Features:
 *  - Custom polygon fill per series
 *  - Actual vs Target dual-series radar
 *  - Custom outer label with perspective emoji
 *  - Responsive container
 */
import {
    ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis,
    PolarRadiusAxis, Radar, Tooltip, Legend,
} from "recharts";
import { CHART_COLORS, CHART_FONT, CHART_TEXT_COLOR } from "./types";

interface RadarDataPoint {
    perspective: string;
    icon?: string;
    actual: number;
    target?: number;
}

interface KpiRadarChartProps {
    data: RadarDataPoint[];
    height?: number;
}

const PERSPECTIVE_EMOJI: Record<string, string> = {
    Financiera: "💰",
    Clientes: "🤝",
    Procesos: "⚙️",
    Aprendizaje: "🎓",
};

function CustomTooltip({ active, payload, label }: any) {
    if (!active || !payload?.length) return null;
    return (
        <div
            className="rounded-xl px-3 py-2.5 shadow-2xl"
            style={{
                background: "var(--bg-3)",
                border: "1px solid var(--b2)",
                fontFamily: CHART_FONT,
                minWidth: 140,
            }}
        >
            <div className="text-[10px] uppercase tracking-widest font-bold mb-1.5" style={{ color: "var(--txt3)" }}>
                {PERSPECTIVE_EMOJI[label] ?? "📊"} {label}
            </div>
            {payload.map((p: any) => (
                <div key={p.name} className="flex items-center gap-2 text-[12px] mb-0.5">
                    <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
                    <span style={{ color: p.color, fontWeight: 700 }}>
                        {p.name}: {p.value?.toFixed(1)}%
                    </span>
                </div>
            ))}
        </div>
    );
}

function CustomLabel({ x, y, payload }: any) {
    const emoji = PERSPECTIVE_EMOJI[payload.value] ?? "📊";
    return (
        <text
            x={x} y={y}
            textAnchor="middle" dominantBaseline="middle"
            fontSize={11}
            fontFamily={CHART_FONT}
            fill="var(--txt2)"
        >
            {emoji} {payload.value}
        </text>
    );
}

export function KpiRadarChart({ data, height = 300 }: KpiRadarChartProps) {
    const hasTarget = data.some(d => d.target != null);
    return (
        <ResponsiveContainer width="100%" height={height}>
            <RadarChart data={data} margin={{ top: 20, right: 50, bottom: 20, left: 50 }}>
                <PolarGrid stroke="rgba(255,255,255,0.06)" />
                <PolarAngleAxis dataKey="perspective" tick={<CustomLabel />} />
                <PolarRadiusAxis
                    angle={90} domain={[0, 100]} tick={false}
                    stroke="rgba(255,255,255,0.1)" axisLine={false}
                />

                <Radar
                    name="Score Real" dataKey="actual"
                    stroke={CHART_COLORS.cyan} fill={CHART_COLORS.cyan}
                    fillOpacity={0.2} strokeWidth={2}
                />

                {hasTarget && (
                    <Radar
                        name="Meta" dataKey="target"
                        stroke={CHART_COLORS.gold} fill={CHART_COLORS.gold}
                        fillOpacity={0.08} strokeWidth={1.5}
                        strokeDasharray="4 3"
                    />
                )}

                <Tooltip content={<CustomTooltip />} />
                <Legend
                    iconType="circle" iconSize={8}
                    wrapperStyle={{ fontSize: 10, fontFamily: CHART_FONT, color: CHART_TEXT_COLOR }}
                />
            </RadarChart>
        </ResponsiveContainer>
    );
}
