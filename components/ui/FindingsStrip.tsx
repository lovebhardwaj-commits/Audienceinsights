"use client";

import Link from "next/link";
import { rankFindings, REPORT_LABELS, type Finding, type FindingSeverity } from "@/lib/findings";

const TONE: Record<FindingSeverity, { border: string; bg: string; dot: string; chip: string; label: string }> = {
  critical: { border: "border-l-sev-critical", bg: "bg-sev-critical-bg", dot: "bg-sev-critical", chip: "text-sev-critical", label: "Critical" },
  warning: { border: "border-l-sev-warning", bg: "bg-sev-warning-bg", dot: "bg-sev-warning", chip: "text-[#a9781a]", label: "Watch" },
  good: { border: "border-l-sev-good", bg: "bg-sev-good-bg", dot: "bg-sev-good", chip: "text-sev-good", label: "Healthy" },
  info: { border: "border-l-brand-500", bg: "bg-brand-50", dot: "bg-brand-500", chip: "text-brand-700", label: "Note" },
};

interface FindingsStripProps {
  findings: Finding[];
  loading?: boolean;
  showReportTag?: boolean;
}

export function FindingsStrip({ findings, loading = false, showReportTag = false }: FindingsStripProps) {
  if (loading) {
    return (
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-[10px] border border-hairline bg-surface-card" />
        ))}
      </div>
    );
  }
  if (findings.length === 0) return null;
  const ranked = rankFindings(findings);

  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {ranked.map((f, i) => {
        const t = TONE[f.severity];
        const reportSlug = f.report;
        const reportLabel = REPORT_LABELS[reportSlug] ?? reportSlug;

        const card = (
          <div className={`rounded-[10px] border border-hairline border-l-4 ${t.border} ${t.bg} p-4 ${showReportTag ? "cursor-pointer transition-opacity hover:opacity-90" : ""}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
                <span className={`text-[10px] font-bold uppercase tracking-wider ${t.chip}`}>{t.label}</span>
              </div>
              {showReportTag && (
                <span className="rounded-full bg-surface-app px-2 py-0.5 text-[10px] font-medium text-ink-tertiary border border-hairline">
                  {reportLabel}
                </span>
              )}
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">{f.headline}</div>
            <div className="mt-1 text-xs leading-relaxed text-ink-secondary">{f.detail}</div>
            <div className="mt-2 text-xs text-ink-secondary leading-relaxed">
              <span className="font-medium text-ink-tertiary mr-1">→</span>
              {f.action}
            </div>
          </div>
        );

        if (showReportTag) {
          return (
            <Link key={i} href={`/reports/${reportSlug}`} className="block">
              {card}
            </Link>
          );
        }

        return <div key={i}>{card}</div>;
      })}
    </div>
  );
}
