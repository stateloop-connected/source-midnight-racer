export type Weather = "clear" | "sunset" | "rain" | "fog" | "storm" | "snow";
export const WEATHER: Record<
  Weather,
  { name: string; grip: number; visibility: number }
> = {
  clear: { name: "Clear night", grip: 1, visibility: 1 },
  sunset: { name: "Sunset", grip: 1, visibility: 1 },
  rain: { name: "Rain", grip: 0.79, visibility: 0.83 },
  fog: { name: "Fog", grip: 0.91, visibility: 0.57 },
  storm: { name: "Storm", grip: 0.72, visibility: 0.72 },
  snow: { name: "Snow", grip: 0.65, visibility: 0.71 },
};

export interface TrackSpec {
  id: string;
  name: string;
  locale: string;
  seed: number;
  level: number;
  weather: Weather;
  sky: string;
  horizon: string;
  ground: string;
  asphalt: string;
  accent: string;
  lanes: number;
  curves: number;
  hills: number;
  density: number;
  segments: number;
}

export const TRACKS: TrackSpec[] = [
  {
    id: "downtown",
    name: "Neon Downtown",
    locale: "CITY STREETS",
    seed: 812,
    level: 1,
    weather: "clear",
    sky: "#080b24",
    horizon: "#54205e",
    ground: "#13132b",
    asphalt: "#24253e",
    accent: "#ff2d95",
    lanes: 3,
    curves: 0.9,
    hills: 0.22,
    density: 1,
    segments: 114,
  },
  {
    id: "sunset",
    name: "Sunset Highway",
    locale: "DESERT HIGHWAY",
    seed: 157,
    level: 1,
    weather: "sunset",
    sky: "#19133f",
    horizon: "#ea575c",
    ground: "#472d4d",
    asphalt: "#333044",
    accent: "#ff9655",
    lanes: 3,
    curves: 0.62,
    hills: 0.46,
    density: 0.72,
    segments: 130,
  },
  {
    id: "express",
    name: "Midnight Expressway",
    locale: "TUNNELS & OVERPASSES",
    seed: 833,
    level: 2,
    weather: "clear",
    sky: "#050b24",
    horizon: "#194064",
    ground: "#102238",
    asphalt: "#232d40",
    accent: "#00e5ff",
    lanes: 4,
    curves: 0.51,
    hills: 0.36,
    density: 1,
    segments: 137,
  },
  {
    id: "coast",
    name: "Crystal Coast",
    locale: "COASTAL BRIDGES",
    seed: 337,
    level: 3,
    weather: "fog",
    sky: "#101438",
    horizon: "#316c84",
    ground: "#113744",
    asphalt: "#28334a",
    accent: "#63f4e5",
    lanes: 3,
    curves: 1.02,
    hills: 0.6,
    density: 0.65,
    segments: 121,
  },
  {
    id: "storm",
    name: "Storm District",
    locale: "INDUSTRIAL DOCKS",
    seed: 941,
    level: 4,
    weather: "storm",
    sky: "#111525",
    horizon: "#395371",
    ground: "#15212e",
    asphalt: "#222a37",
    accent: "#a18fff",
    lanes: 3,
    curves: 0.94,
    hills: 0.32,
    density: 0.88,
    segments: 128,
  },
  {
    id: "alpine",
    name: "Alpine Rush",
    locale: "MOUNTAIN PASSES",
    seed: 442,
    level: 5,
    weather: "snow",
    sky: "#121935",
    horizon: "#6a83a5",
    ground: "#354961",
    asphalt: "#2d3a4d",
    accent: "#9dddff",
    lanes: 2,
    curves: 1.12,
    hills: 1.2,
    density: 0.58,
    segments: 120,
  },
];
export const trackById = (id: string) =>
  TRACKS.find((track) => track.id === id) ?? TRACKS[0]!;
