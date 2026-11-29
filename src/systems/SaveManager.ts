import { ACHIEVEMENTS } from "../data/achievements";
import { CAREER } from "../data/career";
import { TRACKS } from "../data/tracks";
import { MAX_UPGRADE, PARTS } from "../data/upgrades";
import { STARTER, VEHICLES } from "../data/vehicles";
import { SEGMENT } from "../tracks/TrackGenerator";
import { DEFAULT_KEYS, type Action } from "./InputManager";
import {
  defaultSettings,
  freshProfile,
  STAT_KEYS,
  type Profile,
} from "./Profile";

export const SAVE_KEY = "midnight-racer.save";
const BACKUP_KEY = SAVE_KEY + ".backup";
const LIMIT = 1_000_000;
const record = (input: unknown): input is Record<string, unknown> =>
  !!input && typeof input === "object" && !Array.isArray(input);
const numeric = (value: unknown, min = 0, max = 1e9): boolean =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;
const color = (value: unknown) =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const ownKeys = (object: Record<string, unknown>, allowed: readonly string[]) =>
  Object.keys(object).every((key) => allowed.includes(key));
const includes = (allowed: readonly string[], value: unknown) =>
  typeof value === "string" && allowed.includes(value);
const requireValid = (condition: unknown, label: string) => {
  if (!condition) throw new Error(`Invalid save data (${label}).`);
};

function validateSettings(value: unknown): void {
  if (!record(value)) throw new Error("Invalid save settings.");
  for (const key of ["mute", "effects", "shake", "reduced", "auto", "lefty"])
    requireValid(typeof value[key] === "boolean", key);
  for (const key of [
    "master",
    "music",
    "effectsVolume",
    "engine",
    "environment",
  ])
    requireValid(numeric(value[key], 0, 1), key);
  requireValid(
    includes(["Auto", "Low", "Medium", "High"], value.quality),
    "graphics quality",
  );
  requireValid(
    numeric(value.touchSize, 0.72, 1.4) &&
      numeric(value.touchOpacity, 0.35, 1) &&
      numeric(value.hudSize, 0.85, 1.25),
    "interface size",
  );
  const keys = value.keys;
  if (!record(keys) || !ownKeys(keys, Object.keys(DEFAULT_KEYS)))
    throw new Error("Invalid keyboard bindings.");
  const bindings = new Set<string>();
  for (const action of Object.keys(DEFAULT_KEYS) as Action[]) {
    const codes = keys[action];
    if (!Array.isArray(codes) || codes.length < 1 || codes.length > 3)
      throw new Error("Invalid keyboard binding list.");
    for (const code of codes) {
      if (
        typeof code !== "string" ||
        !/^[A-Za-z][A-Za-z0-9]{1,25}$/.test(code) ||
        bindings.has(code)
      )
        throw new Error("Duplicate or invalid key binding.");
      bindings.add(code);
    }
  }
}

function validateGarage(value: unknown): void {
  if (
    !record(value) ||
    !Object.hasOwn(value, STARTER.id) ||
    !ownKeys(
      value,
      VEHICLES.map((car) => car.id),
    )
  )
    throw new Error("Invalid garage roster.");
  for (const entry of Object.values(value)) {
    if (!record(entry) || !record(entry.trim) || !record(entry.upgrades))
      throw new Error("Invalid garage entry.");
    const { trim, upgrades } = entry;
    requireValid(
      color(trim.paint) &&
        color(trim.glow) &&
        includes(["street", "turbine", "mesh"], trim.wheels) &&
        includes(["none", "stripe", "chevron"], trim.decal) &&
        includes(["violet", "cyan", "amber"], trim.exhaust),
      "cosmetic options",
    );
    for (const part of PARTS)
      requireValid(
        Number.isInteger(upgrades[part]) &&
          numeric(upgrades[part], 0, MAX_UPGRADE),
        "upgrade level",
      );
  }
}

function validateRecords(value: unknown): void {
  if (!record(value) || !record(value.laps))
    throw new Error("Invalid race records.");
  for (const key of ["distance", "endless", "drift", "speed"])
    requireValid(numeric(value[key]), key);
  requireValid(
    ownKeys(
      value.laps,
      TRACKS.map((track) => track.id),
    ),
    "ghost tracks",
  );
  for (const [id, ghost] of Object.entries(value.laps)) {
    const track = TRACKS.find((item) => item.id === id)!;
    if (
      !record(ghost) ||
      !numeric(ghost.time, 0.15, 500) ||
      !Array.isArray(ghost.samples) ||
      !ghost.samples.length ||
      ghost.samples.length > 3000
    )
      throw new Error("Invalid lap ghost.");
    for (const point of ghost.samples)
      requireValid(
        record(point) &&
          numeric(point.x, -1.36, 1.36) &&
          numeric(point.z, 0, track.segments * SEGMENT),
        "ghost coordinates",
      );
  }
}

