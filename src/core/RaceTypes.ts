import type { TrackSpec, Weather } from "../data/tracks";
import type { Cosmetics, Vehicle } from "../data/vehicles";

export type Mode = "endless" | "career" | "time" | "drift" | "quick";
export type Objective = "distance" | "race" | "time" | "drift";
export type Difficulty = "Easy" | "Normal" | "Hard" | "Expert";
export const DIFFICULTIES: Difficulty[] = ["Easy", "Normal", "Hard", "Expert"];
export type Medal = "none" | "bronze" | "silver" | "gold";
export type Targets = [number, number, number];
export interface GhostPoint {
  x: number;
  z: number;
}
export interface Ghost {
  time: number;
  samples: GhostPoint[];
}

export interface RaceSetup {
  mode: Mode;
  objective: Objective;
  title: string;
  track: TrackSpec;
  vehicle: Vehicle;
  trim: Cosmetics;
  weather: Weather;
  difficulty: Difficulty;
  laps: number;
  rivals: number;
  targets: Targets;
  limit: number;
  eventId?: number;
  ghost?: Ghost;
  dailyDate?: string;
  changingWeather: boolean;
}
export interface RaceResult {
  mode: Mode;
  trackId: string;
  carId: string;
  weather: Weather;
  objective: Objective;
  eventId?: number;
  dailyDate?: string;
  finished: boolean;
  position: number;
  entrants: number;
  elapsed: number;
  bestLap: number;
  distance: number;
  topSpeed: number;
  drift: number;
  overtakes: number;
  nearMisses: number;
  collisions: number;
  boosts: number;
  checkpoints: number;
  score: number;
  medal: Medal;
  ghost?: Ghost;
}
