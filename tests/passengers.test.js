import test from 'node:test';
import assert from 'node:assert/strict';
import { passengerDemand, boardPassengers, completePassengerTrip } from '../src/game/passengers.js';

test('passenger demand is deterministic for a mapped stop id', () => {
  assert.equal(passengerDemand('node/123'), passengerDemand('node/123'));
  assert.ok(passengerDemand('node/123') >= 3 && passengerDemand('node/123') <= 8);
});

test('boards simulated passengers once at a real mapped stop and charges tickets', () => {
  const initial = { passengers: 0, wallet: 0, servedStopIds: [], completedTrips: 0 };
  const stop = { id: 'node/123', name: 'Rajwada Bus Stop' };
  const next = boardPassengers(initial, stop);
  assert.equal(next.passengers, passengerDemand(stop.id));
  assert.equal(next.wallet, next.passengers * 12);
  assert.equal(boardPassengers(next, stop), next);
});

test('respects bus capacity and pays arrival bonus on trip completion', () => {
  const full = { passengers: 48, wallet: 100, servedStopIds: [], completedTrips: 0 };
  const boarded = boardPassengers(full, { id: 'node/456', name: 'Dewas Road Stop' });
  assert.equal(boarded.passengers, 50);
  const completed = completePassengerTrip(boarded);
  assert.equal(completed.passengers, 0);
  assert.equal(completed.wallet, boarded.wallet + 50 * 18);
  assert.equal(completed.completedTrips, 1);
  assert.deepEqual(completed.servedStopIds, []);
});
