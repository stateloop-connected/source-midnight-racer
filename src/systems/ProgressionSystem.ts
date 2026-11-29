import { CAREER, CLASS_ORDER } from "../data/career";
import { ACHIEVEMENTS } from "../data/achievements";
import {
  type CarClass,
  type Vehicle,
  vehicleById,
  VEHICLES,
} from "../data/vehicles";
import {
  applyUpgrades,
  MAX_UPGRADE,
  nextCost,
  type Part,
} from "../data/upgrades";
import type { Medal, RaceResult } from "../core/RaceTypes";
import { dailyChallenge, localDay } from "./ChallengeSystem";
import { stockEntry, type Profile } from "./Profile";

const ORDER: Medal[] = ["none", "bronze", "silver", "gold"];
export const playerLevel = (xp: number) =>
  1 + Math.floor((Math.sqrt(1 + (8 * xp) / 110) - 1) / 2);
export const nextLevelXp = (level: number) => ((level * (level + 1)) / 2) * 110;
export const classMeets = (owned: Vehicle, required: CarClass) =>
  CLASS_ORDER.indexOf(owned.tier) >= CLASS_ORDER.indexOf(required);
export const eventOpen = (profile: Profile, id: number) =>
  Number.isInteger(id) &&
  id >= 0 &&
  id < CAREER.length &&
  (id === 0 || ORDER.indexOf(profile.medals[id - 1] ?? "none") > 0);
export const effectiveVehicle = (profile: Profile, id: string) =>
  applyUpgrades(
    vehicleById(id),
    (profile.garage[id] ?? stockEntry(vehicleById(id))).upgrades,
  );
export const ownedVehicles = (profile: Profile) =>
  VEHICLES.filter((car) => Object.hasOwn(profile.garage, car.id));

export function eligibleVehicle(
  profile: Profile,
  required: CarClass,
): Vehicle | undefined {
  const selected = vehicleById(profile.selected);
  return classMeets(selected, required)
    ? selected
    : ownedVehicles(profile).find((car) => classMeets(car, required));
}

export function purchase(profile: Profile, id: string): boolean {
  const car = VEHICLES.find((vehicle) => vehicle.id === id);
  if (
    !car ||
    profile.garage[id] ||
    profile.credits < car.price ||
    playerLevel(profile.xp) < car.level
  )
    return false;
  profile.credits -= car.price;
  profile.garage[id] = stockEntry(car);
  profile.selected = id;
  return true;
}

export function installUpgrade(
  profile: Profile,
  id: string,
  part: Part,
): boolean {
  const car = profile.garage[id];
  if (!car) return false;
  const level = car.upgrades[part];
  const cost = nextCost(part, level);
  if (level >= MAX_UPGRADE || profile.credits < cost) return false;
  profile.credits -= cost;
  car.upgrades[part]++;
  return true;
}

export function claimAchievements(profile: Profile): string[] {
  const earned = ACHIEVEMENTS.filter(
    (item) =>
      !profile.achievements.includes(item.id) &&
      item.progress(profile) >= item.goal,
  );
  profile.achievements.push(...earned.map((item) => item.id));
  return earned.map((item) => item.name);
}

export function baseCredits(
  distance: number,
  drift: number,
  nearMisses: number,
  overtakes: number,
  medal = 0,
): number {
  if (distance < 180) return 0;
  return Math.round(
    30 +
      Math.min(140, distance / 50) +
      Math.min(145, drift / 14 + nearMisses * 10 + overtakes * 3) +
      medal * 24,
  );
}

export interface Payout {
  credits: number;
  xp: number;
  record: boolean;
  achievements: string[];
  daily: boolean;
}

export function award(
  profile: Profile,
  result: RaceResult,
  day = localDay(),
): Payout {
  const level = ORDER.indexOf(result.medal);
  const qualified = result.distance >= 180;
  const stats = profile.stats;
  const personal = profile.records;
  let credits = 0;
  let xp = 0;
  let record = false;
  let daily = false;
  if (qualified) {
    credits = baseCredits(
      result.distance,
      result.drift,
      result.nearMisses,
      result.overtakes,
      level,
    );
    xp = Math.round(
      40 +
        Math.min(120, result.distance / 50) +
        level * 25 +
        (result.finished ? 25 : 0),
    );
    stats.sessions++;
    stats.distance += result.distance;
    stats.topSpeed = Math.max(stats.topSpeed, result.topSpeed);
    stats.nearMisses += result.nearMisses;
    stats.overtakes += result.overtakes;
    stats.drift += result.drift;
    stats.boosts += result.boosts;
    stats.checkpoints += result.checkpoints;
    if (result.medal === "gold") stats.golds++;
    if (result.finished) {
      stats.finishes++;
      if (result.objective === "race" && result.position === 1) stats.wins++;
      if (result.objective !== "distance" && result.collisions === 0)
        stats.clean++;
      if (result.weather === "storm" && result.objective !== "distance")
        stats.storm++;
      if (result.mode === "time") stats.timeFinishes++;
      if (result.mode === "drift") stats.driftRuns++;
    }
    if (result.topSpeed > personal.speed) {
      personal.speed = result.topSpeed;
      record = true;
    }
    if (result.mode === "endless") {
      if (
        result.distance > personal.distance ||
        result.score > personal.endless
      )
        record = true;
      personal.distance = Math.max(personal.distance, result.distance);
      personal.endless = Math.max(personal.endless, result.score);
    }
    if (result.mode === "drift" && result.drift > personal.drift) {
      personal.drift = result.drift;
      record = true;
    }
    if (
      result.mode === "time" &&
      result.ghost &&
      (personal.laps[result.trackId]?.time ?? Infinity) > result.ghost.time
    ) {
      personal.laps[result.trackId] = result.ghost;
      record = true;
    }
    if (result.eventId !== undefined && eventOpen(profile, result.eventId)) {
      const event = CAREER[result.eventId]!;
      const previous = ORDER.indexOf(profile.medals[event.id] ?? "none");
      if (level > previous) {
        profile.medals[event.id] = result.medal;
        credits += Math.round(
          event.purse *
            ([0, 0.75, 0.89, 1][level]! - [0, 0.75, 0.89, 1][previous]!),
        );
        xp += 62 * (previous ? 1 : 2);
      }
    }
    if (
      result.dailyDate === day &&
      !profile.daily.includes(day) &&
      dailyChallenge(day).complete(result)
    ) {
      daily = true;
      profile.daily = [...profile.daily.slice(-365), day];
      stats.daily++;
      credits += dailyChallenge(day).reward;
      xp += 85;
    }
  }
  profile.credits += credits;
  profile.xp += xp;
  stats.earned += credits;
  return {
    credits,
    xp,
    record,
    daily,
    achievements: claimAchievements(profile),
  };
}
