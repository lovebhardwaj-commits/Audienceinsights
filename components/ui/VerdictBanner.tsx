"use client";

import { type Finding } from "@/lib/findings";
import { formatCurrencyCompact } from "@/lib/format";

interface VerdictBannerProps {
  findings: Finding[];
  loading?: boolean;
  /** When true, deduplicates by report and only counts critical/warning */
  dashboard?: boolean;
}

export function VerdictBanner({ findings, loading = false, dashboard = false }: VerdictBannerProps) {
  if (loading) {
    return (
      <div className="h-14 animate-pulse rounded-[10px] border border-hairline bg-surface-card" />
    );
  }

  let actionable = findings.filter((f) => f.severity === "critical" || f.severity === "warning");

  if (dashboard) {
    const seen = new Map<string, Finding>();
    for (const f of actionable) {
      const existing = seen.get(f.report);
      if (!existing || (f.moneyAtStake ?? 0) > (existing.moneyAtStake ?? 0)) {
        seen.set(f.report, f);
      }
    }
    actionable = [...seen.values()];
  }

  const critical = actionable.filter((f) => f.severity === "critical");
  const warnings = actionable.filter((f) => f.severity === "warning");
  const issueCount = critical.length + warnings.length;
  const totalAtStake = critical.reduce((s, f) => s + (f.moneyAtStake ?? 0), 0);

  if (critical.length > 0) {
    const stakeText = totalAtStake > 0 ? ` — ${formatCurrencyCompact(totalAtStake)} at stake` : "";
    return (
      <div className="rounded-[10px] border border-sev-critical/30 bg-sev-critical-bg px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sev-critical" />
          <span className="text-sm font-semibold text-ink">
            {issueCount} {issueCount === 1 ? "issue needs" : "issues need"} your attention{stakeText} across your campaigns.
          </span>
        </div>
      </div>
    );
  }

  if (warnings.length > 0) {
    return (
      <div className="rounded-[10px] border border-sev-warning/30 bg-sev-warning-bg px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sev-warning" />
          <span className="text-sm font-semibold text-ink">
            Your account is mostly healthy. {warnings.length} {warnings.length === 1 ? "area" : "areas"} to watch.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[10px] border border-sev-good/30 bg-sev-good-bg px-5 py-4">
      <div className="flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-sev-good" />
        <span className="text-sm font-semibold text-ink">
          Your campaigns are running efficiently. No action needed right now.
        </span>
      </div>
    </div>
  );
}
