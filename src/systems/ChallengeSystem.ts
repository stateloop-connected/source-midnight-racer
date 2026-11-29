import { hash, seeded } from "../core/math";
import type { Mode, RaceResult } from "../core/RaceTypes";
import { vehicleById } from "../data/vehicles";

export interface Challenge {
  day: string;
  title: string;
  detail: string;
  mode: Exclude<Mode, "career">;
  reward: number;
  complete: (result: RaceResult) => boolean;
}

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function dailyChallenge(day = localDay()): Challenge {
  const random = seeded(hash("midnight:" + day));
  const reward = 250;
  switch (Math.floor(random() * 4)) {
    case 0:
      return {
        day,
        reward,
        title: "Clean Exit",
        detail: "Finish a Quick Race with zero impacts.",
        mode: "quick",
        complete: (r) => r.mode === "quick" && r.finished && r.collisions === 0,
      };
    case 1: {
      const goal = 650 + Math.floor(random() * 5) * 100;
      return {
        day,
        reward,
        title: "Sideways Shift",
        detail: `Earn ${goal.toLocaleString()} drift points in a Drift Challenge.`,
        mode: "drift",
        complete: (r) => r.mode === "drift" && r.finished && r.drift >= goal,
      };
    }
    case 2: {
      const goal = 2 + Math.floor(random() * 4);
      return {
        day,
        reward,
        title: "Close Calls",
        detail: `Score ${goal} near misses in one Endless Highway run.`,
        mode: "endless",
        complete: (r) => r.mode === "endless" && r.nearMisses >= goal,
      };
    }
    default:
      return {
        day,
        reward,
        title: "Stock Runner",
        detail: "Finish Time Attack in a Class D vehicle.",
        mode: "time",
        complete: (r) =>
          r.mode === "time" && r.finished && vehicleById(r.carId).tier === "D",
      };
  }
}
