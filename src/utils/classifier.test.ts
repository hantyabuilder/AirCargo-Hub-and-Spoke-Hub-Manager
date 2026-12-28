import test from 'node:test';
import assert from 'node:assert/strict';
import {
  airportsToCsv,
  classifyAirport,
  parseAirportCsv,
  validateImportedJson,
} from './classifier';
import { DEFAULT_CLASSIFIER_RULES } from '../types/cargo';
import { SEED_AIRPORTS, SEED_LANES } from '../data/seedData';

test('classifyAirport assigns Tier 1 through Tier 4 correctly', () => {
  const t1 = classifyAirport(
    { runwayLengthM: 4000, scheduledService: true, customs247: true, coldChain: true },
    DEFAULT_CLASSIFIER_RULES
  );
  assert.equal(t1.tier, 'Tier 1: Global Mega-Hub');
  assert.equal(t1.maxAircraftClass, 'Wide-Body B747F/B777F');

  const t2 = classifyAirport(
    { runwayLengthM: 3000, scheduledService: true, customs247: true, coldChain: false },
    DEFAULT_CLASSIFIER_RULES
  );
  assert.equal(t2.tier, 'Tier 2: Regional Gateway Hub');

  const t3 = classifyAirport(
    { runwayLengthM: 2500, scheduledService: true, customs247: false, coldChain: true },
    DEFAULT_CLASSIFIER_RULES
  );
  assert.equal(t3.tier, 'Tier 3: Commercial Spoke');
  assert.equal(t3.maxAircraftClass, 'Narrow-Body B737F');

  const t4 = classifyAirport(
    { runwayLengthM: 1400, scheduledService: false, customs247: false, coldChain: false },
    DEFAULT_CLASSIFIER_RULES
  );
  assert.equal(t4.tier, 'Tier 4: Charter/Excluded');
  assert.equal(t4.maxAircraftClass, 'Turboprop/Belly');
});

test('parseAirportCsv parses OurAirports quoted rows and ft-to-m conversion', () => {
  const csv = `iata_code,ident,name,municipality,iso_country,continent,length_ft,scheduled_service,latitude_deg,longitude_deg
TPE,RCTP,"Taiwan Taoyuan, Intl",Taipei,TW,AS,12467,yes,25.0777,121.2328
KTG,WIOK,"Rahadi Oesman Airport",Ketapang,ID,AS,4593,no,-1.8166,109.9636
INVALID,,Broken Row,Nowhere,ID,AS,5000,no,0,0`;

  const result = parseAirportCsv(csv, DEFAULT_CLASSIFIER_RULES, true);
  assert.equal(result.airports.length, 2);
  assert.equal(result.skippedRows, 1);

  const tpe = result.airports[0];
  assert.equal(tpe.iata, 'TPE');
  assert.equal(tpe.name, 'Taiwan Taoyuan, Intl');
  assert.equal(tpe.runwayLengthM, 3800);
  assert.equal(tpe.tier, 'Tier 1: Global Mega-Hub');

  const ktg = result.airports[1];
  assert.equal(ktg.iata, 'KTG');
  assert.equal(ktg.runwayLengthM, 1400);
  assert.equal(ktg.tier, 'Tier 4: Charter/Excluded');
});

test('airportsToCsv round-trips airports cleanly', () => {
  const csv = airportsToCsv(SEED_AIRPORTS.slice(0, 5));
  const parsed = parseAirportCsv(csv, DEFAULT_CLASSIFIER_RULES, false);
  assert.equal(parsed.airports.length, 5);
  assert.equal(parsed.airports[0].iata, 'SIN');
  assert.equal(parsed.airports[0].tier, 'Tier 1: Global Mega-Hub');
});

test('validateImportedJson accepts valid state and rejects malformed payloads', () => {
  const valid = validateImportedJson(
    JSON.stringify({ airports: SEED_AIRPORTS.slice(0, 2), lanes: SEED_LANES.slice(0, 2) })
  );
  assert.ok(valid);
  assert.equal(valid.airports.length, 2);
  assert.equal(validateImportedJson('not-json'), null);
  assert.equal(validateImportedJson(JSON.stringify({ airports: [], lanes: [] })), null);
});
