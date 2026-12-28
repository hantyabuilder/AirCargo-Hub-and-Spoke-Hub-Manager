import React, { useMemo, useState } from 'react';
import {
  Airport,
  ComputedRoute,
  CorridorLane,
  SpecialHandling,
} from '../types/cargo';
import { findMultiLegRoutes } from '../utils/routing';
import { IataBadge, RouteStatusPill, ServiceTypePill } from './StatusBadges';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Info,
  Link2,
  Plane,
  ShieldAlert,
  Snowflake,
  Tag,
  XCircle,
} from 'lucide-react';

interface RouteSimulatorProps {
  airports: Airport[];
  lanes: CorridorLane[];
  onSuggestCreateLane: (originIata: string, destIata: string) => void;
}

type SortOption = 'recommended' | 'fastest' | 'cheapest' | 'savings';

const PRESET_SCENARIOS: {
  label: string;
  origin: string;
  dest: string;
  weightKg: number;
  handling: SpecialHandling;
}[] = [
  { label: 'SRG → NRT · 12t General', origin: 'SRG', dest: 'NRT', weightKg: 12000, handling: 'General' },
  { label: 'BPN → FRA · 4.5t Cold', origin: 'BPN', dest: 'FRA', weightKg: 4500, handling: 'Cold Chain' },
  { label: 'SRG → PVG · 20t Heavy', origin: 'SRG', dest: 'PVG', weightKg: 20000, handling: 'General' },
  { label: 'DPS → FRA · 2.5t DG', origin: 'DPS', dest: 'FRA', weightKg: 2500, handling: 'Dangerous Goods' },
];

