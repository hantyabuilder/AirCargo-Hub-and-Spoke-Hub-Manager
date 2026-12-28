import {
  AircraftClass,
  Airport,
  AirportTier,
  BottleneckFlag,
  ComputedRoute,
  CorridorLane,
  MctCheck,
  RouteQuery,
  TIER_SHORT,
} from '../types/cargo';

const AIRCRAFT_MAX_SAFE_KG: Record<AircraftClass, number> = {
  'Turboprop/Belly': 3500,
  'Narrow-Body B737F': 18500,
  'Wide-Body B747F/B777F': 98000,
};

const HUB_HANDLING_RATE: Record<AirportTier, number> = {
  'Tier 1: Global Mega-Hub': 0.14,
  'Tier 2: Regional Gateway Hub': 0.19,
  'Tier 3: Commercial Spoke': 0.28,
  'Tier 4: Charter/Excluded': 0.35,
};

function defaultTransferWindow(lane: CorridorLane): number {
  if (typeof lane.transferBufferMins === 'number' && lane.transferBufferMins > 0) {
    return lane.transferBufferMins;
  }
  // Fallback derived from weekly frequency
  if (lane.weeklyFrequency >= 14) return 185;
  if (lane.weeklyFrequency >= 7) return 215;
  return 250;
}

