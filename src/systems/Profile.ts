import type { Ghost, Medal } from "../core/RaceTypes";
import { stockUpgrades, type Upgrades } from "../data/upgrades";
import {
  factoryTrim,
  STARTER,
  type Cosmetics,
  type Vehicle,
} from "../data/vehicles";
import type { VisualSettings } from "../rendering/RoadRenderer";
import { DEFAULT_KEYS, type Action } from "./InputManager";

export interface Settings extends VisualSettings {
  mute: boolean;
  master: number;
  music: number;
  effectsVolume: number;
  engine: number;
  environment: number;
  auto: boolean;
  lefty: boolean;
  touchSize: number;
  touchOpacity: number;
  hudSize: number;
  keys: Record<Action, string[]>;
}
export const defaultSettings = (): Settings => ({
  quality: "Auto",
  effects: true,
  reduced: false,
  shake: true,
  mute: false,
  master: 0.72,
  music: 0.58,
  effectsVolume: 0.65,
  engine: 0.64,
  environment: 0.62,
  auto: false,
  lefty: false,
  touchSize: 1,
  touchOpacity: 0.9,
  hudSize: 1,
  keys: structuredClone(DEFAULT_KEYS),
});
export interface GarageEntry {
  trim: Cosmetics;
  upgrades: Upgrades;
}
export const stockEntry = (car: Vehicle): GarageEntry => ({
  trim: factoryTrim(car),
  upgrades: stockUpgrades(),
});
export interface Lifetime {
  sessions: number;
  finishes: number;
  wins: number;
  distance: number;
  topSpeed: number;
  nearMisses: number;
  overtakes: number;
  drift: number;
  boosts: number;
  clean: number;
  storm: number;
  checkpoints: number;
  golds: number;
  earned: number;
  daily: number;
  timeFinishes: number;
  driftRuns: number;
}
export const STAT_KEYS: (keyof Lifetime)[] = [
  "sessions",
  "finishes",
  "wins",
  "distance",
  "topSpeed",
  "nearMisses",
  "overtakes",
  "drift",
  "boosts",
  "clean",
  "storm",
  "checkpoints",
  "golds",
  "earned",
  "daily",
  "timeFinishes",
  "driftRuns",
];
export const freshStats = (): Lifetime =>
  Object.fromEntries(STAT_KEYS.map((key) => [key, 0])) as unknown as Lifetime;
export interface Records {
  distance: number;
  endless: number;
  drift: number;
  speed: number;
  laps: Record<string, Ghost>;
}
export interface Profile {
  version: 2;
  settings: Settings;
  xp: number;
  credits: number;
  selected: string;
  garage: Record<string, GarageEntry>;
  medals: Partial<Record<number, Medal>>;
  achievements: string[];
  records: Records;
  daily: string[];
  stats: Lifetime;
}

export function freshProfile(): Profile {
  return {
    version: 2,
    settings: defaultSettings(),
    xp: 0,
    credits: 0,
    selected: STARTER.id,
    garage: { [STARTER.id]: stockEntry(STARTER) },
    medals: {},
    achievements: [],
    records: { distance: 0, endless: 0, drift: 0, speed: 0, laps: {} },
    daily: [],
    stats: freshStats(),
  };
}
