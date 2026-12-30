"use client";

import { useEffect, useMemo, useRef } from "react";
import { useAccount } from "@/components/providers/AccountProvider";
import { useJsonReport } from "@/lib/hooks/useJsonReport";
import { useReportRange } from "@/lib/hooks/useReportRange";
import { evictCached } from "@/lib/report-cache";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { EmptyState } from "@/components/ui/EmptyState";
import { FetchingState } from "@/components/ui/FetchingState";
import { FreshnessStamp } from "@/components/ui/FreshnessStamp";
import { HowToRead } from "@/components/ui/HowToRead";
import { SummaryCard } from "@/components/ui/SummaryCard";
import { FindingsStrip } from "@/components/ui/FindingsStrip";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DualAxisChart } from "@/components/charts/DualAxisChart";
import { ChartSkeleton } from "@/components/ui/Skeleton";
import { formatCurrency, formatCurrencyCompact, formatNumber, formatPercent, formatShortDate } from "@/lib/format";
import { conversionFindings } from "@/lib/findings";
import { GLOSSARY } from "@/lib/glossary";

import type { ConversionWindowWeekRow, ConversionWindowsReport } from "@/lib/reports/conversion-windows";

export default function ConversionWindowsPage() {
  const { selectedAccountId } = useAccount();
  const [range, setRange] = useReportRange("conversion-windows", 1);
  const currentUrlRef = useRef<string | null>(null);
  const { loading, isInitialLoad, data, error, errorCode, fetchedAt, run } = useJsonReport<{ data: ConversionWindowsReport }>();

  useEffect(() => {
    if (!selectedAccountId || !range) return;
    const params = new URLSearchParams({ accountId: selectedAccountId, since: range.since, until: range.until });
    const url = `/api/reports/conversion-windows?${params}`;
    currentUrlRef.current = url;
    run(url);
  }, [selectedAccountId, range, run]);

  function handleRefresh() {
    if (!currentUrlRef.current) return;
    evictCached(currentUrlRef.current);
    if (error) window.scrollTo({ top: 0, behavior: "smooth" });
    run(currentUrlRef.current);
  }

  const report = data?.data;

  const columns: DataTableColumn<ConversionWindowWeekRow>[] = [
    { key: "weekStart", header: "Week", accessor: (r) => r.weekStart, render: (r) => r.isPartial ? `${formatShortDate(r.weekStart)} (partial)` : formatShortDate(r.weekStart) },
    { key: "spend", header: "Spend", accessor: (r) => r.spend, align: "right", render: (r) => formatCurrency(r.spend) },
    { key: "purchasesTotal", header: "Total Purchases", help: GLOSSARY.attributionWindow, accessor: (r) => r.purchasesTotal, align: "right", render: (r) => formatNumber(r.purchasesTotal) },
    { key: "purchases1dv", header: "1DV", help: GLOSSARY.attributionWindow, accessor: (r) => r.purchases1dv, align: "right", render: (r) => formatNumber(r.purchases1dv) },
    { key: "purchases1dc", header: "1DC", help: GLOSSARY.attributionWindow, accessor: (r) => r.purchases1dc, align: "right", render: (r) => formatNumber(r.purchases1dc) },
    { key: "purchases7dc", header: "7DC", help: GLOSSARY.attributionWindow, accessor: (r) => r.purchases7dc, align: "right", render: (r) => formatNumber(r.purchases7dc) },
    { key: "purchases28dc", header: "28DC", help: GLOSSARY.attributionWindow, accessor: (r) => r.purchases28dc, align: "right", render: (r) => formatNumber(r.purchases28dc) },
    { key: "upliftRatio", header: "Uplift", help: GLOSSARY.upliftRatio, accessor: (r) => r.upliftRatio, align: "right",
      cellClass: (r) => r.isPartial ? "text-slate-400" : r.upliftRatio > 15 ? "text-red-600 font-semibold" : r.upliftRatio > 5 ? "text-amber-600" : "text-green-700",
      render: (r) => formatPercent(r.upliftRatio) },
    { key: "sameDayPct", header: "% Same-Day", help: GLOSSARY.sameDayPct, accessor: (r) => r.sameDayPct, align: "right", render: (r) => formatPercent(r.sameDayPct) },
  ];

  const chartData = useMemo(() => {
    if (!report) return [];
    return report.weeks.map((w) => ({
      week: w.isPartial ? `${formatShortDate(w.weekStart)} (partial)` : formatShortDate(w.weekStart),
      purchasesTotal: w.purchasesTotal, purchases1dv: w.purchases1dv, purchases1dc: w.purchases1dc,
      purchases7dc: w.purchases7dc, purchases28dc: w.purchases28dc, upliftRatio: w.upliftRatio,
    }));
  }, [report]);

  const findingsList = useMemo(() => (report ? conversionFindings(report) : []), [report]);
  const partialWeekIndex = useMemo(() => {
    const weeks = report?.weeks ?? [];
    const i = weeks.findIndex((w) => w.isPartial);
    return i >= 0 ? i : undefined;
  }, [report]);

  const sameDayPctAvg = useMemo(() => {
    if (!report) return 0;
    const full = report.weeks.filter((w) => !w.isPartial);
    if (full.length === 0) return 0;
    return full.reduce((s, w) => s + w.sameDayPct, 0) / full.length;
  }, [report]);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-ink">Conversion Windows</h1>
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
                label="% Same-Day Purchases"
                value={formatPercent(sameDayPctAvg)}
                sublabel={sameDayPctAvg >= 85 ? "1-day ROAS is reliable" : "people are taking longer to decide"}
                help={GLOSSARY.sameDayPct}
                loading={isInitialLoad}
              />
              <SummaryCard
                label="Uplift Ratio"
                value={formatPercent(report.overallUpliftRatio)}
                sublabel="28DC vs 1DC — how many purchases 1-day misses"
                help={GLOSSARY.upliftRatio}
                loading={isInitialLoad}
              />
            </div>

            {/* Chart — the hero */}
            <div className="mt-5 rounded-xl border border-hairline bg-surface-card p-5" style={{ boxShadow: "var(--card-shadow, none)" }}>
              <h2 className="text-sm font-semibold text-ink">Purchases by attribution window</h2>
              <p className="mt-0.5 mb-3 text-xs text-ink-tertiary">Weekly purchase counts across each window, with uplift ratio (28DC vs 1DC) overlaid.</p>
              {isInitialLoad ? (
                <ChartSkeleton />
              ) : (
                <DualAxisChart
                  data={chartData}
                  xKey="week"
                  bars={[
                    { key: "purchasesTotal", label: "Total", color: "#475569" },
                    { key: "purchases1dv", label: "1DV", color: "#7c3aed" },
                    { key: "purchases1dc", label: "1DC", color: "#1d4ed8" },
                    { key: "purchases7dc", label: "7DC", color: "#0891b2" },
                    { key: "purchases28dc", label: "28DC", color: "#d97706" },
                  ]}
                  lines={[{ key: "upliftRatio", label: "Uplift Ratio", color: "#f59e0b" }]}
                  barFormat="compact"
                  lineFormat="percent"
                  lineDomain={[0, "auto"]}
                  stacked={false}
                  shareOfTotal={false}
                  xTitle="Week starting"
                  yTitle="Purchases"
                  yRightTitle="Uplift Ratio (%)"
                  partialIndex={partialWeekIndex}
                  brush={false}
                />
              )}
            </div>

            {/* How to read */}
            <div className="mt-4">
              <HowToRead
                items={[
                  { label: "1DC / 7DC / 28DC", text: "purchases Meta credits to an ad within 1, 7, or 28 days of clicking it." },
                  { label: "1DV", text: "1-day view-through — credited to an ad someone saw (no click) and bought within a day." },
                  { label: "What to do", text: "If uplift is high (>20%), use 7-day click for budget decisions — 1-day ROAS misses too much." },
                ]}
              />
            </div>

            {/* Data table — collapsed */}
            <div className="mt-4">
              <DataTable
                columns={columns}
                rows={report.weeks}
                loading={isInitialLoad}
                filename="conversion-windows"
                defaultSortKey="weekStart"
                defaultSortDir="asc"
                collapsed
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
