"use client";

import { rankFindings, REPORT_LABELS, type Finding, type FindingSeverity } from "@/lib/findings";

const TONE: Record<FindingSeverity, { dot: string; text: string; label: string }> = {
  critical: { dot: "bg-sev-critical", text: "text-sev-critical", label: "Critical" },
  warning: { dot: "bg-sev-warning", text: "text-[#a9781a]", label: "Watch" },
  good: { dot: "bg-sev-good", text: "text-sev-good", label: "Healthy" },
  info: { dot: "bg-brand-500", text: "text-brand-700", label: "Note" },
};

interface FindingsStripProps {
  findings: Finding[];
  loading?: boolean;
}

export function FindingsStrip({ findings, loading = false }: FindingsStripProps) {
  if (loading) {
    return (
      <div className="mt-4 space-y-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-lg border border-hairline bg-surface-card" />
        ))}
      </div>
    );
  }
  if (findings.length === 0) return null;
  const ranked = rankFindings(findings);

  return (
    <div className="mt-4 space-y-2">
      {ranked.map((f, i) => {
        const t = TONE[f.severity];
        return (
          <div key={i} className="rounded-lg border border-hairline bg-surface-card px-4 py-3">
            <div className="flex items-start gap-3">
              <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                <span className={`h-2 w-2 rounded-full ${t.dot}`} />
                <span className={`text-[10px] font-bold uppercase tracking-wider ${t.text}`}>{t.label}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-ink">{f.headline}</div>
                <div className="mt-0.5 text-xs text-ink-secondary">{f.detail}</div>
                <div className="mt-1 text-xs text-ink-tertiary">
                  <span className="font-medium">→</span> {f.action}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
