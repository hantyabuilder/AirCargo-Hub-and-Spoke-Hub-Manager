import { Airport, AirportTier, CorridorLane, ServiceType } from '../types/cargo';

export interface UnderservedSpoke {
  airport: Airport;
  issues: ('NO_PARENT_HUB' | 'NO_OUTBOUND_LANE' | 'NO_MEGAHUB_PATH')[];
  recommendedHubIata: string;
}

export interface NetworkAnalytics {
  totalAirports: number;
  tierCounts: Record<AirportTier, number>;
  totalLanes: number;
  serviceMix: Record<ServiceType, number>;
  avgHubMctMins: number;
  avgTier1MctMins: number;
  avgTier2MctMins: number;
  coldChainCount: number;
  coldChainPct: number;
  customs247Count: number;
  customs247Pct: number;
  backhaulLaneCount: number;
  avgBackhaulDiscountPct: number;
  totalWeeklyFrequency: number;
  underservedSpokes: UnderservedSpoke[];
  regionCounts: { region: string; count: number; coldChain: number }[];
}

function approxDistanceSq(a: Airport, b: Airport): number {
  const dLat = a.lat - b.lat;
  const dLon = a.lon - b.lon;
  return dLat * dLat + dLon * dLon;
}

export function computeNetworkAnalytics(
  airports: Airport[],
  lanes: CorridorLane[]
): NetworkAnalytics {
  const tierCounts: Record<AirportTier, number> = {
    'Tier 1: Global Mega-Hub': 0,
    'Tier 2: Regional Gateway Hub': 0,
    'Tier 3: Commercial Spoke': 0,
    'Tier 4: Charter/Excluded': 0,
  };

  let coldChainCount = 0;
  let customs247Count = 0;
  const regionMap = new Map<string, { count: number; coldChain: number }>();

  const t1Airports: Airport[] = [];
  const t2Airports: Airport[] = [];

  for (const ap of airports) {
    tierCounts[ap.tier]++;
    if (ap.coldChain) coldChainCount++;
    if (ap.customs247) customs247Count++;
    if (ap.tier === 'Tier 1: Global Mega-Hub') t1Airports.push(ap);
    if (ap.tier === 'Tier 2: Regional Gateway Hub') t2Airports.push(ap);

    const reg = regionMap.get(ap.region) ?? { count: 0, coldChain: 0 };
    reg.count++;
    if (ap.coldChain) reg.coldChain++;
    regionMap.set(ap.region, reg);
  }

  const avg = (nums: number[]) =>
    nums.length === 0 ? 0 : Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);

  const avgTier1MctMins = avg(t1Airports.map((a) => a.cargoMctMins));
  const avgTier2MctMins = avg(t2Airports.map((a) => a.cargoMctMins));
  const avgHubMctMins = avg(
    [...t1Airports, ...t2Airports].map((a) => a.cargoMctMins)
  );

  const serviceMix: Record<ServiceType, number> = {
    'Belly Cargo': 0,
    'Scheduled Freighter': 0,
    'Charter/Empty Leg': 0,
  };

  let backhaulLaneCount = 0;
  let discountSum = 0;
  let totalWeeklyFrequency = 0;

  const outgoingByOrigin = new Map<string, string[]>();
  for (const lane of lanes) {
    serviceMix[lane.serviceType]++;
    totalWeeklyFrequency += lane.weeklyFrequency;
    if (
      lane.serviceType === 'Charter/Empty Leg' ||
      (lane.backhaulDiscountPct && lane.backhaulDiscountPct > 0)
    ) {
      backhaulLaneCount++;
      discountSum += lane.backhaulDiscountPct ?? 25;
    }
    const list = outgoingByOrigin.get(lane.originIata) ?? [];
    list.push(lane.destinationIata);
    outgoingByOrigin.set(lane.originIata, list);
  }

  const t1Set = new Set(t1Airports.map((a) => a.iata));

  // BFS reachability up to 3 hops to any Tier 1 Mega-Hub
  function canReachMegaHub(startIata: string): boolean {
    const visited = new Set<string>([startIata]);
    const queue: { iata: string; depth: number }[] = [{ iata: startIata, depth: 0 }];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (t1Set.has(current.iata)) return true;
      if (current.depth >= 3) continue;
      for (const next of outgoingByOrigin.get(current.iata) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push({ iata: next, depth: current.depth + 1 });
        }
      }
    }
    return false;
  }

  const hubCandidates = t2Airports.length > 0 ? t2Airports : t1Airports;

  const underservedSpokes: UnderservedSpoke[] = [];
  for (const ap of airports) {
    if (
      ap.tier !== 'Tier 3: Commercial Spoke' &&
      ap.tier !== 'Tier 4: Charter/Excluded'
    ) {
      continue;
    }
    const issues: UnderservedSpoke['issues'] = [];
    if (!ap.parentHubIata) {
      issues.push('NO_PARENT_HUB');
    }
    const outbound = outgoingByOrigin.get(ap.iata) ?? [];
    if (outbound.length === 0) {
      issues.push('NO_OUTBOUND_LANE');
    } else if (!canReachMegaHub(ap.iata)) {
      issues.push('NO_MEGAHUB_PATH');
    }

    if (issues.length > 0) {
      // Find nearest Tier 2/1 hub by coordinate proximity
      let bestHub = 'CGK';
      let bestDist = Infinity;
      for (const h of hubCandidates) {
        const d = approxDistanceSq(ap, h);
        if (d < bestDist) {
          bestDist = d;
          bestHub = h.iata;
        }
      }
      underservedSpokes.push({
        airport: ap,
        issues,
        recommendedHubIata: bestHub,
      });
    }
  }

  const totalAirports = airports.length;
  const regionCounts = Array.from(regionMap.entries())
    .map(([region, stats]) => ({ region, ...stats }))
    .sort((a, b) => b.count - a.count);

  return {
    totalAirports,
    tierCounts,
    totalLanes: lanes.length,
    serviceMix,
    avgHubMctMins,
    avgTier1MctMins,
    avgTier2MctMins,
    coldChainCount,
    coldChainPct:
      totalAirports === 0 ? 0 : Math.round((coldChainCount / totalAirports) * 100),
    customs247Count,
    customs247Pct:
      totalAirports === 0 ? 0 : Math.round((customs247Count / totalAirports) * 100),
    backhaulLaneCount,
    avgBackhaulDiscountPct:
      backhaulLaneCount === 0 ? 0 : Math.round(discountSum / backhaulLaneCount),
    totalWeeklyFrequency,
    underservedSpokes,
    regionCounts,
  };
}