function evaluateRoute(
  legs: CorridorLane[],
  airportMap: Map<string, Airport>,
  query: RouteQuery
): ComputedRoute {
  const stops: string[] = [legs[0].originIata];
  for (const leg of legs) {
    stops.push(leg.destinationIata);
  }

  const bottlenecks: BottleneckFlag[] = [];
  const mctChecks: MctCheck[] = [];

  let totalFlightHours = 0;
  let totalTransferMinutes = 0;
  let baseRatePerKg = 0;
  let backhaulSavingsPerKg = 0;
  let hasBackhaulDiscount = false;

  // Evaluate each leg
  legs.forEach((leg, legIndex) => {
    totalFlightHours += leg.transitTimeHrs;
    const discountPct =
      leg.backhaulDiscountPct && leg.backhaulDiscountPct > 0
        ? leg.backhaulDiscountPct
        : leg.serviceType === 'Charter/Empty Leg'
        ? 25
        : 0;

    const savings = leg.baseRatePerKg * (discountPct / 100);
    baseRatePerKg += leg.baseRatePerKg;
    backhaulSavingsPerKg += savings;

    if (discountPct > 0) {
      hasBackhaulDiscount = true;
      bottlenecks.push({
        severity: 'info',
        code: 'BACKHAUL_OPPORTUNITY',
        legIndex,
        message: `Empty Leg / Backhaul discount of ${discountPct}% on ${leg.originIata}→${leg.destinationIata} (${leg.airline}), saving $${savings.toFixed(2)}/kg.`,
      });
    }

    // 1. Aircraft class weight bottleneck check
    const maxSafe = AIRCRAFT_MAX_SAFE_KG[leg.aircraftClass];
    if (query.weightKg > leg.availableCapacityKg) {
      bottlenecks.push({
        severity: 'error',
        code: 'CAPACITY_EXCEEDED',
        legIndex,
        message: `${leg.originIata}→${leg.destinationIata} (${leg.airline}) has only ${leg.availableCapacityKg.toLocaleString()} kg available vs ${query.weightKg.toLocaleString()} kg requested.`,
      });
    } else if (query.weightKg > maxSafe) {
      bottlenecks.push({
        severity: 'warning',
        code: 'AIRCRAFT_WEIGHT',
        legIndex,
        message: `Aircraft bottleneck: ${leg.aircraftClass} on ${leg.originIata}→${leg.destinationIata} is undersized for ${query.weightKg.toLocaleString()} kg (recommended max ${maxSafe.toLocaleString()} kg). Split load required.`,
      });
    } else if (leg.aircraftClass === 'Turboprop/Belly' && query.weightKg >= 2200) {
      bottlenecks.push({
        severity: 'warning',
        code: 'AIRCRAFT_WEIGHT',
        legIndex,
        message: `Belly/feeder tightness: ${query.weightKg.toLocaleString()} kg on ${leg.originIata}→${leg.destinationIata} (${leg.aircraftClass}) may require main-deck pallet breakdown.`,
      });
    }

    // 2. Special handling checks per leg
    if (query.specialHandling === 'Cold Chain' && !leg.coldChainCapable) {
      bottlenecks.push({
        severity: 'error',
        code: 'COLD_CHAIN_UNSUPPORTED',
        legIndex,
        message: `Cold Chain unsupported on ${leg.originIata}→${leg.destinationIata} (${leg.airline}). Active reefer ULDs unavailable.`,
      });
    }

    if (query.specialHandling === 'Dangerous Goods' && !leg.dangerousGoodsAllowed) {
      bottlenecks.push({
        severity: 'error',
        code: 'DG_RESTRICTED',
        legIndex,
        message: `Dangerous Goods (DG) restricted on ${leg.originIata}→${leg.destinationIata} (${leg.airline}).`,
      });
    }
  });

  // Evaluate every airport in the route (origin, hubs, destination)
  let hubHandlingPerKg = 0;
  stops.forEach((iata, idx) => {
    const ap = airportMap.get(iata);
    if (!ap) return;

    const isTransitHub = idx > 0 && idx < stops.length - 1;
    if (ap.tier === 'Tier 4: Charter/Excluded') {
      bottlenecks.push({
        severity: 'warning',
        code: 'TIER4_CHARTER',
        airportIata: iata,
        message: `${iata} is classified as Tier 4 (Charter/Excluded) — requires special slot and apron approval.`,
      });
    }

    if (query.specialHandling === 'Cold Chain' && !ap.coldChain) {
      bottlenecks.push({
        severity: 'error',
        code: 'COLD_CHAIN_UNSUPPORTED',
        airportIata: iata,
        message: `Airport ${iata} (${ap.city}) lacks Cold Chain storage facilities.`,
      });
    }

    if (query.specialHandling === 'Dangerous Goods' && isTransitHub && !ap.customs247) {
      bottlenecks.push({
        severity: 'warning',
        code: 'CUSTOMS_LIMITED',
        airportIata: iata,
        message: `Transit hub ${iata} lacks 24/7 customs/DG ramp desk; extended clearance delay likely.`,
      });
    }

    if (isTransitHub) {
      hubHandlingPerKg += HUB_HANDLING_RATE[ap.tier];
      const incomingLeg = legs[idx - 1];
      const availableTransferMins =
        typeof query.overrideTransferMins === 'number' && query.overrideTransferMins > 0
          ? query.overrideTransferMins
          : defaultTransferWindow(incomingLeg);
      const marginMins = availableTransferMins - ap.cargoMctMins;

      let status: MctCheck['status'] = 'pass';
      if (marginMins < 0) {
        status = 'fail';
        bottlenecks.push({
          severity: 'error',
          code: 'MCT_VIOLATION',
          airportIata: iata,
          message: `MCT violation at ${iata}: ${availableTransferMins}m transfer is below ${ap.cargoMctMins}m Cargo MCT (${Math.abs(marginMins)}m short).`,
        });
      } else if (marginMins < 35) {
        status = 'tight';
        bottlenecks.push({
          severity: 'warning',
          code: 'MCT_TIGHT',
          airportIata: iata,
          message: `Tight MCT at ${iata}: ${availableTransferMins}m transfer leaves only ${marginMins}m buffer above ${ap.cargoMctMins}m requirement.`,
        });
      }

      mctChecks.push({
        hubIata: iata,
        hubName: ap.city,
        hubMctMins: ap.cargoMctMins,
        availableTransferMins,
        marginMins,
        status,
      });

      totalTransferMinutes += availableTransferMins;
    }
  });

  const totalTransitHours = Number(
    (totalFlightHours + totalTransferMinutes / 60).toFixed(1)
  );
  const effectiveCostPerKg = Number(
    (baseRatePerKg - backhaulSavingsPerKg + hubHandlingPerKg).toFixed(2)
  );
  const totalEstimatedCost = Number((effectiveCostPerKg * query.weightKg).toFixed(0));

  const hasError = bottlenecks.some((b) => b.severity === 'error');
  const hasWarning = bottlenecks.some((b) => b.severity === 'warning');
  const status: ComputedRoute['status'] = hasError
    ? 'Blocked'
    : hasWarning
    ? 'Warning'
    : 'Valid';

  const hierarchyLabel = stops
    .map((iata) => {
      const ap = airportMap.get(iata);
      return ap ? TIER_SHORT[ap.tier] : '?';
    })
    .join(' → ');

  return {
    id: legs.map((l) => l.id).join('__'),
    legs,
    legCount: legs.length as 1 | 2 | 3,
    stops,
    totalFlightHours: Number(totalFlightHours.toFixed(1)),
    totalTransferMinutes,
    totalTransitHours,
    baseRatePerKg: Number(baseRatePerKg.toFixed(2)),
    hubHandlingPerKg: Number(hubHandlingPerKg.toFixed(2)),
    effectiveCostPerKg,
    totalEstimatedCost,
    backhaulSavingsPerKg: Number(backhaulSavingsPerKg.toFixed(2)),
    hasBackhaulDiscount,
    mctChecks,
    bottlenecks,
    status,
    hierarchyLabel,
  };
}

