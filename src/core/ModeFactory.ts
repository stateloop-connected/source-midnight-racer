import type { CareerEvent } from "../data/career";
import { trackById, type TrackSpec, type Weather } from "../data/tracks";
import {
  factoryTrim,
  STARTER,
  type Cosmetics,
  type Vehicle,
} from "../data/vehicles";
import { SEGMENT } from "../tracks/TrackGenerator";
import type { Difficulty, Ghost, Mode, RaceSetup } from "./RaceTypes";

export const MODE_NAMES: Record<Mode, string> = {
  endless: "Endless Highway",
  career: "Career",
  time: "Time Attack",
  drift: "Drift Challenge",
  quick: "Quick Race",
};

interface ModeOptions {
  track?: TrackSpec;
  vehicle?: Vehicle;
  trim?: Cosmetics;
  weather?: Weather;
  difficulty?: Difficulty;
  laps?: number;
  rivals?: number;
  event?: CareerEvent;
  ghost?: Ghost;
  dailyDate?: string;
}

export function createSetup(mode: Mode, options: ModeOptions = {}): RaceSetup {
  const event = mode === "career" ? options.event : undefined;
  const track = event
    ? trackById(event.track)
    : (options.track ?? trackById(mode === "endless" ? "sunset" : "downtown"));
  const vehicle = options.vehicle ?? STARTER;
  const objective =
    event?.objective ??
    (
      {
        endless: "distance",
        time: "time",
        drift: "drift",
        quick: "race",
        career: "race",
      } as const
    )[mode];
  const rivals =
    objective === "race" ? (event?.rivals ?? options.rivals ?? 4) : 0;
  const laps =
    objective === "race" || objective === "time"
      ? (event?.laps ?? options.laps ?? 1)
      : 1;
  const timeBase =
    ((track.segments * SEGMENT) /
      (event ? 44 + Math.floor(event.id / 5) * 3 : 45)) *
      laps +
    5;
  const driftGoal = event ? 460 + event.id * 50 : 750;
  const targets: RaceSetup["targets"] =
    objective === "time"
      ? [timeBase * 1.16, timeBase, timeBase * 0.85]
      : objective === "drift"
        ? [driftGoal, driftGoal * 1.62, driftGoal * 2.55]
        : objective === "distance"
          ? [3500, 9000, 18000]
          : [Math.max(2, Math.ceil((rivals + 1) * 0.64)), 2, 1];
  return {
    mode,
    objective,
    title: event?.name ?? MODE_NAMES[mode],
    track,
    vehicle,
    trim: options.trim ?? factoryTrim(vehicle),
    weather: event?.weather ?? options.weather ?? track.weather,
    difficulty: event?.difficulty ?? options.difficulty ?? "Normal",
    laps,
    rivals,
    targets,
    limit:
      objective === "time"
        ? Math.ceil(timeBase * 1.08) - laps * 8
        : objective === "drift"
          ? 70
          : 0,
    eventId: event?.id,
    ghost: options.ghost,
    dailyDate: options.dailyDate,
    changingWeather: mode === "endless" && !options.weather,
  };
}
