"use client";

import { useState } from "react";
import { rankFindings, type Finding, type FindingSeverity } from "@/lib/findings";

const TONE: Record<FindingSeverity, { bg: string; border: string; iconColor: string; label: string; labelBg: string }> = {
  critical: {
    bg: "bg-sev-critical-bg",
    border: "border-l-4 border-l-sev-critical",
    iconColor: "text-sev-critical",
    label: "Critical",
    labelBg: "bg-sev-critical/10 text-sev-critical",
  },
  warning: {
    bg: "bg-sev-warning-bg",
    border: "border-l-4 border-l-sev-warning",
    iconColor: "text-sev-warning",
    label: "Watch",
    labelBg: "bg-sev-warning/10 text-sev-warning",
  },
  good: {
    bg: "bg-sev-good-bg",
    border: "border-l-4 border-l-sev-good",
    iconColor: "text-sev-good",
    label: "Healthy",
    labelBg: "bg-sev-good/10 text-sev-good",
  },
  info: {
    bg: "bg-brand-50",
    border: "border-l-4 border-l-brand-500",
    iconColor: "text-brand-500",
    label: "Note",
    labelBg: "bg-brand-500/10 text-brand-500",
  },
};

function SeverityIcon({ severity, className }: { severity: FindingSeverity; className?: string }) {
  if (severity === "critical")
    return (
      <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
        <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  if (severity === "warning")
    return (
      <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    );
  if (severity === "good")
    return (
      <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    );
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

interface FindingsStripProps {
  findings: Finding[];
  loading?: boolean;
  maxVisible?: number;
}

export function FindingsStrip({ findings, loading = false, maxVisible = 3 }: FindingsStripProps) {
  const [expanded, setExpanded] = useState(false);

  if (loading) {
    return (
      <div className="mt-4 space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-xl border border-hairline bg-surface-card" />
        ))}
      </div>
    );
  }
  if (findings.length === 0) return null;
  const ranked = rankFindings(findings);
  const visible = expanded ? ranked : ranked.slice(0, maxVisible);
  const hiddenCount = ranked.length - maxVisible;

  return (
    <div className="mt-4 space-y-3">
      {visible.map((f, i) => {
        const t = TONE[f.severity];
        return (
          <div
            key={i}
            className={`rounded-xl ${t.bg} ${t.border} px-5 py-4 animate-slide-up`}
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="flex items-start gap-3">
              <SeverityIcon severity={f.severity} className={`mt-0.5 shrink-0 ${t.iconColor}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${t.labelBg}`}>
                    {t.label}
                  </span>
                  {f.moneyAtStake && (
                    <span className="text-[11px] font-semibold text-sev-critical">
                      {f.moneyAtStake} at risk
                    </span>
                  )}
                </div>
                <div className="mt-1.5 text-[14px] font-semibold leading-snug text-ink">{f.headline}</div>
                <div className="mt-1 text-[12px] leading-relaxed text-ink-secondary">{f.detail}</div>
                <button className="mt-2.5 inline-flex cursor-default items-center gap-1.5 rounded-lg bg-ink/5 px-3 py-1.5 text-[12px] font-semibold text-ink transition-colors hover:bg-ink/10">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                  </svg>
                  {f.action}
                </button>
              </div>
            </div>
          </div>
        );
      })}
      {!expanded && hiddenCount > 0 && (
        <button
          onClick={() => setExpanded(true)}
          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface-card px-4 py-2.5 text-[13px] font-semibold text-ink-secondary transition-colors hover:bg-surface-app hover:text-ink"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
          Show {hiddenCount} more finding{hiddenCount > 1 ? "s" : ""}
        </button>
      )}
      {expanded && hiddenCount > 0 && (
        <button
          onClick={() => setExpanded(false)}
          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface-card px-4 py-2.5 text-[13px] font-semibold text-ink-secondary transition-colors hover:bg-surface-app hover:text-ink"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="18 15 12 9 6 15" />
          </svg>
          Show fewer
        </button>
      )}
    </div>
  );
}
