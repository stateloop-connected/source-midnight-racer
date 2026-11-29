import { expect, test } from "vitest";
import { Race } from "../../src/core/Race";
import { STEP } from "../../src/core/GameLoop";
import { TRACKS } from "../../src/data/tracks";
import { factoryTrim, STARTER } from "../../src/data/vehicles";
import {
  createDriver,
  drive,
  idleInput,
  impact,
} from "../../src/physics/VehiclePhysics";
import { generateTrack } from "../../src/tracks/TrackGenerator";

test("accelerates to its limit, steers, brakes and consumes nitro", () => {
  const player = createDriver(STARTER);
  const gas = { ...idleInput(), throttle: true };
  for (let i = 0; i < 720; i++) drive(player, STARTER, gas, 0, 1, 1 / 60);
  expect(player.speed).toBeCloseTo(STARTER.topSpeed, 2);
  const boost = player.boost;
  for (let i = 0; i < 20; i++)
    drive(player, STARTER, { ...gas, nitro: true, left: true }, 0, 1, 1 / 60);
  expect(player.speed).toBeGreaterThan(STARTER.topSpeed);
  expect(player.boost).toBeLessThan(boost);
  expect(player.x).toBeLessThan(-0.1);
  for (let i = 0; i < 120; i++)
    drive(player, STARTER, { ...idleInput(), brake: true }, 0, 1, 1 / 60);
  expect(player.speed).toBe(0);
});

test("drift scoring requires clean high-speed recovery and collisions limit repeat damage", () => {
  const player = createDriver(STARTER);
  for (let i = 0; i < 200; i++)
    drive(
      player,
      STARTER,
      { ...idleInput(), drift: true, left: true },
      0,
      1,
      1 / 60,
    );
  expect(player.driftBank).toBe(0);
  player.speed = 46;
  for (let i = 0; i < 34; i++)
    drive(
      player,
      STARTER,
      { ...idleInput(), drift: true, right: true, throttle: true },
      0,
      1,
      1 / 60,
    );
  expect(drive(player, STARTER, idleInput(), 0, 1, 1 / 60)).toBeGreaterThan(0);
  expect(impact(player, STARTER, 20, -1)).toBe(true);
  expect(player.health).toBe(80);
  expect(impact(player, STARTER, 20, -1)).toBe(false);
});

test("tracks are deterministic and rivals progress from their starting grid", () => {
  const track = TRACKS[0]!;
  expect(generateTrack(track)).toEqual(generateTrack(track));
  expect(generateTrack(track, 5)).not.toEqual(generateTrack(track, 6));
  const race = new Race({
    mode: "quick",
    objective: "race",
    title: "Test",
    track,
    vehicle: STARTER,
    trim: factoryTrim(STARTER),
    weather: "clear",
    difficulty: "Normal",
    laps: 1,
    rivals: 4,
    targets: [4, 2, 1],
    limit: 0,
    changingWeather: false,
  });
  expect(race.fleet.position(0)).toBe(5);
  for (let i = 0; i < 600; i++)
    race.step({ ...idleInput(), throttle: true }, 1 / 60);
  expect(race.player.position).toBeGreaterThan(100);
  expect(race.fleet.cars[0]?.z).toBeGreaterThan(100);
});

test("fixed weather keeps its grip, while a dynamic transition interpolates traction and visibility", () => {
  const setup = {
    mode: "endless" as const,
    objective: "distance" as const,
    title: "Weather",
    track: TRACKS[0]!,
    vehicle: STARTER,
    trim: factoryTrim(STARTER),
    weather: "storm" as const,
    difficulty: "Normal" as const,
    laps: 1,
    rivals: 0,
    targets: [1, 2, 3] as [number, number, number],
    limit: 0,
  };
  const fixed = new Race({ ...setup, changingWeather: false });
  fixed.weather.step(60);
  expect(fixed.weather.grip).toBe(0.72);
  const dynamic = new Race({ ...setup, changingWeather: true });
  dynamic.weather.step(60);
  expect(dynamic.weather.grip).toBeGreaterThan(0.72);
  expect(dynamic.weather.grip).toBeLessThan(0.79);
  dynamic.weather.step(66);
  expect(dynamic.weather.active).toBe("rain");
  expect(dynamic.weather.grip).toBe(0.79);
});

test("close passes replenish nitro once, while direct contact records damage", () => {
  const track = TRACKS[0]!;
  const setup = {
    mode: "quick" as const,
    objective: "race" as const,
    title: "Contact",
    track,
    vehicle: STARTER,
    trim: factoryTrim(STARTER),
    weather: "clear" as const,
    difficulty: "Normal" as const,
    laps: 1,
    rivals: 0,
    targets: [2, 2, 1] as [number, number, number],
    limit: 0,
    changingWeather: false,
  };
  const alongside = (x: number) => {
    const session = new Race(setup);
    session.countdown = 0;
    session.player.speed = 46;
    session.player.position = 103;
    Object.assign(session.fleet.cars[0]!, {
      active: true,
      z: 108,
      x,
      speed: 21,
      target: 21,
      lane: 1,
      cd: 3,
    });
    return session;
  };
  const input = { ...idleInput(), throttle: true };
  const near = alongside(0.38);
  for (let i = 0; i < 50; i++) near.step(input, STEP);
  expect(near.overtakes).toBe(1);
  expect(near.nearMisses).toBe(1);
  expect(near.player.boost).toBeGreaterThan(70);
  expect(near.player.health).toBe(100);
  const hit = alongside(0);
  for (let i = 0; i < 8; i++) hit.step(input, STEP);
  expect(hit.collisions).toBe(1);
  expect(hit.player.health).toBeLessThan(100);
});