export function decodeSave(raw: string): Profile {
  if (raw.length > LIMIT) throw new Error("Save file exceeds 1 MB.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Save data must be valid JSON.");
  }
  if (!record(parsed)) throw new Error("Save data must be a JSON object.");
  if (parsed.version === 1) {
    requireValid(
      numeric(parsed.credits) && numeric(parsed.xp),
      "legacy credits or XP",
    );
    const defaults = freshProfile();
    parsed = {
      ...defaults,
      ...parsed,
      version: 2,
      settings: record(parsed.settings)
        ? { ...defaultSettings(), ...parsed.settings }
        : defaults.settings,
      records: record(parsed.records)
        ? { ...defaults.records, ...parsed.records }
        : defaults.records,
      stats: record(parsed.stats)
        ? { ...defaults.stats, ...parsed.stats }
        : defaults.stats,
    };
  }
  if (!record(parsed) || parsed.version !== 2)
    throw new Error("Unsupported save version.");
  validateSettings(parsed.settings);
  validateGarage(parsed.garage);
  validateRecords(parsed.records);
  requireValid(
    numeric(parsed.credits) &&
      Number.isInteger(parsed.credits) &&
      numeric(parsed.xp) &&
      Number.isInteger(parsed.xp),
    "credits or XP",
  );
  requireValid(
    typeof parsed.selected === "string" &&
      record(parsed.garage) &&
      Object.hasOwn(parsed.garage, parsed.selected),
    "selected vehicle",
  );
  const medals = parsed.medals;
  requireValid(
    record(medals) &&
      ownKeys(
        medals,
        CAREER.map((event) => String(event.id)),
      ) &&
      Object.values(medals).every((value) =>
        includes(["bronze", "silver", "gold"], value),
      ),
    "career medals",
  );
  requireValid(
    Array.isArray(parsed.achievements) &&
      parsed.achievements.length <= ACHIEVEMENTS.length &&
      new Set(parsed.achievements).size === parsed.achievements.length &&
      parsed.achievements.every((value) =>
        includes(
          ACHIEVEMENTS.map((item) => item.id),
          value,
        ),
      ),
    "achievements",
  );
  requireValid(
    Array.isArray(parsed.daily) &&
      parsed.daily.length <= 366 &&
      parsed.daily.every(
        (value) =>
          typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value),
      ),
    "daily challenge history",
  );
  const stats = parsed.stats;
  requireValid(
    record(stats) && STAT_KEYS.every((key) => numeric(stats[key])),
    "lifetime statistics",
  );
  return parsed as unknown as Profile;
}

type SaveStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export class SaveManager {
  profile = freshProfile();
  notice = "";
  private previous: string | null = null;

  constructor(private readonly storage?: SaveStorage) {
    if (!storage) {
      this.notice =
        "Browser storage unavailable. Export your progress to keep it.";
      return;
    }
    try {
      const raw = storage.getItem(SAVE_KEY);
      if (!raw) return;
      try {
        this.profile = decodeSave(raw);
        this.previous = raw;
      } catch {
        const backup = storage.getItem(BACKUP_KEY);
        if (backup) {
          try {
            this.profile = decodeSave(backup);
            this.previous = backup;
            this.notice = "Restored the previous valid save.";
            return;
          } catch {
            /* Both slots are unreadable. */
          }
        }
        this.notice =
          "The local save was unreadable. A fresh profile was opened.";
      }
    } catch {
      this.notice =
        "Browser storage unavailable. Export your progress to keep it.";
    }
  }

  save(): boolean {
    if (!this.storage) return false;
    try {
      const current = JSON.stringify(this.profile);
      if (current === this.previous) return true;
      this.storage.setItem(SAVE_KEY, current);
      try {
        if (this.previous) this.storage.setItem(BACKUP_KEY, this.previous);
      } catch {
        /* The current save was already written. */
      }
      this.previous = current;
      return true;
    } catch {
      this.notice = "Could not save locally. Export your progress to keep it.";
      return false;
    }
  }

  export(): string {
    return JSON.stringify(this.profile, null, 2);
  }

  import(raw: string): boolean {
    const valid = decodeSave(raw);
    this.profile = valid;
    return this.save();
  }

  reset(): void {
    this.profile = freshProfile();
    this.previous = null;
    try {
      this.storage?.removeItem(BACKUP_KEY);
      this.storage?.removeItem(SAVE_KEY);
    } catch {
      this.notice = "Browser storage could not be cleared.";
    }
    this.save();
  }
}

export function browserStorage(): SaveStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
