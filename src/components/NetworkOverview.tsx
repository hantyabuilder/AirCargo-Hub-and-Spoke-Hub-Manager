import { NetworkAnalytics, UnderservedSpoke } from '../utils/analytics';
import { AirportTier } from '../types/cargo';
import { IataBadge, TierPill } from './StatusBadges';
import {
  AlertTriangle,
  ArrowRight,
  GitBranch,
  Link2,
  Snowflake,
  ShieldCheck,
} from 'lucide-react';

interface NetworkOverviewProps {
  analytics: NetworkAnalytics;
  airports: import('../types/cargo').Airport[];
  onFilterRegistryByTier: (tier: AirportTier) => void;
  onAssignGapSpoke: (spoke: UnderservedSpoke) => void;
  onOpenRouteSimulator: () => void;
}

const TIER_BAR_META: {
  tier: AirportTier;
  shortLabel: string;
  colorClass: string;
  desc: string;
}[] = [
  {
    tier: 'Tier 1: Global Mega-Hub',
    shortLabel: 'Tier 1 · Global Mega-Hubs',
    colorClass: 'bg-[#0B1526]',
    desc: 'Intercontinental wide-body freighter crossroads',
  },
  {
    tier: 'Tier 2: Regional Gateway Hub',
    shortLabel: 'Tier 2 · Regional Gateway Hubs',
    colorClass: 'bg-[#0258C6]',
    desc: 'Primary national & ASEAN consolidation hubs',
  },
  {
    tier: 'Tier 3: Commercial Spoke',
    shortLabel: 'Tier 3 · Commercial Spokes',
    colorClass: 'bg-slate-500',
    desc: 'Domestic & secondary manufacturing/perishable origins',
  },
  {
    tier: 'Tier 4: Charter/Excluded',
    shortLabel: 'Tier 4 · Charter / Excluded',
    colorClass: 'bg-amber-600',
    desc: 'Short runway or slot-restricted charter fields',
  },
];

const ISSUE_LABEL: Record<UnderservedSpoke['issues'][number], string> = {
  NO_PARENT_HUB: 'No parent hub assigned',
  NO_OUTBOUND_LANE: 'No outbound corridor lane',
  NO_MEGAHUB_PATH: 'No 3-leg path to Tier 1 Mega-Hub',
};

