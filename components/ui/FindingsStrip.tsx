"use client";

import { useState } from "react";
import { rankFindings, type Finding, type FindingSeverity } from "@/lib/findings";
import { formatCurrencyCompact } from "@/lib/format";

const SEV_STYLES: Record<FindingSeverity, { banner: string; icon: string; badge: string; badgeLabel: string }> = {
  critical: {
    banner: "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20",
    icon: "text-red-600 dark:text-red-400",
    badge: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400",
    badgeLabel: "Critical",
  },
  warning: {
    banner: "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20",
    icon: "text-amber-600 dark:text-amber-400",
    badge: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400",
    badgeLabel: "Watch",
  },
  good: {
    banner: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20",
    icon: "text-emerald-600 dark:text-emerald-400",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400",
    badgeLabel: "Healthy",
  },
  info: {
    banner: "bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20",
    icon: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400",
    badgeLabel: "Info",
  },
};

const SEV_WEIGHT: Record<FindingSeverity, number> = { critical: 3, warning: 2, info: 1, good: 0 };

function SeverityIcon({ severity }: { severity: FindingSeverity }) {
  if (severity === "good") return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
  );
  if (severity === "critical") return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
  );
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
  );
}

function StatusDot({ severity }: { severity: FindingSeverity }) {
  const colors: Record<FindingSeverity, string> = {
    critical: "bg-red-500",
    warning: "bg-amber-500",
    good: "bg-emerald-500",
    info: "bg-blue-500",
  };
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${colors[severity]}`} />;
}

type ActionGroup = {
  action: string;
  findings: Finding[];
  worstSeverity: FindingSeverity;
  totalMoney: number;
};

function groupByAction(findings: Finding[]): ActionGroup[] {
  const map = new Map<string, Finding[]>();
  for (const f of findings) {
    const existing = map.get(f.action) || [];
    existing.push(f);
    map.set(f.action, existing);
  }
  const groups: ActionGroup[] = [];
  for (const [action, items] of map) {
    const worstSeverity = items.reduce(
      (worst, f) => (SEV_WEIGHT[f.severity] > SEV_WEIGHT[worst] ? f.severity : worst),
      items[0].severity,
    );
    const totalMoney = items.reduce((sum, f) => sum + (f.moneyAtStake ?? 0), 0);
    groups.push({ action, findings: items, worstSeverity, totalMoney });
  }
  return groups.sort((a, b) => {
    const m = b.totalMoney - a.totalMoney;
    if (m !== 0) return m;
    return SEV_WEIGHT[b.worstSeverity] - SEV_WEIGHT[a.worstSeverity];
  });
}

function HeroGroup({ group }: { group: ActionGroup }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const s = SEV_STYLES[group.worstSeverity];
  const lead = group.findings[0];
  const rest = group.findings.slice(1);

  return (
    <div className={`rounded-xl border ${s.banner} p-4`} style={{ boxShadow: "var(--card-shadow, none)" }}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 ${s.icon}`}>
          <SeverityIcon severity={group.worstSeverity} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${s.badge}`}>
              {s.badgeLabel}
            </span>
            {group.totalMoney > 0 && (
              <span className="text-[11px] font-bold text-red-600 dark:text-red-400">
                {formatCurrencyCompact(group.totalMoney)} at risk
              </span>
            )}
          </div>

          <p className="mt-1 text-[15px] font-semibold leading-snug text-ink">{lead.headline}</p>

          <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
            {group.action}
          </p>

          {rest.length > 0 && (
            <div className="mt-3">
              <button
                onClick={() => setDetailsOpen((o) => !o)}
                className="flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-ink-tertiary transition-colors hover:text-ink"
              >
                <svg
                  width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                  strokeLinecap="round" strokeLinejoin="round"
                  className={`transition-transform duration-150 ${detailsOpen ? "rotate-180" : ""}`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
                {detailsOpen ? "Hide details" : `+${rest.length} more with the same issue`}
              </button>
              {detailsOpen && (
                <div className="mt-2 space-y-1.5 pl-0.5">
                  {rest.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-[13px] text-ink-secondary">
                      <StatusDot severity={f.severity} />
                      <span className="min-w-0 flex-1 truncate">{f.headline}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CompactGroup({ group, isFirst }: { group: ActionGroup; isFirst: boolean }) {
  const [open, setOpen] = useState(false);
  const s = SEV_STYLES[group.worstSeverity];
  const lead = group.findings[0];
  const rest = group.findings.slice(1);

  return (
    <div className={`${!isFirst ? "border-t border-hairline" : ""}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-app"
      >
        <StatusDot severity={group.worstSeverity} />
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{lead.headline}</span>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${s.badge}`}>
          {s.badgeLabel}
        </span>
        <svg
          width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round"
          className={`shrink-0 text-ink-tertiary transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="px-4 pb-3 pt-0 space-y-2">
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
            {group.action}
          </p>
          {rest.length > 0 && (
            <div className="space-y-1 pl-0.5">
              {rest.map((f, i) => (
                <div key={i} className="flex items-center gap-2 text-[13px] text-ink-secondary">
                  <StatusDot severity={f.severity} />
                  <span className="min-w-0 flex-1 truncate">{f.headline}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface FindingsStripProps {
  findings: Finding[];
  loading?: boolean;
  maxVisible?: number;
}

export function FindingsStrip({ findings, loading = false }: FindingsStripProps) {
  const [showAll, setShowAll] = useState(false);

  if (loading) {
    return (
      <div className="mt-4">
        <div className="h-16 animate-pulse rounded-xl bg-surface-card" style={{ boxShadow: "var(--card-shadow, none)" }} />
      </div>
    );
  }
  if (findings.length === 0) return null;

  const ranked = rankFindings(findings);
  const groups = groupByAction(ranked);
  const hero = groups[0];
  const rest = groups.slice(1);

  return (
    <div className="mt-4 space-y-2">
      <HeroGroup group={hero} />

      {rest.length > 0 && (
        <div className="rounded-xl border border-hairline bg-surface-card overflow-hidden" style={{ boxShadow: "var(--card-shadow, none)" }}>
          {(showAll ? rest : rest.slice(0, 2)).map((g, i) => (
            <CompactGroup key={i} group={g} isFirst={i === 0} />
          ))}
          {rest.length > 2 && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="flex w-full cursor-pointer items-center justify-center gap-1 border-t border-hairline px-4 py-2 text-[12px] font-semibold text-ink-tertiary transition-colors hover:text-ink"
            >
              {showAll ? "Show fewer" : `+${rest.length - 2} more`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
