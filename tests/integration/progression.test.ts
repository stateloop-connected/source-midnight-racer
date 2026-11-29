import { expect, test } from "vitest";
import type { RaceResult } from "../../src/core/RaceTypes";
import { ACHIEVEMENTS } from "../../src/data/achievements";
import { nextCost } from "../../src/data/upgrades";
import { dailyChallenge, localDay } from "../../src/systems/ChallengeSystem";
import { freshProfile } from "../../src/systems/Profile";
import {
  award,
  claimAchievements,
  effectiveVehicle,
  eventOpen,
  installUpgrade,
  playerLevel,
  purchase,
} from "../../src/systems/ProgressionSystem";
import {
  decodeSave,
  SAVE_KEY,
  SaveManager,
} from "../../src/systems/SaveManager";

const sample: RaceResult = {
  mode: "career",
  objective: "race",
  trackId: "downtown",
  carId: "sprint",
  weather: "storm",
  eventId: 0,
  finished: true,
  position: 1,
  entrants: 4,
  elapsed: 45,
  bestLap: 45,
  distance: 2736,
  topSpeed: 79,
  drift: 290,
  overtakes: 3,
  nearMisses: 1,
  collisions: 0,
  boosts: 3,
  checkpoints: 4,
  score: 5200,
  medal: "gold",
};
function memory() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, val: string) => {
      values.set(key, val);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}

test("race payout grants credits, XP, achievements and sequential career access", () => {
  const p = freshProfile();
  expect(eventOpen(p, 1)).toBe(false);
  const reward = award(p, sample);
  expect(reward.credits).toBeGreaterThan(200);
  expect(playerLevel(p.xp)).toBeGreaterThan(1);
  expect(p.medals[0]).toBe("gold");
  expect(eventOpen(p, 1)).toBe(true);
  expect(eventOpen(p, 2)).toBe(false);
  expect(reward.achievements).toContain("First Victory");
  expect(reward.achievements).toContain("Storm Rider");
  expect(award(p, sample).credits).toBeLessThan(reward.credits);
  expect(claimAchievements(p)).toEqual([]);
  expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(25);
  expect(new Set(ACHIEVEMENTS.map((item) => item.id)).size).toBe(
    ACHIEVEMENTS.length,
  );
});

test("garage transactions are atomic, level-gated and affect driving", () => {
  const p = freshProfile();
  expect(purchase(p, "phantom")).toBe(false);
  p.credits = 900;
  expect(purchase(p, "velocity")).toBe(false);
  expect(purchase(p, "phantom")).toBe(true);
  expect(p.credits).toBe(400);
  expect(p.selected).toBe("phantom");
  expect(purchase(p, "phantom")).toBe(false);
  const before = effectiveVehicle(p, "phantom").topSpeed;
  expect(installUpgrade(p, "phantom", "engine")).toBe(true);
  expect(p.credits).toBe(400 - nextCost("engine", 0));
  expect(installUpgrade(p, "phantom", "engine")).toBe(false);
  expect(effectiveVehicle(p, "phantom").topSpeed).toBeGreaterThan(before);
});

test("round-trips saves and recovers a backup without mutating on invalid imports", () => {
  const storage = memory();
  const first = new SaveManager(storage);
  award(first.profile, sample);
  first.profile.garage.sprint!.trim.paint = "#ffffff";
  expect(first.save()).toBe(true);
  expect(new SaveManager(storage).profile).toEqual(first.profile);
  expect(decodeSave(first.export())).toEqual(first.profile);
  const raw = first.export();
  first.profile.settings.quality = "High";
  expect(first.save()).toBe(true);
  storage.setItem(SAVE_KEY, "{broken");
  expect(new SaveManager(storage).profile.settings.quality).toBe("Auto");
  expect(() => first.import('{"version":2,"credits":10}')).toThrow();
  expect(first.profile.settings.quality).toBe("High");
  expect(first.import(raw)).toBe(true);
  expect(first.profile.credits).toBeGreaterThan(0);
  first.reset();
  expect(new SaveManager(storage).profile).toEqual(freshProfile());
});

test("validates version and ranges, migrates v1, and tolerates unavailable storage", () => {
  expect(
    decodeSave('{"version":1,"credits":9,"xp":11,"settings":{"quality":"Low"}}')
      .settings.quality,
  ).toBe("Low");
  expect(() => decodeSave('{"version":99}')).toThrow(/version/i);
  const invalid = freshProfile();
  invalid.credits = -9;
  expect(() => decodeSave(JSON.stringify(invalid))).toThrow(/credits/i);
  const storage = memory();
  storage.setItem(SAVE_KEY, "not a save");
  expect(new SaveManager(storage).notice).toMatch(/unreadable/i);
  const blocked = new SaveManager({
    ...storage,
    setItem: () => {
      throw new Error("full");
    },
  });
  expect(blocked.save()).toBe(false);
  expect(blocked.notice).toMatch(/export/i);
});

test("daily objectives are deterministic per local calendar date and pay once", () => {
  const day = localDay(new Date(2026, 10, 12, 0, 30));
  expect(day).toBe("2026-11-12");
  const daily = dailyChallenge(day);
  expect(dailyChallenge(day).detail).toBe(daily.detail);
  const candidates = new Set(
    Array.from(
      { length: 31 },
      (_, i) =>
        dailyChallenge(`2026-12-${String(i + 1).padStart(2, "0")}`).title,
    ),
  );
  expect(candidates.size).toBeGreaterThan(1);
  const p = freshProfile();
  const result: RaceResult = {
    ...sample,
    mode: daily.mode,
    eventId: undefined,
    dailyDate: day,
    nearMisses: 7,
    drift: 1900,
  };
  expect(award(p, result, day).daily).toBe(true);
  expect(award(p, result, day).daily).toBe(false);
  expect(p.stats.daily).toBe(1);
});
