import { MAX_UPGRADE, PARTS } from "./upgrades";
import type { Profile } from "../systems/Profile";

export interface Achievement {
  id: string;
  name: string;
  detail: string;
  goal: number;
  progress: (profile: Profile) => number;
}
const careerCount = (p: Profile) =>
  Object.values(p.medals).filter((value) => value !== "none").length;
const goldCount = (p: Profile) =>
  Object.values(p.medals).filter((value) => value === "gold").length;
export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "first-drive",
    name: "First Drive",
    detail: "Log a qualifying session.",
    goal: 1,
    progress: (p) => p.stats.sessions,
  },
  {
    id: "first-victory",
    name: "First Victory",
    detail: "Win a race.",
    goal: 1,
    progress: (p) => p.stats.wins,
  },
  {
    id: "hat-trick",
    name: "Hat Trick",
    detail: "Win three races.",
    goal: 3,
    progress: (p) => p.stats.wins,
  },
  {
    id: "night-shift",
    name: "Night Shift",
    detail: "Complete ten sessions.",
    goal: 10,
    progress: (p) => p.stats.finishes,
  },
  {
    id: "midnight-champion",
    name: "Midnight Champion",
    detail: "Earn a medal in the championship finale.",
    goal: 1,
    progress: (p) => Number(!!p.medals[19] && p.medals[19] !== "none"),
  },
  {
    id: "career-legend",
    name: "Career Legend",
    detail: "Earn medals in all 20 career events.",
    goal: 20,
    progress: careerCount,
  },
  {
    id: "new-blood",
    name: "New Blood",
    detail: "Medal in five career events.",
    goal: 5,
    progress: careerCount,
  },
  {
    id: "curfew-circuit",
    name: "Curfew Circuit",
    detail: "Medal in ten career events.",
    goal: 10,
    progress: careerCount,
  },
  {
    id: "gold-standard",
    name: "Gold Standard",
    detail: "Earn five career gold medals.",
    goal: 5,
    progress: goldCount,
  },
  {
    id: "drift-init",
    name: "Sideways",
    detail: "Bank 500 lifetime drift points.",
    goal: 500,
    progress: (p) => p.stats.drift,
  },
  {
    id: "drift-master",
    name: "Drift Master",
    detail: "Bank 10,000 lifetime drift points.",
    goal: 10000,
    progress: (p) => p.stats.drift,
  },
  {
    id: "drift-night",
    name: "Full Send",
    detail: "Score 2,000 drift points in one challenge.",
    goal: 2000,
    progress: (p) => p.records.drift,
  },
  {
    id: "traffic-ghost",
    name: "Traffic Ghost",
    detail: "Record 20 near misses.",
    goal: 20,
    progress: (p) => p.stats.nearMisses,
  },
  {
    id: "thread-needle",
    name: "Thread the Needle",
    detail: "Record your first near miss.",
    goal: 1,
    progress: (p) => p.stats.nearMisses,
  },
  {
    id: "passing-lane",
    name: "Passing Lane",
    detail: "Overtake 30 drivers.",
    goal: 30,
    progress: (p) => p.stats.overtakes,
  },
  {
    id: "nitro-addict",
    name: "Nitro Addict",
    detail: "Activate nitro 20 times.",
    goal: 20,
    progress: (p) => p.stats.boosts,
  },
  {
    id: "speed-demon",
    name: "Speed Demon",
    detail: "Reach 280 km/h.",
    goal: 280,
    progress: (p) => p.stats.topSpeed * 3.6,
  },
  {
    id: "clean-racer",
    name: "Clean Racer",
    detail: "Finish three races without any impacts.",
    goal: 3,
    progress: (p) => p.stats.clean,
  },
  {
    id: "road-warrior",
    name: "Road Warrior",
    detail: "Drive 50 km across all modes.",
    goal: 50,
    progress: (p) => p.stats.distance / 1000,
  },
  {
    id: "long-haul",
    name: "Long Haul",
    detail: "Drive 10 km in a single Endless run.",
    goal: 10,
    progress: (p) => p.records.distance / 1000,
  },
  {
    id: "garage-collector",
    name: "Garage Collector",
    detail: "Own four different vehicles.",
    goal: 4,
    progress: (p) => Object.keys(p.garage).length,
  },
  {
    id: "full-garage",
    name: "Private Collection",
    detail: "Own all eight vehicles.",
    goal: 8,
    progress: (p) => Object.keys(p.garage).length,
  },
  {
    id: "tuner",
    name: "Night Mechanic",
    detail: "Install an upgrade.",
    goal: 1,
    progress: (p) =>
      Object.values(p.garage).reduce(
        (total, car) =>
          total + PARTS.filter((part) => car.upgrades[part] > 0).length,
        0,
      ),
  },
  {
    id: "maxed-out",
    name: "Blueprint Build",
    detail: "Max out a component on any car.",
    goal: MAX_UPGRADE,
    progress: (p) =>
      Math.max(
        ...Object.values(p.garage).flatMap((car) =>
          Object.values(car.upgrades),
        ),
      ),
  },
  {
    id: "storm-rider",
    name: "Storm Rider",
    detail: "Finish a race in a storm.",
    goal: 1,
    progress: (p) => p.stats.storm,
  },
  {
    id: "split-times",
    name: "Split Decision",
    detail: "Finish a Time Attack.",
    goal: 1,
    progress: (p) => p.stats.timeFinishes,
  },
  {
    id: "checkered",
    name: "Sector Hunter",
    detail: "Cross 40 checkpoints.",
    goal: 40,
    progress: (p) => p.stats.checkpoints,
  },
  {
    id: "daily",
    name: "Regular Shift",
    detail: "Complete three daily challenges.",
    goal: 3,
    progress: (p) => p.stats.daily,
  },
  {
    id: "payday",
    name: "Night Payroll",
    detail: "Earn 5,000 credits.",
    goal: 5000,
    progress: (p) => p.stats.earned,
  },
];
