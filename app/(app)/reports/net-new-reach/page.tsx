"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "@/components/providers/AccountProvider";
import { useStreamingReport } from "@/lib/hooks/useStreamingReport";
import { useReportRange } from "@/lib/hooks/useReportRange";
import { evictCached } from "@/lib/report-cache";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { SummaryCard } from "@/components/ui/SummaryCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DualAxisChart } from "@/components/charts/DualAxisChart";
import { FindingsStrip } from "@/components/ui/FindingsStrip";
import { netNewFindings } from "@/lib/findings";
import { EmptyState } from "@/components/ui/EmptyState";
import { FetchingState } from "@/components/ui/FetchingState";
import { FreshnessStamp } from "@/components/ui/FreshnessStamp";
import { HowToRead } from "@/components/ui/HowToRead";
import { formatCompactNumber, formatCurrency, formatCurrencyCompact, formatPercent } from "@/lib/format";
import { GLOSSARY } from "@/lib/glossary";

import type { RollingReachReport } from "@/lib/reports/rolling-reach";
import type { NetNewReachReport } from "@/lib/reports/net-new-reach";

type WindowMode = "expanding" | "sliding";

interface DisplayRow {
  label: string;
  monthStart: string;
  isolatedReach: number;
  frequency: number;
  windowReach: number;
  windowReachLabel: string;
  netNewReach: number;
  netNewPct: number;
  spend: number;
  cpmr: number;
  costPer1kNetNew: number;
  purchases: number;
  purchaseValue: number;
  roas: number;
}

const LOOKBACK_OPTIONS = [90, 180, 365];

