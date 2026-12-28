import {
  AircraftClass,
  Airport,
  AirportTier,
  ClassificationResult,
  ClassifierRules,
  CorridorLane,
  DEFAULT_CLASSIFIER_RULES,
  NetworkState,
} from '../types/cargo';

export interface ClassifiableAirportInput {
  runwayLengthM: number;
  scheduledService: boolean;
  customs247: boolean;
  coldChain: boolean;
  /** Optional explicit max aircraft class override */
  maxAircraftClass?: AircraftClass;
}

export function inferMaxAircraftClass(runwayLengthM: number): AircraftClass {
  if (runwayLengthM >= 2900) return 'Wide-Body B747F/B777F';
  if (runwayLengthM >= 2100) return 'Narrow-Body B737F';
  return 'Turboprop/Belly';
}

export function classifyAirport(
  input: ClassifiableAirportInput,
  rules: ClassifierRules = DEFAULT_CLASSIFIER_RULES
): ClassificationResult {
  const reasons: string[] = [];
  const maxAircraftClass =
    input.maxAircraftClass ?? inferMaxAircraftClass(input.runwayLengthM);

  const meetsT1Runway = input.runwayLengthM >= rules.tier1MinRunwayM;
  const meetsT1Customs = !rules.tier1RequiresCustoms247 || input.customs247;
  const meetsT1Cold = !rules.tier1RequiresColdChain || input.coldChain;

  if (meetsT1Runway && input.scheduledService && meetsT1Customs && meetsT1Cold) {
    reasons.push(`Runway ${input.runwayLengthM}m >= ${rules.tier1MinRunwayM}m`);
    reasons.push('Scheduled cargo/commercial service');
    if (rules.tier1RequiresCustoms247) reasons.push('24/7 Customs clearance');
    if (rules.tier1RequiresColdChain) reasons.push('Cold Chain certified');
    return {
      tier: 'Tier 1: Global Mega-Hub',
      maxAircraftClass,
      reasons,
    };
  }

  const meetsT2Runway = input.runwayLengthM >= rules.tier2MinRunwayM;
  const meetsT2Customs = !rules.tier2RequiresCustoms247 || input.customs247;

  if (meetsT2Runway && input.scheduledService && meetsT2Customs) {
    reasons.push(`Runway ${input.runwayLengthM}m >= ${rules.tier2MinRunwayM}m`);
    reasons.push('Scheduled service active');
    if (rules.tier2RequiresCustoms247) reasons.push('24/7 Customs available');
    if (!meetsT1Runway) {
      reasons.push(`Below T1 runway threshold (${rules.tier1MinRunwayM}m)`);
    } else if (!meetsT1Cold) {
      reasons.push('Missing Cold Chain certification for T1');
    }
    return {
      tier: 'Tier 2: Regional Gateway Hub',
      maxAircraftClass,
      reasons,
    };
  }

  const meetsT3Runway = input.runwayLengthM >= rules.tier3MinRunwayM;
  const meetsT3Scheduled = !rules.tier3RequiresScheduled || input.scheduledService;

  if (meetsT3Runway && meetsT3Scheduled) {
    reasons.push(`Runway ${input.runwayLengthM}m >= ${rules.tier3MinRunwayM}m`);
    if (rules.tier3RequiresScheduled) reasons.push('Scheduled service active');
    if (!meetsT2Customs) reasons.push('Limited customs hours (not 24/7)');
    if (!meetsT2Runway) {
      reasons.push(`Below T2 runway threshold (${rules.tier2MinRunwayM}m)`);
    }
    return {
      tier: 'Tier 3: Commercial Spoke',
      maxAircraftClass,
      reasons,
    };
  }

  if (!input.scheduledService) {
    reasons.push('No scheduled commercial service');
  }
  if (input.runwayLengthM < rules.tier3MinRunwayM) {
    reasons.push(`Runway ${input.runwayLengthM}m < ${rules.tier3MinRunwayM}m`);
  }
  reasons.push('Assigned to Charter/Excluded pool');

  return {
    tier: 'Tier 4: Charter/Excluded',
    maxAircraftClass,
    reasons,
  };
}

/** Robust RFC-4180 style CSV line parser handling quoted commas and escaped quotes */
export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

const REGION_FROM_CONTINENT: Record<string, string> = {
  AS: 'Asia-Pacific',
  EU: 'Europe',
  NA: 'North America',
  SA: 'South America',
  AF: 'Africa',
  OC: 'Oceania',
  AN: 'Antarctica',
};

const COUNTRY_NAME_MAP: Record<string, string> = {
  ID: 'Indonesia',
  SG: 'Singapore',
  MY: 'Malaysia',
  TH: 'Thailand',
  VN: 'Vietnam',
  PH: 'Philippines',
  CN: 'China',
  HK: 'China',
  TW: 'Taiwan',
  JP: 'Japan',
  KR: 'South Korea',
  IN: 'India',
  AU: 'Australia',
  AE: 'United Arab Emirates',
  QA: 'Qatar',
  DE: 'Germany',
  NL: 'Netherlands',
  GB: 'United Kingdom',
  FR: 'France',
  US: 'United States',
};

