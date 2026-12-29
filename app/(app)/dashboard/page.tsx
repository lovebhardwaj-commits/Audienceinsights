"use client";

import { useEffect, useMemo, useRef } from "react";
import { useAccount } from "@/components/providers/AccountProvider";
import { useJsonReport } from "@/lib/hooks/useJsonReport";
import { useStreamingReport } from "@/lib/hooks/useStreamingReport";
import { evictCached } from "@/lib/report-cache";
import { lastNMonths } from "@/lib/dates";
import { VerdictBanner } from "@/components/ui/VerdictBanner";
import { FindingsStrip } from "@/components/ui/FindingsStrip";
import { FreshnessStamp } from "@/components/ui/FreshnessStamp";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { FetchingState } from "@/components/ui/FetchingState";
import { rankFindings, overlapFindings, frequencyFindings, conversionFindings, netNewFindings, type Finding } from "@/lib/findings";
import { REPORTS } from "@/lib/constants";
import Link from "next/link";

import type { CampaignOverlapReport } from "@/lib/reports/campaign-overlap";
import type { FrequencyReport } from "@/lib/reports/frequency";
import type { ConversionWindowsReport } from "@/lib/reports/conversion-windows";

const REPORT_ICONS: Record<string, string> = {
  "net-new-reach": "📊",
  "campaign-overlap": "🔄",
  "conversion-windows": "⏱",
  "audience-segments": "👥",
  "partnership-ads": "🤝",
  "frequency": "📡",
  "creative-churn": "🎨",
};