export default function NetNewReachPage() {
  const { selectedAccountId } = useAccount();
  const [range, setRange] = useReportRange("net-new-reach", 3);
  const [mode, setMode] = useState<WindowMode>("sliding");
  const [lookbackDays, setLookbackDays] = useState(90);
  const currentUrlRef = useRef<string | null>(null);

  const expanding = useStreamingReport<RollingReachReport>();
  const sliding = useStreamingReport<NetNewReachReport>();
  const active = mode === "expanding" ? expanding : sliding;

  useEffect(() => {
    if (!selectedAccountId || !range) return;
    const params = new URLSearchParams({ accountId: selectedAccountId, since: range.since, until: range.until });
    let url: string;
    if (mode === "expanding") {
      url = `/api/reports/rolling-reach?${params}`;
      currentUrlRef.current = url;
      expanding.run(url);
    } else {
      params.set("lookbackDays", String(lookbackDays));
      url = `/api/reports/net-new-reach?${params}`;
      currentUrlRef.current = url;
      sliding.run(url);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAccountId, range, mode, lookbackDays]);

  function handleRefresh() {
    if (!currentUrlRef.current) return;
    evictCached(currentUrlRef.current);
    active.run(currentUrlRef.current);
  }

  const rows: DisplayRow[] = useMemo(() => {
    if (mode === "expanding") {
      return (expanding.data?.months ?? []).map((m) => ({
        label: m.label, monthStart: m.monthStart, isolatedReach: m.isolatedReach, frequency: m.frequency,
        windowReach: m.cumulativeReach, windowReachLabel: "Cumulative Reach",
        netNewReach: m.netNewReach, netNewPct: m.netNewPct, spend: m.spend, cpmr: m.cpmr,
        costPer1kNetNew: m.costPer1kNetNew, purchases: m.purchases, purchaseValue: m.purchaseValue, roas: m.roas,
      }));
    }
    return (sliding.data?.months ?? []).map((m) => ({
      label: m.label, monthStart: m.monthStart, isolatedReach: m.isolatedReach, frequency: m.frequency,
      windowReach: m.windowReach, windowReachLabel: `${lookbackDays}-Day Window Reach`,
      netNewReach: m.netNewReach, netNewPct: m.netNewPct, spend: m.spend, cpmr: m.cpmr,
      costPer1kNetNew: m.costPer1kNetNew, purchases: m.purchases, purchaseValue: m.purchaseValue, roas: m.roas,
    }));
  }, [mode, expanding.data, sliding.data, lookbackDays]);

  const columns: DataTableColumn<DisplayRow>[] = [
    { key: "label", header: "Month", accessor: (r) => r.monthStart, render: (r) => r.label },
    { key: "isolatedReach", header: "Monthly Reach", help: GLOSSARY.reach, accessor: (r) => r.isolatedReach, align: "right", render: (r) => formatCompactNumber(r.isolatedReach) },
    { key: "windowReach", header: rows[0]?.windowReachLabel ?? "Window Reach", help: GLOSSARY.cumulativeReach, accessor: (r) => r.windowReach, align: "right", render: (r) => formatCompactNumber(r.windowReach) },
    { key: "netNewReach", header: "Net New Reach", help: GLOSSARY.netNew, accessor: (r) => r.netNewReach, align: "right", render: (r) => formatCompactNumber(r.netNewReach) },
    { key: "netNewPct", header: "Net New %", help: GLOSSARY.netNewPct, accessor: (r) => r.netNewPct, align: "right", render: (r) => formatPercent(r.netNewPct) },
    { key: "frequency", header: "Frequency", help: GLOSSARY.frequency, accessor: (r) => r.frequency, align: "right", render: (r) => r.frequency.toFixed(2) },
    { key: "spend", header: "Spend", help: GLOSSARY.spend, accessor: (r) => r.spend, align: "right", render: (r) => formatCurrency(r.spend) },
    { key: "cpmr", header: "CPMR", help: GLOSSARY.cpmr, accessor: (r) => r.cpmr, align: "right", render: (r) => formatCurrency(r.cpmr) },
    { key: "costPer1kNetNew", header: "Cost / 1K Net New", help: GLOSSARY.costPer1kNetNew, accessor: (r) => r.costPer1kNetNew, align: "right", render: (r) => formatCurrency(r.costPer1kNetNew) },
    { key: "purchases", header: "Purchases", help: GLOSSARY.purchases, accessor: (r) => r.purchases, align: "right", render: (r) => formatCompactNumber(r.purchases) },
    { key: "purchaseValue", header: "Revenue", help: GLOSSARY.purchaseValue, accessor: (r) => r.purchaseValue, align: "right", render: (r) => formatCurrencyCompact(r.purchaseValue) },
    { key: "roas", header: "ROAS", help: GLOSSARY.roas, accessor: (r) => r.roas, align: "right", render: (r) => r.roas.toFixed(2) },
  ];

  const compositionData = rows.map((r) => ({
    month: r.label,
    netNewReach: r.netNewReach,
    repeatReach: Math.max(0, r.isolatedReach - r.netNewReach),
    netNewPct: r.netNewPct,
  }));

  const latestNetNewPct = mode === "expanding" ? expanding.data?.latestNetNewPct : sliding.data?.latestNetNewPct;
  const avgCostPer1kNetNew = rows.length
    ? rows.filter((r) => r.costPer1kNetNew > 0).reduce((s, r) => s + r.costPer1kNetNew, 0) /
      Math.max(1, rows.filter((r) => r.costPer1kNetNew > 0).length)
    : undefined;

  const findingsList = useMemo(() => {
    const d = mode === "expanding" ? expanding.data : sliding.data;
    return d ? netNewFindings(d) : [];
  }, [mode, expanding.data, sliding.data]);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-ink">Net New Reach</h1>
          <div className="mt-0.5"><FreshnessStamp fetchedAt={active.fetchedAt} /></div>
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
      <FindingsStrip findings={findingsList} />

      {range && (active.loading || !active.data) && <FetchingState />}
      {!range && <EmptyState title="Select a date range" description="Choose a period above to load this report." />}

      {range && !active.loading && active.data && (
        <div className="animate-fade-in">
          {/* 2 KPIs */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <SummaryCard
              label="Latest Net New %"
              value={latestNetNewPct !== undefined ? formatPercent(latestNetNewPct) : "—"}
              sublabel="of this month's reach is genuinely new people"
              help={GLOSSARY.netNewPct}
              sparkline={rows.map((r) => r.netNewPct)}
              sparklineColor="var(--color-metric-new)"
            />
            <SummaryCard
              label="Cost per 1K New People"
              value={avgCostPer1kNetNew !== undefined ? formatCurrencyCompact(avgCostPer1kNetNew) : "—"}
              sublabel="average across the period"
              help={GLOSSARY.costPer1kNetNew}
              sparkline={rows.map((r) => r.costPer1kNetNew)}
              sparklineColor="var(--color-metric-repeat)"
            />
          </div>

          {/* Chart — the hero */}
          <div className="mt-5 rounded-xl border border-hairline bg-surface-card p-5" style={{ boxShadow: "var(--card-shadow, none)" }}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-ink">Reach composition</h2>
                <p className="mt-0.5 text-xs text-ink-tertiary">
                  {mode === "expanding"
                    ? "New people vs. people already reached since the start — the line tracks % net new."
                    : `New people vs. anyone reached in the prior ${lookbackDays} days — the line tracks % net new.`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex rounded-md border border-hairline bg-surface-app p-0.5">
                  {(["expanding", "sliding"] as WindowMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      className={`rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors ${
                        mode === m ? "bg-brand-600 text-white" : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {m === "expanding" ? "Expanding" : "Sliding"}
                    </button>
                  ))}
                </div>
                {mode === "sliding" && (
                  <select
                    value={lookbackDays}
                    onChange={(e) => setLookbackDays(Number(e.target.value))}
                    className="rounded-md border border-hairline bg-surface-app px-2 py-1 text-xs text-ink"
                  >
                    {LOOKBACK_OPTIONS.map((days) => (
                      <option key={days} value={days}>{days}d</option>
                    ))}
                  </select>
                )}
              </div>
            </div>
            <div className="mt-3">
              <DualAxisChart
                data={compositionData}
                xKey="month"
                bars={[
                  { key: "repeatReach", label: "Reached Previously", color: "var(--color-metric-repeat)" },
                  { key: "netNewReach", label: "Net New Reach", color: "var(--color-metric-new)" },
                ]}
                lines={[{ key: "netNewPct", label: "% Net New", color: "#eda100" }]}
                barFormat="compact"
                lineFormat="percent"
                xTitle="Month"
                yTitle="Reach (people)"
                yRightTitle="% Net New"
              />
            </div>
          </div>

          {/* How to read */}
          <div className="mt-4">
            <HowToRead
              items={[
                { label: "Net New Reach", text: "people who saw your ads this month but hadn't seen them before." },
                { label: "Expanding vs Sliding", text: "Expanding compares against everyone ever reached. Sliding compares against the last 90/180/365 days." },
                { label: "What to watch", text: "A falling % net new means you're running out of fresh audience. Broaden targeting or launch new creatives." },
              ]}
            />
          </div>

          {/* Data table — collapsed */}
          <div className="mt-4">
            <DataTable columns={columns} rows={rows} filename="net-new-reach" defaultSortKey="label" defaultSortDir="asc" collapsed />
          </div>
        </div>
      )}
    </div>
  );
}