function parseBool(value: string | undefined, fallback = false): boolean {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  return ['yes', 'true', '1', 'y'].includes(normalized);
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function parseTierString(value: string | undefined): AirportTier | null {
  if (!value) return null;
  const v = value.toLowerCase();
  if (v.includes('tier 1') || v === 't1') return 'Tier 1: Global Mega-Hub';
  if (v.includes('tier 2') || v === 't2') return 'Tier 2: Regional Gateway Hub';
  if (v.includes('tier 3') || v === 't3') return 'Tier 3: Commercial Spoke';
  if (v.includes('tier 4') || v === 't4') return 'Tier 4: Charter/Excluded';
  return null;
}

export interface ParsedCsvPreview {
  airports: Airport[];
  skippedRows: number;
  errors: string[];
  classifications: Record<string, ClassificationResult>;
}

export function parseAirportCsv(
  csvText: string,
  rules: ClassifierRules = DEFAULT_CLASSIFIER_RULES,
  autoClassify = true
): ParsedCsvPreview {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return {
      airports: [],
      skippedRows: 0,
      errors: ['CSV must include a header row and at least one airport row.'],
      classifications: {},
    };
  }

  const headers = parseCsvLine(lines[0]).map(normalizeHeader);
  const colIndex = (candidates: string[]) =>
    headers.findIndex((h) => candidates.includes(h));

  const idxIata = colIndex(['iata', 'iata_code', 'code']);
  const idxIcao = colIndex(['icao', 'icao_code', 'ident', 'gps_code']);
  const idxName = colIndex(['name', 'airport_name']);
  const idxCity = colIndex(['city', 'municipality']);
  const idxCountry = colIndex(['country', 'iso_country']);
  const idxRegion = colIndex(['region', 'continent']);
  const idxRunwayM = colIndex(['runway_length_m', 'runway_m', 'length_m']);
  const idxRunwayFt = colIndex(['runway_length_ft', 'length_ft', 'runway_ft']);
  const idxScheduled = colIndex(['scheduled_service', 'scheduled']);
  const idxCustoms = colIndex(['customs_247', 'customs', 'customs247']);
  const idxCold = colIndex(['cold_chain', 'coldchain']);
  const idxMct = colIndex(['cargo_mct_mins', 'mct_mins', 'mct']);
  const idxTier = colIndex(['tier']);
  const idxParent = colIndex(['parent_hub_iata', 'parent_hub', 'parent']);
  const idxLat = colIndex(['lat', 'latitude_deg', 'latitude']);
  const idxLon = colIndex(['lon', 'lng', 'longitude_deg', 'longitude']);
  const idxType = colIndex(['type', 'airport_type']);

  if (idxIata === -1 && idxIcao === -1) {
    return {
      airports: [],
      skippedRows: 0,
      errors: ['CSV header must contain an IATA column (e.g. iata_code or iata).'],
      classifications: {},
    };
  }

  const airports: Airport[] = [];
  const classifications: Record<string, ClassificationResult> = {};
  const errors: string[] = [];
  let skippedRows = 0;

  for (let i = 1; i < lines.length; i++) {
    const row = parseCsvLine(lines[i]);
    const rawIata = (idxIata >= 0 ? row[idxIata] : '')?.toUpperCase().trim() ?? '';
    const rawIcao = (idxIcao >= 0 ? row[idxIcao] : '')?.toUpperCase().trim() ?? '';
    const iata = rawIata || (rawIcao.length >= 3 ? rawIcao.slice(-3) : '');

    if (!iata || iata.length !== 3 || !/^[A-Z0-9]{3}$/.test(iata)) {
      skippedRows++;
      if (errors.length < 5) {
        errors.push(`Row ${i + 1}: missing or invalid 3-character IATA code.`);
      }
      continue;
    }

    const name = (idxName >= 0 ? row[idxName] : '') || `${iata} Airport`;
    const city = (idxCity >= 0 ? row[idxCity] : '') || 'Unknown';
    const rawCountry = (idxCountry >= 0 ? row[idxCountry] : '') || 'ID';
    const country = COUNTRY_NAME_MAP[rawCountry.toUpperCase()] ?? rawCountry;
    const rawRegion = (idxRegion >= 0 ? row[idxRegion] : '') || '';
    let region = REGION_FROM_CONTINENT[rawRegion.toUpperCase()] ?? rawRegion;
    if (country === 'Indonesia') region = 'Indonesia';
    if (!region) region = 'Asia-Pacific';

    let runwayLengthM = 2400;
    if (idxRunwayM >= 0 && row[idxRunwayM]) {
      const parsed = Number(row[idxRunwayM]);
      if (!Number.isNaN(parsed) && parsed > 0) runwayLengthM = Math.round(parsed);
    } else if (idxRunwayFt >= 0 && row[idxRunwayFt]) {
      const parsed = Number(row[idxRunwayFt]);
      if (!Number.isNaN(parsed) && parsed > 0) {
        runwayLengthM = Math.round(parsed * 0.3048);
      }
    } else if (idxType >= 0 && row[idxType]) {
      const t = row[idxType].toLowerCase();
      if (t.includes('large_airport')) runwayLengthM = 3400;
      else if (t.includes('medium_airport')) runwayLengthM = 2400;
      else runwayLengthM = 1400;
    }

    const scheduledService =
      idxScheduled >= 0 ? parseBool(row[idxScheduled], true) : true;
    const customs247 = idxCustoms >= 0 ? parseBool(row[idxCustoms], false) : runwayLengthM >= 3200;
    const coldChain = idxCold >= 0 ? parseBool(row[idxCold], false) : runwayLengthM >= 3500;
    const rawMct = idxMct >= 0 ? Number(row[idxMct]) : NaN;
    const cargoMctMins =
      !Number.isNaN(rawMct) && rawMct >= 30 ? Math.round(rawMct) : customs247 ? 170 : 125;

    const classification = classifyAirport(
      { runwayLengthM, scheduledService, customs247, coldChain },
      rules
    );
    classifications[iata] = classification;

    const explicitTier = idxTier >= 0 ? parseTierString(row[idxTier]) : null;
    const tier = autoClassify || !explicitTier ? classification.tier : explicitTier;

    const rawParent = idxParent >= 0 ? row[idxParent]?.toUpperCase().trim() : '';
    const parentHubIata = rawParent && rawParent.length === 3 ? rawParent : null;

    const latParsed = idxLat >= 0 ? Number(row[idxLat]) : NaN;
    const lonParsed = idxLon >= 0 ? Number(row[idxLon]) : NaN;

    airports.push({
      iata,
      icao: rawIcao || `XXXX`,
      name,
      city,
      country,
      region,
      tier,
      runwayLengthM,
      maxAircraftClass: classification.maxAircraftClass,
      customs247,
      coldChain,
      cargoMctMins,
      scheduledService,
      parentHubIata,
      lat: Number.isFinite(latParsed) ? latParsed : 0,
      lon: Number.isFinite(lonParsed) ? lonParsed : 110,
      notes: `Imported via CSV (${classification.reasons[0] ?? 'Auto-classified'})`,
    });
  }

  return { airports, skippedRows, errors, classifications };
}

