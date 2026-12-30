import { formatCompactNumber, formatCurrencyCompact, formatPercent } from "@/lib/format";
import type { CampaignOverlapReport } from "@/lib/reports/campaign-overlap";
import type { FrequencyReport } from "@/lib/reports/frequency";
import type { ConversionWindowsReport } from "@/lib/reports/conversion-windows";

export type FindingSeverity = "critical" | "warning" | "good" | "info";

export interface Finding {
  severity: FindingSeverity;
  report: string;
  entityId?: string;
  headline: string;
  detail: string;
  action: string;
  moneyAtStake?: number;
}

export const REPORT_LABELS: Record<string, string> = {
  "net-new-reach": "New Reach",
  "campaign-overlap": "Overlap",
  "conversion-windows": "Conv. Windows",
  "audience-segments": "Segments",
  "frequency": "Frequency",
  "creative-churn": "Creative Churn",
  "partnership-ads": "Partnership",
};

const SEV_WEIGHT: Record<FindingSeverity, number> = { critical: 3, warning: 2, info: 1, good: 0 };
export function rankFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const m = (b.moneyAtStake ?? 0) - (a.moneyAtStake ?? 0);
    if (m !== 0) return m;
    return SEV_WEIGHT[b.severity] - SEV_WEIGHT[a.severity];
  });
}

function distinguishing(name: string, prefix: string | null): string {
  if (prefix && name.startsWith(prefix)) return name.slice(prefix.length) || name;
  return name;
}

// ── Overlap ──────────────────────────────────────────────────────────────
export function overlapFindings(report: CampaignOverlapReport, prefix: string | null = null): Finding[] {
  const findings: Finding[] = [];
  const accountReach = report.totalAccountReach || 0;
  const accountSpend = report.totalSpend || 0;
  const sumReaches = report.entities.reduce((s, e) => s + e.reach, 0);

  if (accountReach > 0 && sumReaches > accountReach * 1.1) {
    const gapPct = ((sumReaches / accountReach - 1) * 100);
    findings.push({
      severity: "warning",
      report: "campaign-overlap",
      headline: `${gapPct.toFixed(0)}% of your reach is double-counted across campaigns`,
      detail: `You paid to reach ${formatCompactNumber(sumReaches)} but only ${formatCompactNumber(accountReach)} are unique people.`,
      action: "Add exclusion audiences to your top-spending campaigns so they stop competing for the same people.",
    });
  }

  for (const e of report.entities) {
    const uniquePct = 100 - e.overlapPct;
    const spendShare = accountSpend > 0 ? e.spend / accountSpend : 0;
    if (uniquePct < 25 && spendShare > 0.05) {
      const wasted = e.spend * (e.overlapPct / 100);
      findings.push({
        severity: "critical",
        report: "campaign-overlap",
        entityId: e.id,
        headline: `${formatCurrencyCompact(wasted)} wasted — "${distinguishing(e.name, prefix)}" is ${formatPercent(e.overlapPct)} overlap`,
        detail: `Only ${formatPercent(uniquePct)} of this campaign's audience is unique. The rest are already reached by your other campaigns.`,
        action: "Exclude this campaign's audience from your other campaigns, or pause it and shift budget to campaigns with higher unique reach.",
        moneyAtStake: wasted,
      });
    }
  }

  if (findings.length === 0 && report.entities.length > 0) {
    const best = [...report.entities].sort((a, b) => (100 - b.overlapPct) - (100 - a.overlapPct))[0];
    findings.push({
      severity: "good",
      report: "campaign-overlap",
      entityId: best.id,
      headline: "Your campaigns are reaching distinct audiences",
      detail: `"${distinguishing(best.name, prefix)}" leads at ${formatPercent(100 - best.overlapPct)} unique reach.`,
      action: "No action needed. Re-check monthly — overlap creeps up with higher spend.",
    });
  }
  return findings;
}

