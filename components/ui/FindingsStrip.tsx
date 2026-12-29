"use client";

import { useState } from "react";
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
  /** When true, only show critical/warning, deduplicate by report (worst per report), and collapse actions */
  dashboard?: boolean;
}

function dedupeByReport(findings: Finding[]): Finding[] {
  const seen = new Map<string, Finding>();
  for (const f of findings) {
    const existing = seen.get(f.report);
    if (!existing) { seen.set(f.report, f); continue; }
    const SEV: Record<FindingSeverity, number> = { critical: 3, warning: 2, info: 1, good: 0 };
    if (SEV[f.severity] > SEV[existing.severity] || (SEV[f.severity] === SEV[existing.severity] && (f.moneyAtStake ?? 0) > (existing.moneyAtStake ?? 0))) {
      seen.set(f.report, f);
    }
  }
  return [...seen.values()];
}

function ActionToggle({ action }: { action: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}
        className="flex items-center gap-1 text-[11px] font-medium text-ink-tertiary hover:text-ink-secondary transition-colors"
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          className={`transition-transform ${open ? "rotate-90" : ""}`}
        >
          <path d="M9 18l6-6-6-6" />
        </svg>
        What to do
      </button>
      {open && (
        <div className="mt-1.5 text-xs leading-relaxed text-ink-secondary pl-3.5 border-l-2 border-hairline">
          {action}
        </div>
      )}
    </div>
  );
}

export function FindingsStrip({ findings, loading = false, showReportTag = false, dashboard = false }: FindingsStripProps) {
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

  let display = rankFindings(findings);

  if (dashboard) {
    display = display.filter((f) => f.severity === "critical" || f.severity === "warning");
    display = dedupeByReport(display);
    display = rankFindings(display);
  }

  if (display.length === 0) return null;

  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {display.map((f, i) => {
        const t = TONE[f.severity];
        const reportSlug = f.report;
        const reportLabel = REPORT_LABELS[reportSlug] ?? reportSlug;
        const isClickable = showReportTag || dashboard;

        const card = (
          <div className={`rounded-[10px] border border-hairline border-l-4 ${t.border} ${t.bg} p-4 ${isClickable ? "cursor-pointer transition-opacity hover:opacity-90" : ""}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
                <span className={`text-[10px] font-bold uppercase tracking-wider ${t.chip}`}>{t.label}</span>
              </div>
              {(showReportTag || dashboard) && (
                <span className="rounded-full bg-surface-app px-2 py-0.5 text-[10px] font-medium text-ink-tertiary border border-hairline">
                  {reportLabel}
                </span>
              )}
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">{f.headline}</div>
            <div className="mt-1 text-xs leading-relaxed text-ink-secondary">{f.detail}</div>
            {dashboard ? (
              <ActionToggle action={f.action} />
            ) : (
              <div className="mt-2 text-xs text-ink-secondary leading-relaxed">
                <span className="font-medium text-ink-tertiary mr-1">→</span>
                {f.action}
              </div>
            )}
          </div>
        );

        if (isClickable) {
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
