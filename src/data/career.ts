import type { Difficulty, Objective } from "../core/RaceTypes";
import type { Weather } from "./tracks";
import type { CarClass } from "./vehicles";

export interface CareerEvent {
  id: number;
  name: string;
  track: string;
  objective: Exclude<Objective, "distance">;
  tier: CarClass;
  difficulty: Difficulty;
  weather?: Weather;
  laps: number;
  rivals: number;
  purse: number;
}
export const CHAPTERS = [
  "After Hours",
  "The Outer Loop",
  "Redline Syndicate",
  "Midnight Crown",
];
export const CLASS_ORDER: CarClass[] = ["D", "C", "B", "A", "S"];
type EventRow = [
  string,
  string,
  CareerEvent["objective"],
  CarClass,
  Difficulty,
  number,
  number,
  Weather?,
];
const entries: EventRow[] = [
  ["First Contact", "downtown", "race", "D", "Easy", 1, 3],
  ["Last Light", "sunset", "time", "D", "Easy", 1, 0],
  ["Crossfade", "sunset", "drift", "D", "Easy", 1, 0],
  ["Tunnel Vision", "express", "race", "D", "Easy", 1, 4],
  ["Rush Hour", "downtown", "race", "D", "Normal", 1, 5, "rain"],
  ["Tidal Marker", "coast", "time", "C", "Normal", 1, 0],
  ["Voltage Drop", "storm", "drift", "C", "Normal", 1, 0],
  ["Night Freight", "express", "race", "C", "Normal", 2, 4],
  ["Frost Line", "alpine", "time", "C", "Normal", 1, 0],
  ["Breakwater Cup", "coast", "race", "C", "Normal", 2, 5, "fog"],
  ["Black Ice", "alpine", "drift", "B", "Hard", 1, 0],
  ["Clean Sweep", "downtown", "race", "B", "Hard", 1, 6],
  ["Neon Relay", "express", "time", "B", "Hard", 2, 0],
  ["Dune Devil", "sunset", "drift", "B", "Hard", 1, 0],
  ["Thunder Crown", "storm", "race", "B", "Hard", 2, 6],
  ["Blue Hour", "coast", "time", "A", "Expert", 2, 0, "clear"],
  ["Snowblind", "alpine", "race", "A", "Expert", 1, 5],
  ["Slipstream", "storm", "drift", "A", "Expert", 1, 0, "rain"],
  ["Underpass Blitz", "express", "time", "A", "Expert", 2, 0, "fog"],
  ["Midnight Champion", "downtown", "race", "A", "Expert", 3, 7, "storm"],
];

export const CAREER: CareerEvent[] = entries.map(
  ([name, track, objective, tier, difficulty, laps, rivals, weather], id) => ({
    id,
    name,
    track,
    objective,
    tier,
    difficulty,
    laps,
    rivals,
    weather,
    purse: 200 + 24 * id + (id % 5 === 4 ? 170 : 0),
  }),
);