// ── Frequency ────────────────────────────────────────────────────────────
export function frequencyFindings(report: FrequencyReport, prefix: string | null = null): Finding[] {
  const findings: Finding[] = [];
  for (const c of report.campaigns) {
    let run = 0, maxRun = 0, peak = 0, spikeWeeks = 0;
    for (const w of report.weeks) {
      const f = report.matrix[c.id]?.[w]?.frequency ?? 0;
      if (f >= 5) { run++; maxRun = Math.max(maxRun, run); peak = Math.max(peak, f); spikeWeeks++; }
      else run = 0;
    }
    if (maxRun >= 2) {
      findings.push({
        severity: "critical",
        report: "frequency",
        entityId: c.id,
        headline: `"${distinguishing(c.name, prefix)}" hit ${peak.toFixed(1)}× frequency for ${maxRun} straight weeks`,
        detail: "People are seeing these ads way too often. Performance drops sharply past 4×.",
        action: "Set a frequency cap of 3-4/week, or pause and launch fresh creative.",
      });
    } else if (spikeWeeks >= 1) {
      findings.push({
        severity: "warning",
        report: "frequency",
        entityId: c.id,
        headline: `"${distinguishing(c.name, prefix)}" spiked to ${peak.toFixed(1)}× in ${spikeWeeks === 1 ? "1 week" : `${spikeWeeks} weeks`}`,
        detail: "A single-week spike may be an anomaly, but watch it — overexposure kills ad performance.",
        action: "Monitor this campaign next week. If it stays above 5×, add a frequency cap or rotate creative.",
      });
    }
  }
  if (findings.length === 0 && report.campaigns.length > 0) {
    findings.push({
      severity: "good",
      report: "frequency",
      headline: "No overexposure detected",
      detail: "Every campaign stayed below 5× weekly frequency.",
      action: "No action needed. Watch this as you scale — frequency rises with higher budgets.",
    });
  }
  return findings;
}

// ── Conversion Windows ──────────────────────────────────────────────────
export function conversionFindings(report: ConversionWindowsReport): Finding[] {
  const full = report.weeks.filter((w) => !w.isPartial);
  if (full.length === 0) return [];
  const sameDayAvg = full.reduce((s, w) => s + w.sameDayPct, 0) / full.length;
  if (sameDayAvg >= 85) {
    return [{
      severity: "good",
      report: "conversion-windows",
      headline: `${sameDayAvg.toFixed(0)}% of purchases happen same-day`,
      detail: "1-day attribution captures almost everything. Your ROAS numbers are reliable.",
      action: "Use 1-day click for daily decisions. Switch to 7-day only for campaign launches.",
    }];
  }
  return [{
    severity: "warning",
    report: "conversion-windows",
    headline: `${(100 - sameDayAvg).toFixed(0)}% of purchases take more than a day to close`,
    detail: "Your 1-day ROAS is understating true performance — people are buying after thinking it over.",
    action: "Use 7-day click attribution for budget decisions. 1-day ROAS misses too much.",
  }];
}

// ── Net New Reach ────────────────────────────────────────────────────────
interface NetNewMonthLike { netNewReach: number; netNewPct: number; costPer1kNetNew: number }
export function netNewFindings(report: { months: NetNewMonthLike[] }): Finding[] {
  const months = report.months.filter((m) => m.netNewReach > 0);
  if (months.length < 2) return [];
  const latest = months[months.length - 1];
  if (latest.netNewPct < 40) {
    return [{
      severity: "warning",
      report: "net-new-reach",
      headline: `Only ${formatPercent(latest.netNewPct)} of your reach is new people`,
      detail: `You're paying ${formatCurrencyCompact(latest.costPer1kNetNew)} per 1K new people — most of your budget is re-reaching the same audience.`,
      action: "Broaden targeting on your top 2-3 campaigns and upload new creative variants.",
    }];
  }
  return [{
    severity: "good",
    report: "net-new-reach",
    headline: `${formatPercent(latest.netNewPct)} of your reach is genuinely new`,
    detail: "Your prospecting is healthy — you're finding fresh audience.",
    action: "No action needed. Re-check next month to make sure this holds.",
  }];
}
