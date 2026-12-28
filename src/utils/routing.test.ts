import test from 'node:test';
import assert from 'node:assert/strict';
import { findMultiLegRoutes } from './routing';
import { SEED_AIRPORTS, SEED_LANES } from '../data/seedData';

test('findMultiLegRoutes discovers 2-leg and 3-leg routes from SRG to NRT', () => {
  const routes = findMultiLegRoutes(SEED_AIRPORTS, SEED_LANES, {
    originIata: 'SRG',
    destinationIata: 'NRT',
    weightKg: 10000,
    specialHandling: 'General',
  });

  assert.ok(routes.length >= 2, 'Expected multiple routes from SRG to NRT');
  assert.ok(routes.some((r) => r.legCount === 2), 'Expected a 2-leg route SRG->CGK->NRT');
  assert.ok(routes.some((r) => r.legCount === 3), 'Expected a 3-leg route via regional+mega hub');
  for (const route of routes) {
    assert.equal(route.stops[0], 'SRG');
    assert.equal(route.stops[route.stops.length - 1], 'NRT');
    assert.equal(new Set(route.stops).size, route.stops.length, 'No cycles allowed');
  }
});

test('findMultiLegRoutes flags aircraft capacity & MCT violations accurately', () => {
  const routes = findMultiLegRoutes(SEED_AIRPORTS, SEED_LANES, {
    originIata: 'SRG',
    destinationIata: 'NRT',
    weightKg: 20000,
    specialHandling: 'General',
    overrideTransferMins: 90,
  });

  assert.ok(routes.length > 0);
  // Every route with 90m override should fail hub MCT (CGK=210, SIN=150, SUB=180)
  for (const r of routes) {
    assert.equal(r.status, 'Blocked');
    assert.ok(
      r.bottlenecks.some((b) => b.code === 'MCT_VIOLATION'),
      'Expected MCT_VIOLATION flag'
    );
    assert.ok(
      r.bottlenecks.some(
        (b) => b.code === 'CAPACITY_EXCEEDED' || b.code === 'AIRCRAFT_WEIGHT'
      ),
      'Expected capacity or aircraft bottleneck flag for 20t load out of SRG'
    );
  }
});

test('findMultiLegRoutes highlights backhaul discounts on BPN to FRA', () => {
  const routes = findMultiLegRoutes(SEED_AIRPORTS, SEED_LANES, {
    originIata: 'BPN',
    destinationIata: 'FRA',
    weightKg: 4500,
    specialHandling: 'Cold Chain',
  });

  assert.ok(routes.length > 0);
  const backhaulRoute = routes.find((r) => r.hasBackhaulDiscount);
  assert.ok(backhaulRoute, 'Expected at least one backhaul-discounted route BPN->FRA');
  assert.ok(backhaulRoute.backhaulSavingsPerKg > 0);
});

test('findMultiLegRoutes blocks Dangerous Goods on non-DG belly legs', () => {
  const routes = findMultiLegRoutes(SEED_AIRPORTS, SEED_LANES, {
    originIata: 'SRG',
    destinationIata: 'CGK',
    weightKg: 1000,
    specialHandling: 'Dangerous Goods',
  });

  const belly = routes.find((r) => r.legs[0].serviceType === 'Belly Cargo');
  const freighter = routes.find((r) => r.legs[0].serviceType === 'Scheduled Freighter');
  assert.ok(belly && belly.status === 'Blocked');
  assert.ok(belly.bottlenecks.some((b) => b.code === 'DG_RESTRICTED'));
  assert.ok(freighter && freighter.status === 'Valid');
});
