"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "@/components/providers/AccountProvider";
import { useStreamingReport } from "@/lib/hooks/useStreamingReport";
import { evictCached } from "@/lib/report-cache";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { SummaryCard } from "@/components/ui/SummaryCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ChartSkeleton } from "@/components/ui/Skeleton";
import { HorizontalBar } from "@/components/charts/HorizontalBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { FetchingState } from "@/components/ui/FetchingState";
import { FreshnessStamp } from "@/components/ui/FreshnessStamp";
import { HowToRead } from "@/components/ui/HowToRead";
import { FindingsStrip } from "@/components/ui/FindingsStrip";
import { overlapFindings } from "@/lib/findings";
import { ReachIcon, SpendIcon, CountIcon } from "@/components/ui/KpiIcons";
import { formatCompactNumber, formatCurrency, formatCurrencyCompact, formatNumber, formatPercent, formatEntityLabels } from "@/lib/format";
import { GLOSSARY } from "@/lib/glossary";

import { useReportRange } from "@/lib/hooks/useReportRange";
import type { CampaignOverlapReport, OverlapEntityRow, OverlapLevel } from "@/lib/reports/campaign-overlap";

function incrementalCellClass(pct: number): string {
  if (pct > 60) return "text-green-700";
  if (pct < 10) return "text-red-600 font-semibold";
  if (pct < 30) return "text-amber-600";
  return "";
}

const LEVELS: { key: OverlapLevel; label: string }[] = [
  { key: "campaign", label: "Campaign" },
  { key: "adset", label: "Adset" },
  { key: "ad", label: "Ad" },
];

const OVERLAP_SERIES: { key: string; label: string; color: string }[] = [
  { key: "unique", label: "Incremental", color: "#2563EB" },
  { key: "overlap", label: "Overlap", color: "#EA580C" },
];

function colorWord(hex: string): string {
  const h = hex.toLowerCase();
  if (h === "#2563eb") return "Blue";
  if (h === "#ea580c" || h === "#f97316") return "Orange";
  return "This color";
}

