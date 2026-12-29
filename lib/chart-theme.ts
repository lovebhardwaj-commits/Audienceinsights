export const CHART_INK = {
  primary: "var(--chart-ink, #0f172a)",
  secondary: "var(--chart-ink-secondary, #475569)",
  muted: "var(--chart-ink-muted, #94a3b8)",
} as const;

export const CHART_CHROME = {
  surface: "var(--chart-surface, #f8fafc)",
  gridline: "var(--chart-gridline, #e2e8f0)",
  axis: "var(--chart-axis, #cbd5e1)",
} as const;

/** Fixed-order categorical palette — assign by position, never cycle past index 7. */
export const CATEGORICAL_PALETTE = [
  "#1E40AF", // 1 deep blue (primary)
  "#0891b2", // 2 cyan
  "#D97706", // 3 amber (accent)
  "#059669", // 4 emerald
  "#7c3aed", // 5 violet
  "#dc2626", // 6 red
  "#db2777", // 7 pink
  "#ea580c", // 8 orange
] as const;

/** For an unavoidable catch-all bucket ("Other", "Unknown") — never a hue slot. */
export const CHART_OTHER_COLOR = CHART_INK.muted;

export const STATUS_COLORS = {
  good: "#22c55e",
  warning: "#f59e0b",
  serious: "#ec835a",
  critical: "#ef4444",
} as const;

export interface FoldedSeries<T> {
  key: string;
  label: string;
  value: number;
  color: string;
  source: T[];
}

export function foldTopNPlusOther<T>(
  items: T[],
  maxDistinct: number,
  getKey: (item: T) => string,
  getLabel: (item: T) => string,
  getValue: (item: T) => number
): FoldedSeries<T>[] {
  const sorted = [...items].sort((a, b) => getValue(b) - getValue(a));
  const kept = sorted.slice(0, maxDistinct);
  const overflow = sorted.slice(maxDistinct);

  const folded: FoldedSeries<T>[] = kept.map((item, i) => ({
    key: getKey(item),
    label: getLabel(item),
    value: getValue(item),
    color: CATEGORICAL_PALETTE[i % CATEGORICAL_PALETTE.length],
    source: [item],
  }));

  if (overflow.length > 0) {
    folded.push({
      key: "__other__",
      label: `Other (${overflow.length})`,
      value: overflow.reduce((sum, item) => sum + getValue(item), 0),
      color: CHART_OTHER_COLOR,
      source: overflow,
    });
  }

  return folded;
}

/** Semantic reach-composition colors. */
export const REACH_COLORS = {
  new: "#1E40AF",
  existing: "#D97706",
  engaged: "#7c3aed",
} as const;

/** Overlap chart colors */
export const OVERLAP_COLORS = {
  unique: "#1E40AF",
  shared: "#D97706",
} as const;

/** Neutral spend bar color */
export const SPEND_COLOR = "#94a3b8";

/** Attribution window colors */
export const CONVERSION_COLORS = {
  sameDay: "#1E40AF",
  week: "#0891b2",
  month: "#D97706",
  upliftLine: "#f59e0b",
} as const;