export default function DashboardPage() {
  const { selectedAccountId } = useAccount();

  const range1m = useMemo(() => lastNMonths(1), []);
  const range3m = useMemo(() => lastNMonths(3), []);

  const overlap = useStreamingReport<CampaignOverlapReport>();
  const frequency = useJsonReport<{ data: FrequencyReport; tokenExpiringSoon: boolean }>();
  const convWindows = useJsonReport<{ data: ConversionWindowsReport; tokenExpiringSoon: boolean }>();
  const netNew = useStreamingReport<{ months: { netNewReach: number; netNewPct: number; costPer1kNetNew: number }[] }>();

  const overlapUrlRef = useRef("");
  const frequencyUrlRef = useRef("");
  const convUrlRef = useRef("");
  const netNewUrlRef = useRef("");

  useEffect(() => {
    if (!selectedAccountId) return;

    const oUrl = `/api/reports/campaign-overlap?accountId=${selectedAccountId}&since=${range1m.since}&until=${range1m.until}&level=campaign&topN=10`;
    overlapUrlRef.current = oUrl;
    overlap.run(oUrl);

    const fUrl = `/api/reports/frequency?accountId=${selectedAccountId}&since=${range1m.since}&until=${range1m.until}`;
    frequencyUrlRef.current = fUrl;
    frequency.run(fUrl);

    const cUrl = `/api/reports/conversion-windows?accountId=${selectedAccountId}&since=${range1m.since}&until=${range1m.until}`;
    convUrlRef.current = cUrl;
    convWindows.run(cUrl);

    const nUrl = `/api/reports/net-new-reach?accountId=${selectedAccountId}&since=${range3m.since}&until=${range3m.until}&lookbackDays=90`;
    netNewUrlRef.current = nUrl;
    netNew.run(nUrl);
  }, [selectedAccountId, range1m, range3m]); // eslint-disable-line react-hooks/exhaustive-deps

  const anyLoading = overlap.loading || frequency.loading || convWindows.loading || netNew.loading;
  const allInitial = overlap.isInitialLoad && frequency.isInitialLoad && convWindows.isInitialLoad && netNew.isInitialLoad;

  const allFindings = useMemo(() => {
    const findings: Finding[] = [];

    if (overlap.data) {
      findings.push(...overlapFindings(overlap.data));
    }
    if (frequency.data?.data) {
      findings.push(...frequencyFindings(frequency.data.data));
    }
    if (convWindows.data?.data) {
      findings.push(...conversionFindings(convWindows.data.data));
    }
    if (netNew.data) {
      findings.push(...netNewFindings(netNew.data));
    }

    return rankFindings(findings);
  }, [overlap.data, frequency.data, convWindows.data, netNew.data]);

  const latestFetchedAt = Math.max(
    overlap.fetchedAt ?? 0,
    frequency.fetchedAt ?? 0,
    convWindows.fetchedAt ?? 0,
    netNew.fetchedAt ?? 0,
  ) || null;

  const firstError = overlap.error || frequency.error || convWindows.error || netNew.error;
  const firstErrorCode = overlap.errorCode || frequency.errorCode || convWindows.errorCode || netNew.errorCode;

  function handleRefresh() {
    if (overlapUrlRef.current) { evictCached(overlapUrlRef.current); overlap.run(overlapUrlRef.current); }
    if (frequencyUrlRef.current) { evictCached(frequencyUrlRef.current); frequency.run(frequencyUrlRef.current); }
    if (convUrlRef.current) { evictCached(convUrlRef.current); convWindows.run(convUrlRef.current); }
    if (netNewUrlRef.current) { evictCached(netNewUrlRef.current); netNew.run(netNewUrlRef.current); }
  }

  const findingCountsByReport = useMemo(() => {
    const counts: Record<string, { critical: number; warning: number }> = {};
    for (const f of allFindings) {
      if (!counts[f.report]) counts[f.report] = { critical: 0, warning: 0 };
      if (f.severity === "critical") counts[f.report].critical++;
      else if (f.severity === "warning") counts[f.report].warning++;
    }
    return counts;
  }, [allFindings]);

  return (
    <div className="mx-auto max-w-[960px] px-4 pb-12 pt-2">
      <div className="mb-1">
        <h1 className="text-xl font-bold text-ink">Action Center</h1>
        <p className="text-sm text-ink-secondary">
          Everything across your Meta ad account that needs attention — ranked by impact.
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <FreshnessStamp fetchedAt={latestFetchedAt} />
        <button
          onClick={handleRefresh}
          disabled={anyLoading}
          className="flex items-center gap-1.5 rounded-md border border-hairline bg-surface-card px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:text-ink disabled:opacity-50"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={anyLoading ? "animate-spin" : ""}>
            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
          Refresh
        </button>
      </div>

      {firstError && (
        <div className="mt-4">
          <ErrorBanner message={firstError} code={firstErrorCode} onRetry={handleRefresh} />
        </div>
      )}

      {allInitial && !firstError && (
        <div className="mt-8">
          <FetchingState />
        </div>
      )}

      {!allInitial && (
        <>
          <div className="mt-4">
            <VerdictBanner findings={allFindings} loading={anyLoading && allFindings.length === 0} dashboard />
          </div>

          <FindingsStrip findings={allFindings} loading={anyLoading && allFindings.length === 0} dashboard />

          {/* Report Quick Links */}
          <div className="mt-8">
            <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wider mb-3">Reports</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {REPORTS.map((r) => {
                const counts = findingCountsByReport[r.slug];
                const hasCritical = (counts?.critical ?? 0) > 0;
                const hasWarning = (counts?.warning ?? 0) > 0;
                const badgeCount = (counts?.critical ?? 0) + (counts?.warning ?? 0);

                return (
                  <Link
                    key={r.slug}
                    href={`/reports/${r.slug}`}
                    className="group flex items-start gap-3 rounded-[10px] border border-hairline bg-surface-card p-3 transition-colors hover:border-brand-500/40"
                  >
                    <span className="text-lg">{REPORT_ICONS[r.slug] ?? "📋"}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-ink group-hover:text-brand-600 truncate">
                          {r.title}
                        </span>
                        {badgeCount > 0 && (
                          <span className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white ${hasCritical ? "bg-sev-critical" : "bg-sev-warning"}`}>
                            {badgeCount}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-ink-tertiary leading-tight line-clamp-1">{r.description}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