export default function CampaignOverlapPage() {
  const { selectedAccountId } = useAccount();
  const [range, setRange] = useReportRange("campaign-overlap", 1);
  const [level, setLevel] = useState<OverlapLevel>("campaign");
  const [topN, setTopN] = useState(15);
  const { loading, isInitialLoad, data, fetchedAt, run } = useStreamingReport<CampaignOverlapReport>();
  const currentUrlRef = useRef<string | null>(null);

  const liveEntities: OverlapEntityRow[] = useMemo(
    () => data?.entities ?? [],
    [data]
  );
  const hasRows = liveEntities.length > 0;

  useEffect(() => {
    if (!selectedAccountId || !range) return;
    const params = new URLSearchParams({
      accountId: selectedAccountId,
      since: range.since,
      until: range.until,
      level,
      topN: String(topN),
    });
    const url = `/api/reports/campaign-overlap?${params}`;
    currentUrlRef.current = url;
    run(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAccountId, range, level, topN]);

  function handleRefresh() {
    if (!currentUrlRef.current) return;
    evictCached(currentUrlRef.current);
    run(currentUrlRef.current);
  }

  const entityLabel = level === "campaign" ? "Campaign" : level === "adset" ? "Adset" : "Ad";

  const entityLabels = useMemo(
    () => formatEntityLabels(liveEntities.map((e) => e.name), 30),
    [liveEntities]
  );
  const labelByName = useMemo(() => {
    const m: Record<string, string> = {};
    liveEntities.forEach((e, i) => { m[e.name] = entityLabels.labels[i] ?? e.name; });
    return m;
  }, [liveEntities, entityLabels]);
  const fullLabelByDisplay = useMemo(() => {
    const m: Record<string, string> = {};
    liveEntities.forEach((e, i) => { m[entityLabels.labels[i] ?? e.name] = e.name; });
    return m;
  }, [liveEntities, entityLabels]);

  const totalAccountReach = data?.totalAccountReach ?? 0;

  const columns: DataTableColumn<OverlapEntityRow>[] = useMemo(() => [
    { key: "name", header: entityLabel, accessor: (r) => r.name, render: (r) => labelByName[r.name] ?? r.name },
    {
      key: "reach", header: "Reach", help: GLOSSARY.reach, accessor: (r) => r.reach, align: "right",
      render: (r) => <span title={`${formatNumber(r.reach)} people`}>{formatCompactNumber(r.reach)}</span>,
    },
    {
      key: "spend", header: "Spend", help: GLOSSARY.spend, accessor: (r) => r.spend, align: "right",
      render: (r) => <span title={formatCurrency(r.spend)}>{formatCurrencyCompact(r.spend)}</span>,
    },
    {
      key: "cpmr", header: "CPMR", help: GLOSSARY.cpmr, accessor: (r) => r.cpmr, align: "right",
      render: (r) => <span title={formatCurrency(r.cpmr)}>{formatCurrencyCompact(r.cpmr)}</span>,
    },
    {
      key: "purchases", header: "Purchases", help: GLOSSARY.purchases, accessor: (r) => r.purchases, align: "right",
      render: (r) => formatNumber(r.purchases),
    },
    {
      key: "roas", header: "ROAS", help: GLOSSARY.roas, accessor: (r) => r.roas, align: "right",
      render: (r) => r.roas > 0 ? `${r.roas.toFixed(2)}×` : "—",
    },
    {
      key: "totalAccountReach", header: "Total Acct Reach",
      help: "Total deduplicated unique people reached by all campaigns combined",
      accessor: () => totalAccountReach, align: "right",
      render: () => <span title={`${formatNumber(totalAccountReach)} people`}>{formatCompactNumber(totalAccountReach)}</span>,
    },
    {
      key: "reachWithoutEntity", header: "Acct Reach W/O Entity",
      help: "What total account reach would be if this campaign didn't exist — closer to Total Acct Reach means less unique audience contributed.",
      accessor: (r) => r.reachWithoutEntity, align: "right",
      render: (r) => <span title={`${formatNumber(r.reachWithoutEntity)} people`}>{formatCompactNumber(r.reachWithoutEntity)}</span>,
    },
    {
      key: "uniqueContribution", header: "Incremental Reach", help: GLOSSARY.uniqueContribution,
      accessor: (r) => r.uniqueContribution, align: "right",
      render: (r) => <span title={`${formatNumber(r.uniqueContribution)} people reached ONLY by this ${entityLabel.toLowerCase()}`}>{formatCompactNumber(r.uniqueContribution)}</span>,
    },
    {
      key: "incrementalPct", header: "Incremental %",
      help: "What % of this entity's reach is truly unique — reached by no other campaign. Higher is better.",
      accessor: (r) => 100 - r.overlapPct, align: "right",
      cellClass: (r) => incrementalCellClass(100 - r.overlapPct),
      render: (r) => formatPercent(100 - r.overlapPct),
    },
  ], [entityLabel, labelByName, totalAccountReach]);

  const chartData = useMemo(() => {
    return liveEntities
      .map((e) => ({
        name: labelByName[e.name] ?? e.name,
        unique: e.uniqueContribution,
        overlap: Math.max(0, e.reach - e.uniqueContribution),
      }))
      .sort((a, b) => {
        const aPct = a.unique + a.overlap > 0 ? a.unique / (a.unique + a.overlap) : 0;
        const bPct = b.unique + b.overlap > 0 ? b.unique / (b.unique + b.overlap) : 0;
        return bPct - aPct;
      });
  }, [liveEntities, labelByName]);

  const findingsList = useMemo(
    () => (data ? overlapFindings(data, entityLabels.prefix) : []),
    [data, entityLabels.prefix]
  );

  const sumOfReaches = useMemo(
    () => liveEntities.reduce((sum, e) => sum + e.reach, 0),
    [liveEntities]
  );

  const overlapSpend = useMemo(() => {
    if (!data) return 0;
    return liveEntities.reduce((sum, e) => sum + e.spend * (e.overlapPct / 100), 0);
  }, [data, liveEntities]);

  return (
    <div>
      {/* Header: compact, one line */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-ink">Campaign & Adset Overlap</h1>
          <div className="mt-0.5"><FreshnessStamp fetchedAt={fetchedAt} /></div>
        </div>
        <div className="flex items-center gap-2">
          <DateRangePicker value={range} onChange={setRange} />
          <button
            onClick={handleRefresh}
            disabled={loading}
            title="Refresh — fetch fresh data from Meta"
            className="rounded-md border border-hairline bg-surface-card p-2 text-ink-tertiary transition-colors hover:text-brand-600 disabled:opacity-40"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={loading ? "animate-spin" : ""}>
              <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
              <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
              <path d="M8 16H3v5" />
            </svg>
          </button>
        </div>
      </div>

      {/* Verdict — findings first, above everything */}
      <FindingsStrip findings={findingsList} loading={loading && !hasRows} />

      {(loading || (range && !data)) && <FetchingState />}
      {!range && <EmptyState title="Select a date range" description="Choose a period above to load this report." />}

      {range && data && (
        <div className="animate-fade-in">
          <div className={`transition-opacity duration-200 ${loading && !isInitialLoad ? "opacity-50 pointer-events-none" : ""}`}>
            {/* 2 KPIs — the two that tell the story */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <SummaryCard
                label="Unique People Reached"
                value={formatCompactNumber(data.totalAccountReach)}
                title={formatNumber(data.totalAccountReach)}
                sublabel="deduplicated across all campaigns"
                help={GLOSSARY.reach}
                loading={isInitialLoad}
                icon={<ReachIcon />}
                iconColor="bg-blue-50 text-blue-600"
                accentColor="border-l-blue-500"
              />
              <SummaryCard
                label="Spend on Overlap"
                value={overlapSpend > 0 ? formatCurrencyCompact(overlapSpend) : "—"}
                sublabel={sumOfReaches > 0 ? `${formatPercent((sumOfReaches / (data.totalAccountReach || 1) - 1) * 100)} of reach is double-counted` : ""}
                help="Estimated spend going toward reaching people your other campaigns already cover."
                loading={isInitialLoad}
                icon={<SpendIcon />}
                iconColor="bg-orange-50 text-orange-600"
                accentColor="border-l-orange-500"
              />
            </div>

            {/* Chart — the hero */}
            {(loading || hasRows) && (
              <div className="mt-5 rounded-xl border border-hairline bg-surface-card p-5" style={{ boxShadow: "var(--card-shadow, none)" }}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-ink">Unique vs. overlapping reach</h2>
                    <p className="mt-0.5 text-xs text-ink-tertiary">
                      <span style={{ color: OVERLAP_SERIES[0].color }} className="font-semibold">{colorWord(OVERLAP_SERIES[0].color)}</span>
                      {` = unique audience. `}
                      <span style={{ color: OVERLAP_SERIES[1].color }} className="font-semibold">{colorWord(OVERLAP_SERIES[1].color)}</span>
                      {` = shared with other campaigns.`}
                    </p>
                  </div>
                  {/* Level selector — compact, next to chart title */}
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
                    <label className="flex items-center gap-1.5 text-xs text-ink-tertiary">
                      Top
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={topN}
                        onChange={(e) => setTopN(Number(e.target.value) || 15)}
                        className="w-12 rounded-md border border-hairline bg-surface-app px-2 py-1 text-xs text-ink"
                      />
                    </label>
                  </div>
                </div>
                {entityLabels.prefix && (
                  <p className="mt-2 text-[11px] text-ink-tertiary">
                    All names begin with <span className="font-mono font-medium text-ink-secondary">{entityLabels.prefix}</span>
                  </p>
                )}
                <div className="mt-3">
                  {!hasRows ? (
                    <ChartSkeleton />
                  ) : (
                    <HorizontalBar
                      data={chartData}
                      categoryKey="name"
                      stacked
                      percentOfTotal
                      series={OVERLAP_SERIES}
                      xTitle="Reach (people)"
                      fullLabels={fullLabelByDisplay}
                      valueFormat="number"
                      shareDecimals={1}
                      shareParens
                      totalLabel="Total campaign reach"
                    />
                  )}
                </div>
              </div>
            )}

            {/* Methodology — collapsed */}
            <div className="mt-4">
              <HowToRead
                items={[
                  { label: "Incremental Reach", text: "people ONLY this campaign reaches. No other campaign in your account touches them." },
                  { label: "Incremental %", text: "what share of this campaign's total reach is truly unique. High = reaching its own audience. Low = competing with your other campaigns." },
                  { label: "The chart", text: "Blue is unique audience. Orange is shared. Sorted by incremental % — campaigns contributing the most unique reach are at the top." },
                ]}
              />
            </div>

            {/* Data table — collapsed by default */}
            <div className="mt-4">
              <DataTable
                columns={columns}
                rows={liveEntities}
                loading={loading && !hasRows}
                filename={`${level}-overlap`}
                defaultSortKey="incrementalPct"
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
