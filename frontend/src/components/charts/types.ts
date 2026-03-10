/** Shared types for NexusERP KPI chart components */

export interface ChartDataPoint {
    /** X-axis label, e.g. "Ene 2026" or "2026-03" */
    period: string;
    /** Primary value (actual) */
    value: number;
    /** Target / budget comparison line */
    target?: number;
    /** Traffic light: "G" | "Y" | "R" */
    tl?: string;
    /** Label for tooltip (e.g. formatted currency) */
    label?: string;
}

export interface SparkSeries {
    name: string;
    data: number[];
    color?: string;
}

export interface WaterfallItem {
    label: string;
    value: number;
    /** "positive" | "negative" | "total" */
    type: "positive" | "negative" | "total";
    tooltip?: string;
}

/** Canonical chart color palette from globals.css tokens */
export const CHART_COLORS = {
    gold: "#e8b84b",
    cyan: "#34d399",
    blue: "#5b9cf6",
    purple: "#a78bfa",
    red: "#f87171",
    orange: "#fb923c",
    gray: "#475569",
} as const;

export const TL_COLOR: Record<string, string> = {
    G: "#34d399",
    Y: "#fb923c",
    R: "#f87171",
};

export const CHART_GRID_COLOR = "rgba(255,255,255,0.06)";
export const CHART_AXIS_COLOR = "rgba(255,255,255,0.25)";
export const CHART_TEXT_COLOR = "#475569";
export const CHART_BG = "#0d1117";
export const CHART_FONT = "'Geist Mono', 'Courier New', monospace";
