"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "@/components/providers/AccountProvider";
import { useJsonReport } from "@/lib/hooks/useJsonReport";
import { useReportRange } from "@/lib/hooks/useReportRange";
import { evictCached } from "@/lib/report-cache";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { SummaryCard } from "@/components/ui/SummaryCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { FetchingState } from "@/components/ui/FetchingState";
import { FreshnessStamp } from "@/components/ui/FreshnessStamp";
import { FindingsStrip } from "@/components/ui/FindingsStrip";
import { frequencyFindings } from "@/lib/findings";
import { HowToRead } from "@/components/ui/HowToRead";
import { ChartSkeleton } from "@/components/ui/Skeleton";
import { formatShortDate, formatEntityLabels } from "@/lib/format";

import { freqSeverity } from "@/lib/severity";
import type { FrequencyReport, FrequencyLevel } from "@/lib/reports/frequency";

const FREQ_COLORS = [
  "#bfdbfe", "#60a5fa", "#2563eb", "#f59e0b", "#ef4444", "#991b1b",
];

function freqColor(freq: number): string {
  if (freq <= 0) return "#f1f5f9";
  if (freq <= 1.5) return FREQ_COLORS[0];
  if (freq <= 2) return FREQ_COLORS[1];
  if (freq <= 3) return FREQ_COLORS[2];
  if (freq <= 4) return FREQ_COLORS[3];
  if (freq <= 5) return FREQ_COLORS[4];
  return FREQ_COLORS[5];
}

function freqTextColor(freq: number): string {
  return freq > 3 ? "#fff" : "#1e293b";
}

function CopyableTruncatedName({ display, full }: { display: string; full: string }) {
  function handleCopy(e: React.ClipboardEvent) {
    e.preventDefault();
    e.clipboardData.setData("text/plain", full);
  }
  return (
    <span className="block max-w-[220px] overflow-hidden text-ellipsis whitespace-nowrap" title={full} onCopy={handleCopy}>
      {display}
    </span>
  );
}

const LEVELS: { key: FrequencyLevel; label: string }[] = [
  { key: "campaign", label: "Campaign" },
  { key: "adset", label: "Adset" },
  { key: "ad", label: "Ad" },
];

