"use client";
/**
 * KpiSparkline — Compact inline sparkline for KPI tables and dashboards.
 * Pure SVG — no Recharts dependency — for max performance.
 *
 * Best for: BSC KPI table trend column, dashboard summary cards.
 *
 * Features:
 *  - Area chart with gradient fill
 *  - Final-point dot with traffic-light color
 *  - Optional value labels at first and last points
 *  - Micro-animations on data change via CSS clip-path
 */
import { TL_COLOR, CHART_COLORS } from "./types";

interface KpiSparklineProps {
    data: number[];
    width?: number;
    height?: number;
    /** Traffic light for the final value: "G" | "Y" | "R" */
    tl?: string;
    color?: string;
    showLabels?: boolean;
    unit?: string;
    strokeWidth?: number;
}

export function KpiSparkline({
    data, width = 80, height = 28, tl = "G",
    color, showLabels = false, unit = "", strokeWidth = 1.5,
}: KpiSparklineProps) {
    if (!data || data.length < 2) {
        return (
            <div
                style={{ width, height, display: "flex", alignItems: "center", justifyContent: "center" }}
                aria-label="Sin datos"
            >
                <span style={{ fontSize: 9, fontFamily: "monospace", color: "rgba(255,255,255,0.2)" }}>—</span>
            </div>
        );
    }

    const resolvedColor = color ?? TL_COLOR[tl] ?? CHART_COLORS.cyan;
    const pad = showLabels ? { l: 28, r: 28, t: 4, b: 4 } : { l: 2, r: 2, t: 2, b: 2 };
    const w = width - pad.l - pad.r;
    const h = height - pad.t - pad.b;

    const min = Math.min(...data);
    const max = Math.max(...data);
    const rng = max - min || 1;

    const pts = data.map((v, i) => ({
        x: pad.l + (i / (data.length - 1)) * w,
        y: pad.t + h - ((v - min) / rng) * h,
    }));

    const polyline = pts.map(p => `${p.x},${p.y}`).join(" ");
    const area = `M ${pts[0].x},${pad.t + h} L ${polyline} L ${pts[pts.length - 1].x},${pad.t + h} Z`;
    const gradId = `sg-${resolvedColor.replace(/[^a-z0-9]/gi, "")}-${width}`;

    const last = pts[pts.length - 1];
    const first = pts[0];
    const trend = data[data.length - 1] > data[0];

    return (
        <svg
            width={width} height={height}
            aria-label={`Tendencia: ${trend ? "al alza" : "a la baja"}`}
            role="img"
            overflow="visible"
        >
            <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={resolvedColor} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={resolvedColor} stopOpacity={0.0} />
                </linearGradient>
            </defs>

            {/* Area fill */}
            <path d={area} fill={`url(#${gradId})`} />

            {/* Line */}
            <polyline
                points={polyline}
                fill="none"
                stroke={resolvedColor}
                strokeWidth={strokeWidth}
                strokeLinejoin="round"
                strokeLinecap="round"
            />

            {/* End dot */}
            <circle cx={last.x} cy={last.y} r={3}
                fill={resolvedColor} stroke="var(--bg-1)" strokeWidth={1.5}
            />

            {/* Optional labels */}
            {showLabels && (
                <>
                    <text x={first.x} y={first.y - 4}
                        textAnchor="middle" fontSize={8}
                        fontFamily="'Geist Mono', monospace"
                        fill="rgba(255,255,255,0.3)"
                    >
                        {data[0].toLocaleString("es-CL", { maximumFractionDigits: 1 })}{unit}
                    </text>
                    <text x={last.x} y={last.y - 5}
                        textAnchor="middle" fontSize={9}
                        fontFamily="'Geist Mono', monospace"
                        fontWeight={700}
                        fill={resolvedColor}
                    >
                        {data[data.length - 1].toLocaleString("es-CL", { maximumFractionDigits: 1 })}{unit}
                    </text>
                </>
            )}
        </svg>
    );
}