function csvEscape(val: string | number | boolean | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function airportsToCsv(airports: Airport[]): string {
  const header = [
    'iata_code',
    'icao_code',
    'name',
    'city',
    'country',
    'region',
    'tier',
    'runway_length_m',
    'max_aircraft_class',
    'customs_247',
    'cold_chain',
    'cargo_mct_mins',
    'scheduled_service',
    'parent_hub_iata',
    'latitude_deg',
    'longitude_deg',
  ].join(',');

  const rows = airports.map((a) =>
    [
      a.iata,
      a.icao,
      a.name,
      a.city,
      a.country,
      a.region,
      a.tier,
      a.runwayLengthM,
      a.maxAircraftClass,
      a.customs247 ? 'yes' : 'no',
      a.coldChain ? 'yes' : 'no',
      a.cargoMctMins,
      a.scheduledService ? 'yes' : 'no',
      a.parentHubIata ?? '',
      a.lat,
      a.lon,
    ]
      .map(csvEscape)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function lanesToCsv(lanes: CorridorLane[]): string {
  const header = [
    'id',
    'origin_iata',
    'destination_iata',
    'airline',
    'service_type',
    'aircraft_class',
    'weekly_frequency',
    'available_capacity_kg',
    'base_rate_usd_kg',
    'transit_time_hrs',
    'traffic_rights',
    'backhaul_discount_pct',
    'dangerous_goods_allowed',
    'cold_chain_capable',
    'transfer_buffer_mins',
  ].join(',');

  const rows = lanes.map((l) =>
    [
      l.id,
      l.originIata,
      l.destinationIata,
      l.airline,
      l.serviceType,
      l.aircraftClass,
      l.weeklyFrequency,
      l.availableCapacityKg,
      l.baseRatePerKg,
      l.transitTimeHrs,
      l.trafficRights,
      l.backhaulDiscountPct ?? 0,
      l.dangerousGoodsAllowed ? 'yes' : 'no',
      l.coldChainCapable ? 'yes' : 'no',
      l.transferBufferMins ?? 180,
    ]
      .map(csvEscape)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function validateImportedJson(raw: string): NetworkState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<NetworkState>;
    if (!Array.isArray(parsed.airports) || !Array.isArray(parsed.lanes)) {
      return null;
    }
    if (parsed.airports.length === 0) return null;
    const validAirports = parsed.airports.every(
      (a) => typeof a?.iata === 'string' && typeof a?.name === 'string'
    );
    const validLanes = parsed.lanes.every(
      (l) => typeof l?.originIata === 'string' && typeof l?.destinationIata === 'string'
    );
    if (!validAirports || !validLanes) return null;

    return {
      airports: parsed.airports as Airport[],
      lanes: parsed.lanes as CorridorLane[],
      classifierRules: parsed.classifierRules ?? DEFAULT_CLASSIFIER_RULES,
      lastUpdatedIso: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
