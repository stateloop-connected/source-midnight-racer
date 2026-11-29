import { expect, test } from 'vitest';
import { Race } from '../../src/core/Race';
import { TRACKS } from '../../src/data/tracks';
import { factoryTrim, STARTER } from '../../src/data/vehicles';
import { createDriver, drive, idleInput, impact } from '../../src/physics/VehiclePhysics';
import { generateTrack } from '../../src/tracks/TrackGenerator';

test('accelerates to its limit, steers, brakes and consumes nitro', () => {
  const player = createDriver(STARTER);
  const gas = { ...idleInput(), throttle: true };
  for (let i = 0; i < 720; i++) drive(player, STARTER, gas, 0, 1, 1 / 60);
  expect(player.speed).toBeCloseTo(STARTER.topSpeed, 2);
  const boost = player.boost;
  for (let i = 0; i < 20; i++) drive(player, STARTER, { ...gas, nitro: true, left: true }, 0, 1, 1 / 60);
  expect(player.speed).toBeGreaterThan(STARTER.topSpeed);
  expect(player.boost).toBeLessThan(boost);
  expect(player.x).toBeLessThan(-0.1);
  for (let i = 0; i < 120; i++) drive(player, STARTER, { ...idleInput(), brake: true }, 0, 1, 1 / 60);
  expect(player.speed).toBe(0);
});

test('drift scoring requires clean high-speed recovery and collisions limit repeat damage', () => {
  const player = createDriver(STARTER);
  for (let i = 0; i < 200; i++) drive(player, STARTER, { ...idleInput(), drift: true, left: true }, 0, 1, 1 / 60);
  expect(player.driftBank).toBe(0);
  player.speed = 46;
  for (let i = 0; i < 34; i++) drive(player, STARTER, { ...idleInput(), drift: true, right: true, throttle: true }, 0, 1, 1 / 60);
  expect(drive(player, STARTER, idleInput(), 0, 1, 1 / 60)).toBeGreaterThan(0);
  expect(impact(player, STARTER, 20, -1)).toBe(true);
  expect(player.health).toBe(80);
  expect(impact(player, STARTER, 20, -1)).toBe(false);
});

test('tracks are deterministic and rivals progress from their starting grid', () => {
  const track = TRACKS[0]!;
  expect(generateTrack(track)).toEqual(generateTrack(track));
  expect(generateTrack(track, 5)).not.toEqual(generateTrack(track, 6));
  const race = new Race({ mode: 'quick', objective: 'race', title: 'Test', track, vehicle: STARTER, trim: factoryTrim(STARTER), weather: 'clear', difficulty: 'Normal', laps: 1, rivals: 4, targets: [4, 2, 1], limit: 0 });
  expect(race.fleet.position(0)).toBe(5);
  for (let i = 0; i < 600; i++) race.step({ ...idleInput(), throttle: true }, 1 / 60);
  expect(race.player.position).toBeGreaterThan(100);
  expect(race.fleet.cars[0]?.z).toBeGreaterThan(100);
});