export function findMultiLegRoutes(
  airports: Airport[],
  lanes: CorridorLane[],
  query: RouteQuery,
  maxResults = 36
): ComputedRoute[] {
  const origin = query.originIata.toUpperCase().trim();
  const dest = query.destinationIata.toUpperCase().trim();
  if (!origin || !dest || origin === dest) return [];

  const airportMap = new Map<string, Airport>();
  airports.forEach((a) => airportMap.set(a.iata, a));

  const outgoing = new Map<string, CorridorLane[]>();
  lanes.forEach((lane) => {
    const list = outgoing.get(lane.originIata) ?? [];
    list.push(lane);
    outgoing.set(lane.originIata, list);
  });

  const candidateLegs: CorridorLane[][] = [];

  // 1-Leg (Direct)
  for (const l1 of outgoing.get(origin) ?? []) {
    if (l1.destinationIata === dest) {
      candidateLegs.push([l1]);
    }
  }

  // 2-Leg (1 Hub Transit)
  for (const l1 of outgoing.get(origin) ?? []) {
    const h1 = l1.destinationIata;
    if (h1 === dest || h1 === origin) continue;
    for (const l2 of outgoing.get(h1) ?? []) {
      if (l2.destinationIata === dest) {
        candidateLegs.push([l1, l2]);
      }
    }
  }

  // 3-Leg (2 Hub Transits)
  for (const l1 of outgoing.get(origin) ?? []) {
    const h1 = l1.destinationIata;
    if (h1 === dest || h1 === origin) continue;
    for (const l2 of outgoing.get(h1) ?? []) {
      const h2 = l2.destinationIata;
      if (h2 === dest || h2 === origin || h2 === h1) continue;
      for (const l3 of outgoing.get(h2) ?? []) {
        if (l3.destinationIata === dest) {
          candidateLegs.push([l1, l2, l3]);
        }
      }
    }
  }

  const evaluated = candidateLegs.map((legs) =>
    evaluateRoute(legs, airportMap, query)
  );

  // Sort: Valid first, then Warning, then Blocked; within each, lowest effective cost then shortest transit
  const statusWeight: Record<ComputedRoute['status'], number> = {
    Valid: 0,
    Warning: 1,
    Blocked: 2,
  };

  evaluated.sort((a, b) => {
    if (statusWeight[a.status] !== statusWeight[b.status]) {
      return statusWeight[a.status] - statusWeight[b.status];
    }
    if (a.totalTransitHours !== b.totalTransitHours) {
      return a.totalTransitHours - b.totalTransitHours;
    }
    return a.effectiveCostPerKg - b.effectiveCostPerKg;
  });

  // Deduplicate exact same stop sequence keeping up to 2 best operator combos per stop chain
  const seenPerChain = new Map<string, number>();
  const diverse: ComputedRoute[] = [];
  for (const route of evaluated) {
    const chainKey = route.stops.join('-');
    const count = seenPerChain.get(chainKey) ?? 0;
    if (count < 2) {
      seenPerChain.set(chainKey, count + 1);
      diverse.push(route);
    }
    if (diverse.length >= maxResults) break;
  }

  return diverse;
}
