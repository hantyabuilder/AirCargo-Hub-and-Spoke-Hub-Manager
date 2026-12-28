import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNetworkAnalytics } from './analytics';
import { SEED_AIRPORTS, SEED_LANES } from '../data/seedData';

test('computeNetworkAnalytics counts tiers, hubs, and underserved spokes correctly', () => {
  const stats = computeNetworkAnalytics(SEED_AIRPORTS, SEED_LANES);

  assert.equal(stats.totalAirports, 42);
  assert.equal(stats.tierCounts['Tier 1: Global Mega-Hub'], 11);
  assert.equal(stats.tierCounts['Tier 2: Regional Gateway Hub'], 11);
  assert.equal(stats.tierCounts['Tier 3: Commercial Spoke'], 16);
  assert.equal(stats.tierCounts['Tier 4: Charter/Excluded'], 4);

  assert.ok(stats.totalLanes >= 50);
  assert.ok(stats.avgHubMctMins >= 140 && stats.avgHubMctMins <= 220);
  assert.ok(stats.backhaulLaneCount >= 5);

  const underservedIatas = stats.underservedSpokes.map((s) => s.airport.iata);
  assert.ok(underservedIatas.includes('PDG'), 'PDG should be flagged underserved');
  assert.ok(underservedIatas.includes('PNK'), 'PNK should be flagged underserved');
  assert.ok(underservedIatas.includes('TRK'), 'TRK should be flagged underserved');
  assert.ok(underservedIatas.includes('KTG'), 'KTG should be flagged underserved');
});
