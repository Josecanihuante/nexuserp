"use client";
/**
 * KpiGauge — Semi-circular gauge / speedometer for a single KPI value.
 *
 * Best for: Score BSC, Margen Neto, Ratios de Liquidez, Score General.
 *
 * Features:
 *  - SVG-based semi-circle (180°) with arc segments G/Y/R
 *  - Animated needle rotation from 0 → value on mount
 *  - Inner KPI value + unit + target label
 *  - Fully accessible via aria-valuenow / aria-valuemin / aria-valuemax
 */
import { useEffect, useRef, useState } from "react";
import { CHART_COLORS, TL_COLOR } from "./types";

interface KpiGaugeProps {
    value: number;
    min?: number;
    max?: number;
    /** Traffic light thresholds — determines zone coloring */
    greenAt?: number;
    yellowAt?: number;
    /** "higher" — green zone is above greenAt | "lower" — green below greenAt */
    direction?: "higher" | "lower";
    unit?: string;
    target?: number;
    label?: string;
    size?: number;
}

function polarToXY(cx: number, cy: number, r: number, angleDeg: number) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
    const start = polarToXY(cx, cy, r, startDeg);
    const end = polarToXY(cx, cy, r, endDeg);
    const large = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} 1 ${end.x} ${end.y}`;
}

export function KpiGauge({
    value, min = 0, max = 100, greenAt = 70, yellowAt = 40,
    direction = "higher", unit = "%", target, label = "Score", size = 200,
}: KpiGaugeProps) {
    const [displayed, setDisplayed] = useState(0);
    const animRef = useRef<number>(0);

    useEffect(() => {
        let start: number;
        const duration = 900;
        const from = 0;
        const to = Math.min(Math.max(value, min), max);

        const step = (ts: number) => {
            if (!start) start = ts;
            const p = Math.min((ts - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            setDisplayed(from + (to - from) * eased);
            if (p < 1) animRef.current = requestAnimationFrame(step);
        };
        animRef.current = requestAnimationFrame(step);
        return () => cancelAnimationFrame(animRef.current);
    }, [value, min, max]);

    const cx = size / 2;
    const cy = size * 0.56;
    const r = size * 0.38;
    const trackW = size * 0.06;

    // Map value range [min, max] → angle range [-90°, 90°] (semi-circle)
    const toAngle = (v: number) => -90 + ((v - min) / (max - min)) * 180;

    // Zone angles
    const aStart = -90;
    const aEnd = 90;
    const aGreen = direction === "higher" ? toAngle(greenAt) : toAngle(yellowAt);
    const aYellow = direction === "higher" ? toAngle(yellowAt) : toAngle(greenAt);

    // Traffic light for current value
    const tl = direction === "higher"
        ? value >= greenAt ? "G" : value >= yellowAt ? "Y" : "R"
        : value <= greenAt ? "G" : value <= yellowAt ? "Y" : "R";

    const tlColor = TL_COLOR[tl];
    const valueAngle = toAngle(Math.min(Math.max(displayed, min), max));

    // Needle
    const needleLen = r * 0.82;
    const needlePt = polarToXY(cx, cy, needleLen, valueAngle);

    // Target tick
    const targetAngle = target != null ? toAngle(Math.min(Math.max(target, min), max)) : null;

    return (
        <div
            className="flex flex-col items-center"
            role="meter"
            aria-valuenow={value}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-label={`${label}: ${value}${unit}`}
        >
            <svg width={size} height={size * 0.64}>
                {/* Track background */}
                <path
                    d={arcPath(cx, cy, r, aStart, aEnd)}
                    fill="none"
                    stroke="var(--bg-3)"
                    strokeWidth={trackW}
                    strokeLinecap="round"
                />

                {/* Zone arcs */}
                {direction === "higher" ? (
                    <>
                        <path d={arcPath(cx, cy, r, aStart, aYellow)} fill="none"
                            stroke={TL_COLOR.R} strokeWidth={trackW} opacity={0.5} />
                        <path d={arcPath(cx, cy, r, aYellow, aGreen)} fill="none"
                            stroke={TL_COLOR.Y} strokeWidth={trackW} opacity={0.5} />
                        <path d={arcPath(cx, cy, r, aGreen, aEnd)} fill="none"
                            stroke={TL_COLOR.G} strokeWidth={trackW} opacity={0.5} />
                    </>
                ) : (
                    <>
                        <path d={arcPath(cx, cy, r, aStart, aGreen)} fill="none"
                            stroke={TL_COLOR.G} strokeWidth={trackW} opacity={0.5} />
                        <path d={arcPath(cx, cy, r, aGreen, aYellow)} fill="none"
                            stroke={TL_COLOR.Y} strokeWidth={trackW} opacity={0.5} />
                        <path d={arcPath(cx, cy, r, aYellow, aEnd)} fill="none"
                            stroke={TL_COLOR.R} strokeWidth={trackW} opacity={0.5} />
                    </>
                )}

                {/* Active value arc */}
                <path
                    d={arcPath(cx, cy, r, aStart, valueAngle)}
                    fill="none" stroke={tlColor} strokeWidth={trackW}
                    strokeLinecap="round" opacity={0.9}
                />

                {/* Target tick */}
                {targetAngle !== null && (() => {
                    const outer = polarToXY(cx, cy, r + trackW / 1.5, targetAngle);
                    const inner = polarToXY(cx, cy, r - trackW / 1.5, targetAngle);
                    return (
                        <line
                            x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y}
                            stroke={CHART_COLORS.gold} strokeWidth={2} strokeLinecap="round"
                        />
                    );
                })()}

                {/* Needle */}
                <line
                    x1={cx} y1={cy}
                    x2={needlePt.x} y2={needlePt.y}
                    stroke={tlColor} strokeWidth={2.5} strokeLinecap="round"
                    opacity={0.9}
                />
                <circle cx={cx} cy={cy} r={5}
                    fill={tlColor} stroke="var(--bg-1)" strokeWidth={2}
                />

                {/* Center text */}
                <text x={cx} y={cy + 20}
                    textAnchor="middle" dominantBaseline="middle"
                    fontFamily="'Geist Mono', monospace"
                    fontSize={size * 0.13} fontWeight={700}
                    fill={tlColor}
                >
                    {value.toLocaleString("es-CL", { maximumFractionDigits: 1 })}{unit}
                </text>
                <text x={cx} y={cy + 32}
                    textAnchor="middle" dominantBaseline="middle"
                    fontFamily="'Geist Mono', monospace"
                    fontSize={size * 0.055}
                    fill="rgba(255,255,255,0.3)"
                >
                    {label}
                </text>

                {/* Min / max labels */}
                <text x={cx - r - 4} y={cy + 6}
                    textAnchor="end" fontFamily="'Geist Mono', monospace" fontSize={size * 0.05}
                    fill="rgba(255,255,255,0.2)">
                    {min}
                </text>
                <text x={cx + r + 4} y={cy + 6}
                    textAnchor="start" fontFamily="'Geist Mono', monospace" fontSize={size * 0.05}
                    fill="rgba(255,255,255,0.2)">
                    {max}
                </text>
            </svg>

            {target != null && (
                <div className="font-mono text-[10px] mt-1" style={{ color: "var(--txt3)" }}>
                    Meta:{" "}
                    <span style={{ color: CHART_COLORS.gold }}>
                        {target.toLocaleString("es-CL")}{unit}
                    </span>
                </div>
            )}
        </div>
    );
}