export function RouteSimulator({
  airports,
  lanes,
  onSuggestCreateLane,
}: RouteSimulatorProps) {
  const [originIata, setOriginIata] = useState('SRG');
  const [destinationIata, setDestinationIata] = useState('NRT');
  const [weightKg, setWeightKg] = useState(12000);
  const [specialHandling, setSpecialHandling] =
    useState<SpecialHandling>('General');
  const [overrideTransferMins, setOverrideTransferMins] = useState<string>('');
  const [legFilter, setLegFilter] = useState<'ALL' | 1 | 2 | 3>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VALID' | 'BACKHAUL'>(
    'ALL'
  );
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const airportMap = useMemo(() => {
    const m = new Map<string, Airport>();
    airports.forEach((a) => m.set(a.iata, a));
    return m;
  }, [airports]);

  const sortedAirports = useMemo(
    () => [...airports].sort((a, b) => a.iata.localeCompare(b.iata)),
    [airports]
  );

  const routes = useMemo(() => {
    const override =
      overrideTransferMins.trim() === ''
        ? null
        : Number(overrideTransferMins) || null;
    return findMultiLegRoutes(airports, lanes, {
      originIata,
      destinationIata,
      weightKg: Math.max(100, weightKg || 100),
      specialHandling,
      overrideTransferMins: override,
    });
  }, [
    airports,
    lanes,
    originIata,
    destinationIata,
    weightKg,
    specialHandling,
    overrideTransferMins,
  ]);

  const displayedRoutes = useMemo(() => {
    const list = routes.filter((r) => {
      if (legFilter !== 'ALL' && r.legCount !== legFilter) return false;
      if (statusFilter === 'VALID' && r.status !== 'Valid') return false;
      if (statusFilter === 'BACKHAUL' && !r.hasBackhaulDiscount) return false;
      return true;
    });

    if (sortBy === 'fastest') {
      list.sort((a, b) => a.totalTransitHours - b.totalTransitHours);
    } else if (sortBy === 'cheapest') {
      list.sort((a, b) => a.effectiveCostPerKg - b.effectiveCostPerKg);
    } else if (sortBy === 'savings') {
      list.sort((a, b) => b.backhaulSavingsPerKg - a.backhaulSavingsPerKg);
    }
    return list;
  }, [routes, legFilter, statusFilter, sortBy]);

  const summary = useMemo(() => {
    const valid = routes.filter((r) => r.status === 'Valid').length;
    const warning = routes.filter((r) => r.status === 'Warning').length;
    const blocked = routes.filter((r) => r.status === 'Blocked').length;
    const backhaul = routes.filter((r) => r.hasBackhaulDiscount).length;
    const fastest =
      routes.length > 0
        ? Math.min(...routes.map((r) => r.totalTransitHours))
        : null;
    const cheapest =
      routes.length > 0
        ? Math.min(...routes.map((r) => r.effectiveCostPerKg))
        : null;
    return { valid, warning, blocked, backhaul, fastest, cheapest };
  }, [routes]);

  const handleSwap = () => {
    setOriginIata(destinationIata);
    setDestinationIata(originIata);
  };

  return (
    <div className="space-y-5">
      {/* Control Panel */}
      <section
        aria-label="Route simulation parameters"
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          {/* Origin */}
          <div className="lg:col-span-3">
            <label
              htmlFor="sim-origin"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Origin IATA
            </label>
            <select
              id="sim-origin"
              value={originIata}
              onChange={(e) => setOriginIata(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30"
            >
              {sortedAirports.map((a) => (
                <option key={a.iata} value={a.iata}>
                  {a.iata} · {a.city} ({a.tier.split(':')[0]})
                </option>
              ))}
            </select>
          </div>

          {/* Swap Button */}
          <div className="lg:col-span-1 flex lg:justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap origin and destination"
              className="w-full lg:w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          {/* Destination */}
          <div className="lg:col-span-3">
            <label
              htmlFor="sim-dest"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Destination IATA
            </label>
            <select
              id="sim-dest"
              value={destinationIata}
              onChange={(e) => setDestinationIata(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30"
            >
              {sortedAirports.map((a) => (
                <option key={a.iata} value={a.iata}>
                  {a.iata} · {a.city} ({a.tier.split(':')[0]})
                </option>
              ))}
            </select>
          </div>

          {/* Cargo Weight */}
          <div className="lg:col-span-2">
            <label
              htmlFor="sim-weight"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Cargo Weight (kg)
            </label>
            <input
              id="sim-weight"
              type="number"
              min={100}
              max={100000}
              step={500}
              value={weightKg}
              onChange={(e) => setWeightKg(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30"
            />
          </div>

          {/* Hub Transfer Override */}
          <div className="lg:col-span-3">
            <label
              htmlFor="sim-transfer"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Hub Transfer Simulation
            </label>
            <select
              id="sim-transfer"
              value={overrideTransferMins}
              onChange={(e) => setOverrideTransferMins(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0258C6]/30"
            >
              <option value="">Scheduled Lane Buffer (Default)</option>
              <option value="90">Stress Test: 90m (Tight Connect)</option>
              <option value="150">Stress Test: 150m Connect</option>
              <option value="185">Stress Test: 185m Connect</option>
              <option value="240">Conservative: 240m Connect</option>
              <option value="360">Extended Hold: 360m Connect</option>
            </select>
          </div>
        </div>

        {/* Handling + Quick Demo Scenarios */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              Special Handling:
            </span>
            <div
              role="radiogroup"
              aria-label="Special handling requirements"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md"
            >
              {(['General', 'Cold Chain', 'Dangerous Goods'] as SpecialHandling[]).map(
                (h) => {
                  const active = specialHandling === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSpecialHandling(h)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {h === 'Cold Chain' && (
                        <Snowflake className="w-3 h-3 text-sky-600" aria-hidden="true" />
                      )}
                      {h === 'Dangerous Goods' && (
                        <ShieldAlert className="w-3 h-3 text-amber-600" aria-hidden="true" />
                      )}
                      {h}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-1">Scenarios:</span>
            {PRESET_SCENARIOS.map((sc) => (
              <button
                key={sc.label}
                type="button"
                onClick={() => {
                  setOriginIata(sc.origin);
                  setDestinationIata(sc.dest);
                  setWeightKg(sc.weightKg);
                  setSpecialHandling(sc.handling);
                  setOverrideTransferMins('');
                }}
                className="px-2 py-1 text-[11px] font-mono text-slate-700 bg-slate-50 hover:bg-blue-50 hover:text-[#0258C6] border border-slate-200 hover:border-blue-200 rounded transition-colors whitespace-nowrap"
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Summary & Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {routes.length} paths found
          </span>
          <span className="text-emerald-800 tabular-nums">
            <strong>{summary.valid}</strong> Cleared
          </span>
          <span className="text-amber-800 tabular-nums">
            <strong>{summary.warning}</strong> Warning
          </span>
          <span className="text-red-800 tabular-nums">
            <strong>{summary.blocked}</strong> Blocked
          </span>
          {summary.backhaul > 0 && (
            <span className="text-cyan-800 inline-flex items-center gap-1 tabular-nums">
              <Tag className="w-3 h-3" aria-hidden="true" />
              <strong>{summary.backhaul}</strong> Backhaul Deals
            </span>
          )}
          {summary.fastest !== null && (
            <span className="hidden md:inline text-slate-500 font-mono tabular-nums">
              Fastest {summary.fastest.toFixed(1)}h · Best ${summary.cheapest?.toFixed(2)}/kg
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Filter by leg count"
            value={String(legFilter)}
            onChange={(e) => {
              const v = e.target.value;
              setLegFilter(v === 'ALL' ? 'ALL' : (Number(v) as 1 | 2 | 3));
            }}
            className="px-2 py-1 border border-slate-300 rounded bg-white"
          >
            <option value="ALL">All Legs (1–3)</option>
            <option value="1">1-Leg Direct</option>
            <option value="2">2-Leg (1 Hub)</option>
            <option value="3">3-Leg (2 Hubs)</option>
          </select>

          <select
            aria-label="Filter route status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | 'VALID' | 'BACKHAUL')
            }
            className="px-2 py-1 border border-slate-300 rounded bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="VALID">Cleared Only</option>
            <option value="BACKHAUL">Backhaul Discounts</option>
          </select>

          <select
            aria-label="Sort routes"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-2 py-1 border border-slate-300 rounded bg-white"
          >
            <option value="recommended">Sort: Recommended</option>
            <option value="fastest">Sort: Fastest Transit</option>
            <option value="cheapest">Sort: Lowest $/kg</option>
            <option value="savings">Sort: Best Backhaul Savings</option>
          </select>
        </div>
      </div>

      {/* Route Results List */}
      {displayedRoutes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <Plane className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-900">
            No {legFilter !== 'ALL' ? `${legFilter}-leg ` : ''}routing path found from{' '}
            {originIata} to {destinationIata}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {originIata === destinationIata
              ? 'Select two different airports to calculate multi-leg transit paths.'
              : 'Map a feeder lane from the origin airport to a regional gateway hub or widen your filter selection.'}
          </p>
          {originIata !== destinationIata && (
            <button
              type="button"
              onClick={() => onSuggestCreateLane(originIata, destinationIata)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0258C6] hover:bg-[#0247A3] rounded-md"
            >
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              Create Corridor Lane in Topology Mapper
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3" data-testid="route-results-list">
          {displayedRoutes.map((route) => {
            const isExpanded = expandedId === route.id;
            const visibleBottlenecks = route.bottlenecks.filter(
              (b) => b.code !== 'BACKHAUL_OPPORTUNITY'
            );
            return (
              <article
                key={route.id}
                className={`bg-white border rounded-lg overflow-hidden transition-colors ${
                  route.status === 'Blocked'
                    ? 'border-red-200'
                    : route.status === 'Warning'
                    ? 'border-amber-200'
                    : 'border-slate-200'
                }`}
              >
                {/* Route Card Header */}
                <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <RouteStatusPill status={route.status} />
                    <span className="font-mono text-xs font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                      {route.legCount}-Leg
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      {route.hierarchyLabel}
                    </span>
                    {route.hasBackhaulDiscount && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200 rounded-full whitespace-nowrap">
                        <Tag className="w-3 h-3" aria-hidden="true" />
                        Backhaul Saves ${route.backhaulSavingsPerKg.toFixed(2)}/kg
                      </span>
                    )}
                  </div>

                  {/* Cost & Transit Summary */}
                  <div className="flex items-center gap-5 shrink-0">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-500 uppercase">
                        Total Transit
                      </div>
                      <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {route.totalTransitHours.toFixed(1)}h
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-500 uppercase">
                        All-in Rate
                      </div>
                      <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        ${route.effectiveCostPerKg.toFixed(2)}
                        <span className="text-[11px] font-normal text-slate-500">
                          /kg
                        </span>
                      </div>
                    </div>
                    <div className="text-right hidden sm:block">
                      <div className="text-[10px] text-slate-500 uppercase">
                        Est. Shipment ({(weightKg / 1000).toFixed(1)}t)
                      </div>
                      <div className="font-mono text-sm font-bold text-[#0B1526] tabular-nums">
                        ${route.totalEstimatedCost.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Visual Route Connector Timeline */}
                <div className="px-5 py-4 overflow-x-auto ops-scroll">
                  <div className="flex items-center gap-0 min-w-[620px]">
                    {route.stops.map((iata, idx) => {
                      const ap = airportMap.get(iata);
                      const outgoingLeg = route.legs[idx];
                      const mctCheck = route.mctChecks.find(
                        (c) => c.hubIata === iata
                      );
                      const isOrigin = idx === 0;
                      const isDest = idx === route.stops.length - 1;

                      return (
                        <React.Fragment key={`${route.id}-${iata}-${idx}`}>
                          {/* Airport Node */}
                          <div className="flex flex-col items-center shrink-0 min-w-[88px]">
                            <IataBadge
                              iata={iata}
                              tier={ap?.tier}
                            />
                            <div className="text-[11px] font-medium text-slate-700 mt-1 text-center leading-tight">
                              {ap?.city ?? iata}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {isOrigin
                                ? 'Origin'
                                : isDest
                                ? 'Destination'
                                : 'Transit Hub'}
                            </div>
                            {mctCheck && (
                              <div
                                className={`mt-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border whitespace-nowrap tabular-nums ${
                                  mctCheck.status === 'fail'
                                    ? 'bg-red-50 text-red-800 border-red-200'
                                    : mctCheck.status === 'tight'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}
                              >
                                {mctCheck.availableTransferMins}m / {mctCheck.hubMctMins}m MCT
                              </div>
                            )}
                          </div>

                          {/* Visual Connector Leg */}
                          {outgoingLeg && (
                            <div className="flex-1 px-2 min-w-[165px]">
                              <div className="text-center mb-1">
                                <div className="text-[11px] font-semibold text-slate-800 truncate">
                                  {outgoingLeg.airline}
                                </div>
                                <div className="flex items-center justify-center gap-1 mt-0.5">
                                  <ServiceTypePill
                                    serviceType={outgoingLeg.serviceType}
                                    backhaulDiscountPct={
                                      outgoingLeg.backhaulDiscountPct
                                    }
                                  />
                                </div>
                              </div>
                              <div className="relative flex items-center my-1.5">
                                <div
                                  className={`h-0.5 flex-1 ${
                                    outgoingLeg.serviceType === 'Charter/Empty Leg'
                                      ? 'border-t-2 border-dashed border-cyan-500 bg-transparent'
                                      : 'bg-slate-300'
                                  }`}
                                />
                                <div className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px] text-slate-600 tabular-nums shrink-0 mx-1">
                                  {outgoingLeg.transitTimeHrs.toFixed(1)}h · $
                                  {outgoingLeg.baseRatePerKg.toFixed(2)}
                                </div>
                                <div
                                  className={`h-0.5 flex-1 ${
                                    outgoingLeg.serviceType === 'Charter/Empty Leg'
                                      ? 'border-t-2 border-dashed border-cyan-500 bg-transparent'
                                      : 'bg-slate-300'
                                  }`}
                                />
                                <Plane
                                  className="w-3.5 h-3.5 text-[#0258C6] shrink-0 rotate-90 -ml-0.5"
                                  aria-hidden="true"
                                />
                              </div>
                              <div className="text-center text-[10px] text-slate-500 font-mono tabular-nums">
                                {outgoingLeg.aircraftClass} · Cap{' '}
                                {(outgoingLeg.availableCapacityKg / 1000).toFixed(1)}t
                              </div>
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                {/* Automated Validation Checks Footer */}
                <div className="px-5 py-3 bg-slate-50/75 border-t border-slate-100 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-[240px]">
                      {visibleBottlenecks.length === 0 ? (
                        <div className="inline-flex items-center gap-1.5 text-xs text-emerald-800 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          All MCT windows, aircraft weight limits, and {specialHandling.toLowerCase()} handling checks passed.
                        </div>
                      ) : (
                        visibleBottlenecks.map((flag, i) => (
                          <div
                            key={`${flag.code}-${i}`}
                            className={`flex items-start gap-1.5 text-xs ${
                              flag.severity === 'error'
                                ? 'text-red-800'
                                : flag.severity === 'warning'
                                ? 'text-amber-900'
                                : 'text-cyan-800'
                            }`}
                          >
                            {flag.severity === 'error' ? (
                              <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                            ) : flag.severity === 'warning' ? (
                              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{flag.message}</span>
                          </div>
                        ))
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : route.id)}
                      className="text-xs font-semibold text-[#0258C6] hover:underline whitespace-nowrap shrink-0"
                    >
                      {isExpanded ? 'Hide Cost Breakdown' : 'Cost & Handling Details'}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-2.5 mt-2 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase">Base Freight Rate</div>
                        <div className="font-mono font-semibold text-slate-800 tabular-nums">
                          ${route.baseRatePerKg.toFixed(2)} / kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase">Backhaul Discount</div>
                        <div className="font-mono font-semibold text-cyan-800 tabular-nums">
                          -${route.backhaulSavingsPerKg.toFixed(2)} / kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase">Hub Handling Fees</div>
                        <div className="font-mono font-semibold text-slate-800 tabular-nums">
                          +${route.hubHandlingPerKg.toFixed(2)} / kg
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase">Flight / Transfer Split</div>
                        <div className="font-mono font-semibold text-slate-800 tabular-nums">
                          {route.totalFlightHours}h air · {Math.round(route.totalTransferMinutes / 60 * 10) / 10}h hub
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
