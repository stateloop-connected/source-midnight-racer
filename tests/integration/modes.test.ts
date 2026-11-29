import { describe, expect, test } from 'vitest';
import { createSetup } from '../../src/core/ModeFactory';
import { Race } from '../../src/core/Race';
import type { Mode } from '../../src/core/RaceTypes';
import { CAREER } from '../../src/data/career';
import { TRACKS } from '../../src/data/tracks';
import { VEHICLES } from '../../src/data/vehicles';
import { idleInput } from '../../src/physics/VehiclePhysics';

const dt = 1 / 60;
const steer = (race: Race) => {
  const target = race.setup.objective === 'race' ? -0.93 : 0;
  return { ...idleInput(), throttle: true, left: race.player.x > target + 0.065, right: race.player.x < target - 0.065 };
};

describe('five modes', () => {
  test.each<Mode>(['career', 'quick', 'time', 'drift', 'endless'])('%s launches and progresses to a defined end', (mode) => {
    const race = new Race(createSetup(mode, { event: CAREER[0], rivals: 1, difficulty: 'Easy' }));
    expect(race.countdown).toBe(3);
    for (let tick = 0; tick < 6000 && !race.result; tick++) {
      race.step(steer(race), dt);
      if (mode === 'endless' && race.elapsed > 17) race.finish(true);
    }
    expect(race.result?.mode).toBe(mode);
    expect(race.result?.distance).toBeGreaterThan(200);
    if (mode === 'time') {
      expect(race.result?.bestLap).toBeGreaterThan(0);
      expect(race.result?.ghost?.samples.length).toBeGreaterThan(50);
      expect(race.checkpoints).toBe(4);
    } else if (mode === 'drift') expect(race.result?.elapsed).toBeCloseTo(70, 1);
    else if (mode === 'endless') expect(race.fleet.cars.some((car) => !car.rival && car.active)).toBe(true);
    else expect(race.result?.finished).toBe(true);
  });

  test('pause freezes race time and a new session resets state', () => {
    const setup = createSetup('drift');
    const race = new Race(setup);
    race.paused = true;
    for (let i = 0; i < 300; i++) race.step(steer(race), dt);
    expect(race.countdown).toBe(3);
    race.paused = false;
    for (let i = 0; i < 300; i++) race.step(steer(race), dt);
    expect(race.elapsed).toBeGreaterThan(0);
    expect(new Race(setup).elapsed).toBe(0);
  });

  test('catalog includes the full roster and replayable events', () => {
    expect(new Set(VEHICLES.map((vehicle) => vehicle.id)).size).toBe(8);
    expect(new Set(TRACKS.map((track) => track.seed)).size).toBe(6);
    expect(CAREER.map((event) => event.id)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(new Set(CAREER.map((event) => event.track)).size).toBe(6);
  });
});