export function NetworkOverview({
  analytics,
  airports,
  onFilterRegistryByTier,
  onAssignGapSpoke,
  onOpenRouteSimulator,
}: NetworkOverviewProps) {
  const maxTierCount = Math.max(
    1,
    ...Object.values(analytics.tierCounts)
  );
  const totalServiceLanes = Math.max(1, analytics.totalLanes);
  const keyHubs = airports
    .filter(
      (a) =>
        a.tier === 'Tier 1: Global Mega-Hub' ||
        a.tier === 'Tier 2: Regional Gateway Hub'
    )
    .sort((a, b) => a.cargoMctMins - b.cargoMctMins)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section
        aria-label="Network summary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Active Airports
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {analytics.totalAirports}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {analytics.tierCounts['Tier 1: Global Mega-Hub']} T1 ·{' '}
              {analytics.tierCounts['Tier 2: Regional Gateway Hub']} T2
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {analytics.coldChainCount} Cold Chain ({analytics.coldChainPct}%) ·{' '}
            {analytics.customs247Count} 24/7 Customs
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Mapped Lanes
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {analytics.totalLanes}
            </span>
            <span className="text-xs text-cyan-700 font-medium tabular-nums">
              {analytics.backhaulLaneCount} backhaul (-{analytics.avgBackhaulDiscountPct}% avg)
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {analytics.totalWeeklyFrequency} scheduled flights / week
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Average Hub Cargo MCT
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {analytics.avgHubMctMins}
              <span className="text-base font-normal text-slate-500 ml-1">
                min
              </span>
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              T1 {analytics.avgTier1MctMins}m · T2 {analytics.avgTier2MctMins}m
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Minimum connect window across Tier 1 &amp; 2 hubs
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Underserved Spokes
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              className={`font-mono text-3xl font-semibold tabular-nums ${
                analytics.underservedSpokes.length > 0
                  ? 'text-amber-700'
                  : 'text-emerald-700'
              }`}
            >
              {analytics.underservedSpokes.length}
            </span>
            <span className="text-xs text-slate-500">
              {analytics.underservedSpokes.length === 0
                ? 'All connected'
                : 'Need feeder link'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Tier 3–4 nodes missing parent hub or outbound lane
          </div>
        </div>
      </section>

      {/* Main 2-column analytics grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Tier Classification Breakdown */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Airport Hierarchy Distribution
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any tier row to open filtered master records in Airport Registry.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRouteSimulator}
              className="text-xs font-semibold text-[#0258C6] hover:text-[#0247A3] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Test Routing
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {TIER_BAR_META.map((item) => {
              const count = analytics.tierCounts[item.tier];
              const pctOfMax = Math.round((count / maxTierCount) * 100);
              const pctTotal =
                analytics.totalAirports > 0
                  ? Math.round((count / analytics.totalAirports) * 100)
                  : 0;
              return (
                <button
                  key={item.tier}
                  type="button"
                  onClick={() => onFilterRegistryByTier(item.tier)}
                  className="w-full text-left group p-2 -mx-2 rounded-md hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[13px] font-semibold text-slate-900 group-hover:text-[#0258C6] transition-colors">
                        {item.shortLabel}
                      </span>
                      <span className="hidden sm:inline text-xs text-slate-500 ml-2">
                        {item.desc}
                      </span>
                    </div>
                    <div className="font-mono text-xs text-slate-700 tabular-nums shrink-0">
                      <strong className="text-slate-900">{count}</strong>{' '}
                      <span className="text-slate-400">({pctTotal}%)</span>
                    </div>
                  </div>
                  <div className="mt-2 h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                    <div
                      className={`h-full rounded-sm transition-all duration-300 ${item.colorClass}`}
                      style={{ width: `${Math.max(4, pctOfMax)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Hub MCT Benchmarks to balance vertical rhythm */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-900">
                Fastest Hub Cargo MCT Benchmarks
              </h3>
              <span className="text-[11px] text-slate-500">
                Tier 1 &amp; 2 gateways
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {keyHubs.map((hub) => (
                <div
                  key={hub.iata}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-slate-200 bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-bold text-slate-900">
                      {hub.iata}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {hub.city}
                    </div>
                  </div>
                  <div className="font-mono text-xs font-semibold text-emerald-800 tabular-nums shrink-0">
                    {hub.cargoMctMins}m
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Service Mix & Regional Footprint */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Corridor Service Mix
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution of mapped capacity lanes by operating model.
            </p>
            <div className="mt-4 space-y-3">
              {[
                {
                  label: 'Scheduled Freighter',
                  count: analytics.serviceMix['Scheduled Freighter'],
                  color: 'bg-indigo-600',
                },
                {
                  label: 'Belly Cargo',
                  count: analytics.serviceMix['Belly Cargo'],
                  color: 'bg-slate-500',
                },
                {
                  label: 'Charter / Empty Leg',
                  count: analytics.serviceMix['Charter/Empty Leg'],
                  color: 'bg-cyan-600',
                },
              ].map((s) => {
                const pct = Math.round((s.count / totalServiceLanes) * 100);
                return (
                  <div key={s.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700">{s.label}</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {s.count} lanes ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${s.color}`}
                        style={{ width: `${Math.max(3, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-900 mb-3">
              Regional Coverage &amp; Cold Chain
            </h3>
            <div className="space-y-2">
              {analytics.regionCounts.map((r) => (
                <div
                  key={r.region}
                  className="flex items-center justify-between text-xs py-1 border-b border-slate-50 last:border-0"
                >
                  <span className="text-slate-700 font-medium">{r.region}</span>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-slate-500 inline-flex items-center gap-1">
                      <Snowflake className="w-3 h-3 text-sky-600" aria-hidden="true" />
                      {r.coldChain}/{r.count}
                    </span>
                    <span className="text-slate-900 font-semibold w-8 text-right">
                      {r.count}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Actionable Gap Summary Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {analytics.underservedSpokes.length > 0 ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Underserved Spokes &amp; Feeder Connection Gaps
              </h2>
              <p className="text-xs text-slate-500">
                Spokes missing a parent hub assignment or outbound corridor link to the regional hub network.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {analytics.underservedSpokes.length} open gap
            {analytics.underservedSpokes.length === 1 ? '' : 's'}
          </span>
        </div>

        {analytics.underservedSpokes.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-600">
            All Tier 3 and Tier 4 spokes have an assigned parent hub and active feeder connectivity to a Tier 1 Mega-Hub.
          </div>
        ) : (
          <div className="overflow-x-auto ops-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  <th className="py-2.5 px-4">Airport</th>
                  <th className="py-2.5 px-4">City / Region</th>
                  <th className="py-2.5 px-4">Tier</th>
                  <th className="py-2.5 px-4 text-right">Runway</th>
                  <th className="py-2.5 px-4">Detected Gap</th>
                  <th className="py-2.5 px-4">Suggested Hub</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {analytics.underservedSpokes.map((gap) => (
                  <tr
                    key={gap.airport.iata}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <IataBadge
                        iata={gap.airport.iata}
                        icao={gap.airport.icao}
                        tier={gap.airport.tier}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {gap.airport.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {gap.airport.city}, {gap.airport.country}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <TierPill tier={gap.airport.tier} short />
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {gap.airport.runwayLengthM.toLocaleString()} m
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {gap.issues.map((issue) => (
                          <span
                            key={issue}
                            className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-full whitespace-nowrap"
                          >
                            {ISSUE_LABEL[issue]}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                        <GitBranch className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span className="font-mono font-semibold text-slate-900">
                          {gap.recommendedHubIata}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onAssignGapSpoke(gap)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0258C6] bg-[#0258C6]/5 hover:bg-[#0258C6]/15 border border-[#0258C6]/20 rounded transition-colors"
                      >
                        <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Map Feeder
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
