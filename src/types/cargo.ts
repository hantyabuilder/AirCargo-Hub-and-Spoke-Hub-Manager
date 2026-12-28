export type AirportTier =
  | 'Tier 1: Global Mega-Hub'
  | 'Tier 2: Regional Gateway Hub'
  | 'Tier 3: Commercial Spoke'
  | 'Tier 4: Charter/Excluded';

export type AircraftClass =
  | 'Wide-Body B747F/B777F'
  | 'Narrow-Body B737F'
  | 'Turboprop/Belly';

export type ServiceType =
  | 'Belly Cargo'
  | 'Scheduled Freighter'
  | 'Charter/Empty Leg';

export type TrafficRights =
  | '3rd/4th Freedom'
  | '5th Freedom'
  | 'ASEAN Open Skies';

export type SpecialHandling = 'General' | 'Cold Chain' | 'Dangerous Goods';

export interface Airport {
  iata: string;
  icao: string;
  name: string;
  city: string;
  country: string;
  region: string;
  tier: AirportTier;
  runwayLengthM: number;
  maxAircraftClass: AircraftClass;
  customs247: boolean;
  coldChain: boolean;
  cargoMctMins: number;
  scheduledService: boolean;
  parentHubIata: string | null;
  lat: number;
  lon: number;
  notes?: string;
}

export interface CorridorLane {
  id: string;
  originIata: string;
  destinationIata: string;
  airline: string;
  serviceType: ServiceType;
  aircraftClass: AircraftClass;
  weeklyFrequency: number;
  availableCapacityKg: number;
  baseRatePerKg: number;
  transitTimeHrs: number;
  trafficRights: TrafficRights;
  backhaulDiscountPct?: number;
  dangerousGoodsAllowed: boolean;
  coldChainCapable: boolean;
  /** Average scheduled connection layover window (mins) when transferring out of this hub */
  transferBufferMins?: number;
}

export interface ClassifierRules {
  tier1MinRunwayM: number;
  tier1RequiresCustoms247: boolean;
  tier1RequiresColdChain: boolean;
  tier2MinRunwayM: number;
  tier2RequiresCustoms247: boolean;
  tier3MinRunwayM: number;
  tier3RequiresScheduled: boolean;
}

export interface ClassificationResult {
  tier: AirportTier;
  maxAircraftClass: AircraftClass;
  reasons: string[];
}

export interface MctCheck {
  hubIata: string;
  hubName: string;
  hubMctMins: number;
  availableTransferMins: number;
  marginMins: number;
  status: 'pass' | 'tight' | 'fail';
}

export interface BottleneckFlag {
  severity: 'warning' | 'error' | 'info';
  code:
    | 'AIRCRAFT_WEIGHT'
    | 'CAPACITY_EXCEEDED'
    | 'COLD_CHAIN_UNSUPPORTED'
    | 'DG_RESTRICTED'
    | 'CUSTOMS_LIMITED'
    | 'MCT_VIOLATION'
    | 'MCT_TIGHT'
    | 'BACKHAUL_OPPORTUNITY'
    | 'TIER4_CHARTER';
  legIndex?: number;
  airportIata?: string;
  message: string;
}

export interface ComputedRoute {
  id: string;
  legs: CorridorLane[];
  legCount: 1 | 2 | 3;
  stops: string[]; // full sequence e.g. ['SRG', 'CGK', 'NRT']
  totalFlightHours: number;
  totalTransferMinutes: number;
  totalTransitHours: number;
  baseRatePerKg: number;
  hubHandlingPerKg: number;
  effectiveCostPerKg: number;
  totalEstimatedCost: number;
  backhaulSavingsPerKg: number;
  hasBackhaulDiscount: boolean;
  mctChecks: MctCheck[];
  bottlenecks: BottleneckFlag[];
  status: 'Valid' | 'Warning' | 'Blocked';
  hierarchyLabel: string;
}

export interface RouteQuery {
  originIata: string;
  destinationIata: string;
  weightKg: number;
  specialHandling: SpecialHandling;
  /** Optional simulation override for hub transfer window (minutes). Null uses lane schedule. */
  overrideTransferMins?: number | null;
}

export interface NetworkState {
  airports: Airport[];
  lanes: CorridorLane[];
  classifierRules: ClassifierRules;
  lastUpdatedIso: string;
}

export type ActiveView = 'overview' | 'registry' | 'topology' | 'simulator';

export const TIER_ORDER: Record<AirportTier, number> = {
  'Tier 1: Global Mega-Hub': 1,
  'Tier 2: Regional Gateway Hub': 2,
  'Tier 3: Commercial Spoke': 3,
  'Tier 4: Charter/Excluded': 4,
};

export const TIER_SHORT: Record<AirportTier, string> = {
  'Tier 1: Global Mega-Hub': 'T1',
  'Tier 2: Regional Gateway Hub': 'T2',
  'Tier 3: Commercial Spoke': 'T3',
  'Tier 4: Charter/Excluded': 'T4',
};

export const DEFAULT_CLASSIFIER_RULES: ClassifierRules = {
  tier1MinRunwayM: 3600,
  tier1RequiresCustoms247: true,
  tier1RequiresColdChain: true,
  tier2MinRunwayM: 2800,
  tier2RequiresCustoms247: true,
  tier3MinRunwayM: 1800,
  tier3RequiresScheduled: true,
};