export default function FrequencyPage() {
  const { selectedAccountId } = useAccount();
  const [range, setRange] = useReportRange("frequency", 1);
  const [level, setLevel] = useState<FrequencyLevel>("campaign");
  const currentUrlRef = useRef<string | null>(null);
  const { loading, isInitialLoad, data, error, errorCode, fetchedAt, run } = useJsonReport<{ data: FrequencyReport }>();

  useEffect(() => {
    if (!selectedAccountId || !range) return;
    const params = new URLSearchParams({ accountId: selectedAccountId, since: range.since, until: range.until, level });
    const url = `/api/reports/frequency?${params}`;
    currentUrlRef.current = url;
    run(url);
  }, [selectedAccountId, range, level, run]);

  function handleRefresh() {
    if (!currentUrlRef.current) return;
    evictCached(currentUrlRef.current);
    if (error) window.scrollTo({ top: 0, behavior: "smooth" });
    run(currentUrlRef.current);
  }

  const report = data?.data;
  const entityLabel = level === "campaign" ? "Campaign" : level === "adset" ? "Adset" : "Ad";

  const entityLabels = useMemo(
    () => formatEntityLabels(report?.campaigns.map((c) => c.name) ?? [], 34),
    [report]
  );
  const labelById = useMemo(() => {
    const m: Record<string, string> = {};
    (report?.campaigns ?? []).forEach((c, i) => { m[c.id] = entityLabels.labels[i] ?? c.name; });
    return m;
  }, [report, entityLabels]);

  const findingsList = useMemo(
    () => (report ? frequencyFindings(report, entityLabels.prefix) : []),
    [report, entityLabels.prefix]
  );

  const { maxFreq, overexposedCount } = useMemo(() => {
    if (!report) return { maxFreq: 0, overexposedCount: 0 };
    let max = 0, overexposed = 0;
    for (const c of report.campaigns) {
      let isOverexposed = false;
      for (const w of report.weeks) {
        const cell = report.matrix[c.id]?.[w];
        if (cell && cell.frequency > 0) {
          if (cell.frequency > max) max = cell.frequency;
          if (cell.frequency > 5) isOverexposed = true;
        }
      }
      if (isOverexposed) overexposed++;
    }
    return { maxFreq: max, overexposedCount: overexposed };
  }, [report]);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-ink">Frequency Heatmap</h1>
          <div className="mt-0.5"><FreshnessStamp fetchedAt={fetchedAt} /></div>
        </div>
        <div className="flex items-center gap-2">
          <DateRangePicker value={range} onChange={setRange} />
          <button onClick={handleRefresh} title="Refresh report" className="rounded-md border border-hairline bg-surface-card p-2 text-ink-tertiary transition-colors hover:text-brand-600">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" />
              <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" />
            </svg>
          </button>
        </div>
      </div>

      {/* Verdict first */}
      <FindingsStrip findings={findingsList} loading={isInitialLoad} />

      {(loading || (range && !data)) && <FetchingState />}
      {!range && <EmptyState title="Select a date range" description="Choose a period above to load this report." />}

      {range && report && (
        <div className="animate-fade-in">
          <div className={`transition-opacity duration-200 ${loading && !isInitialLoad ? "opacity-50 pointer-events-none" : ""}`}>
            {/* 2 KPIs */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <SummaryCard
                label="Peak Frequency"
                value={maxFreq.toFixed(1) + "×"}
                sublabel="highest single week"
                loading={isInitialLoad}
                severity={freqSeverity(maxFreq)}
              />
              <SummaryCard
                label="Overexposed Campaigns"
                value={String(overexposedCount)}
                sublabel={overexposedCount > 0 ? `${entityLabel.toLowerCase()}s hit 5×+ in at least one week` : "none above 5× — healthy"}
                loading={isInitialLoad}
                severity={overexposedCount > 0 ? "critical" : "good"}
              />
            </div>

            {/* Heatmap chart — the hero */}
            <div className="mt-5 rounded-xl border border-hairline bg-surface-card p-5" style={{ boxShadow: "var(--card-shadow, none)" }}>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Frequency by {entityLabel.toLowerCase()} × week</h2>
                  <p className="mt-0.5 text-xs text-ink-tertiary">Blue = healthy (≤2×), amber = caution (3–4×), red = overexposed (5×+)</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex rounded-md border border-hairline bg-surface-app p-0.5">
                    {LEVELS.map((l) => (
                      <button
                        key={l.key}
                        onClick={() => setLevel(l.key)}
                        className={`rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors ${
                          level === l.key ? "bg-brand-600 text-white" : "text-ink-secondary hover:text-ink"
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-ink-tertiary">
                    <span>Low</span>
                    {FREQ_COLORS.map((c, i) => (
                      <div key={i} className="h-3 w-5 rounded-sm" style={{ background: c }} />
                    ))}
                    <span>High</span>
                  </div>
                </div>
              </div>

              {entityLabels.prefix && (
                <p className="mt-2 text-[11px] text-ink-tertiary">
                  All names begin with <span className="font-mono font-medium text-ink-secondary">{entityLabels.prefix}</span>
                </p>
              )}

              <div className="mt-3">
                {isInitialLoad ? (
                  <ChartSkeleton height={400} />
                ) : report.campaigns.length === 0 ? (
                  <EmptyState title={`No ${entityLabel.toLowerCase()} data`} description={`No ${entityLabel.toLowerCase()}s ran in this period.`} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[12px]">
                      <thead>
                        <tr>
                          <th className="sticky left-0 z-10 bg-surface-card py-2 pr-3 text-left text-[11px] font-medium text-ink-tertiary whitespace-nowrap min-w-[180px]">
                            {entityLabel}
                          </th>
                          {report.weeks.map((w) => (
                            <th key={w} className="px-1 py-2 text-center text-[10px] font-medium text-ink-tertiary whitespace-nowrap">
                              {formatShortDate(w)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {report.campaigns.map((entity) => (
                          <tr key={entity.id} className="group">
                            <td className="sticky left-0 z-10 bg-surface-card py-1.5 pr-3 font-medium text-ink group-hover:bg-slate-50">
                              <CopyableTruncatedName display={labelById[entity.id] ?? entity.name} full={entity.name} />
                            </td>
                            {report.weeks.map((w) => {
                              const cell = report.matrix[entity.id]?.[w];
                              const freq = cell?.frequency ?? 0;
                              return (
                                <td key={w} className="px-0.5 py-1.5">
                                  <div
                                    className="mx-auto flex h-8 min-w-[40px] items-center justify-center rounded text-center font-semibold tabular-nums"
                                    style={{ background: freqColor(freq), color: freqTextColor(freq) }}
                                    title={freq > 0 ? `${entity.name} — week of ${formatShortDate(w)}: ${freq.toFixed(2)}× frequency` : "No data"}
                                  >
                                    {freq > 0 ? freq.toFixed(1) : ""}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* How to read — collapsed */}
            <div className="mt-4">
              <HowToRead
                items={[
                  { label: "Frequency", text: "average times a person saw ads from this entity in that week. Above 3 means you're paying to repeat yourself." },
                  { label: "Color scale", text: "blue = healthy (≤2×), amber = caution (3–4×), red = overexposed (5×+)." },
                  { label: "What to do", text: "Set a frequency cap of 3–4× per week. Broaden audience targeting. Rotate fresh creatives into campaigns that stay red." },
                ]}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
