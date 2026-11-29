import { ACHIEVEMENTS } from "../data/achievements";
import { TRACKS } from "../data/tracks";
import { dailyChallenge } from "../systems/ChallengeSystem";
import { DEFAULT_KEYS, type Action } from "../systems/InputManager";
import type { Profile, Settings } from "../systems/Profile";
import { formatTime } from "./HUD";
import { button, escapeHtml, shell } from "./view";

export const ACTION_NAMES: Record<Action, string> = {
  throttle: "Accelerate",
  brake: "Brake",
  left: "Steer left",
  right: "Steer right",
  drift: "Drift",
  nitro: "Nitro",
  pause: "Pause",
  mute: "Mute",
  restart: "Restart",
};
const keyLabel = (code: string) =>
  code
    .replace(/^Key|^Digit/, "")
    .replace("Arrow", "")
    .replace(/^Escape$/, "Esc");

export function settingsScreen(
  settings: Settings,
  fromPause: boolean,
  storageNotice: string,
): string {
  const toggle = (key: keyof Settings, label: string) =>
    `<label class="toggle"><input type="checkbox" data-setting="${key}" ${settings[key] ? "checked" : ""}>${label}</label>`;
  const range = (key: keyof Settings, label: string, min = 0, max = 1) =>
    `<label>${label}<input type="range" data-setting="${key}" min="${min}" max="${max}" step="0.01" value="${settings[key]}"></label>`;
  return shell(
    "Settings",
    "YOUR PREFERENCES",
    `<div class="settings-grid">
    <section class="panel"><h2>Graphics & HUD</h2><label>Graphics quality<select data-setting="quality">${["Auto", "Low", "Medium", "High"].map((item) => `<option ${item === settings.quality ? "selected" : ""}>${item}</option>`).join("")}</select></label>
      ${toggle("effects", "Weather particles and extra effects")}${toggle("reduced", "Reduce motion")}${toggle("shake", "Camera shake")}${range("hudSize", "HUD size", 0.85, 1.25)}</section>
    <section class="panel"><h2>Touch controls</h2>${toggle("auto", "Automatic acceleration")}${toggle("lefty", "Left-handed layout")}${range("touchSize", "Button size", 0.72, 1.4)}${range("touchOpacity", "Button opacity", 0.35, 1)}<p class="lede">Landscape gives you a wider view. Portrait is supported.</p></section>
    <section class="panel"><h2>Audio</h2>${toggle("mute", "Mute all audio")}${range("master", "Master volume")}${range("music", "Music")}${range("effectsVolume", "Sound effects")}${range("engine", "Engine")}${range("environment", "Environment")}</section>
    <section class="panel"><h2>Keyboard</h2><p>Choose a key binding, then press the replacement key.</p>
      <div class="key-grid">${(Object.keys(DEFAULT_KEYS) as Action[]).map((action) => button(`${ACTION_NAMES[action]} <kbd>${settings.keys[action].map(keyLabel).map(escapeHtml).join(" / ")}</kbd>`, `bind:${action}`)).join("")}</div>
      <div class="foot-actions">${button("Restore key defaults", "key-defaults", "quiet")}</div></section>
    ${
      fromPause
        ? ""
        : `<section class="panel"><h2>Save data</h2><p>Progress stays in this browser. Export a JSON copy to move it to another device.</p><p class="lede">${escapeHtml(storageNotice)}</p>
      <div class="foot-actions">${button("Export save", "export")}${button("Import save", "import")}${button("Reset progress", "reset", "danger")}</div><input type="file" accept=".json,application/json" id="save-import" aria-label="Import save JSON" hidden></section>`
    }
    </div>`,
    fromPause ? "back-pause" : "home",
  );
}

export function achievementScreen(profile: Profile): string {
  return shell(
    "Achievements",
    `${profile.achievements.length} / ${ACHIEVEMENTS.length} UNLOCKED`,
    `<div class="achievement-grid">${ACHIEVEMENTS.map((item) => {
      const unlocked = profile.achievements.includes(item.id);
      return `<article class="achievement ${unlocked ? "unlocked" : ""}"><span class="badge">${unlocked ? "◆" : "◇"}</span><div><h2>${item.name}</h2><p>${item.detail}</p><small>${unlocked ? "Unlocked" : `${Math.floor(Math.min(item.progress(profile), item.goal)).toLocaleString()} / ${item.goal.toLocaleString()}`}</small></div></article>`;
    }).join("")}</div>`,
  );
}

export function recordsScreen(profile: Profile): string {
  const { records, stats } = profile;
  const tiles = [
    ["Longest Endless run", `${(records.distance / 1000).toFixed(2)} km`],
    ["Endless high score", records.endless.toLocaleString()],
    ["Best drift score", records.drift.toLocaleString()],
    ["Fastest speed", `${Math.round(records.speed * 3.6)} km/h`],
    ["Starts", stats.sessions.toLocaleString()],
    ["Wins", stats.wins.toLocaleString()],
    ["Lifetime distance", `${(stats.distance / 1000).toFixed(2)} km`],
    ["Near misses", stats.nearMisses.toLocaleString()],
  ];
  return shell(
    "Personal Records",
    "LOCAL DRIVER HISTORY",
    `<div class="result-grid">${tiles.map(([name, value]) => `<div><span>${name}</span><strong>${value}</strong></div>`).join("")}</div>
    <section class="panel foot-actions block"><h2>Time Attack laps</h2><p>Saved laps appear as ghosts on their circuit in Time Attack. Records are local.</p>
      <div class="parts">${TRACKS.map((track) => `<div><b>${track.name}</b><span>${records.laps[track.id] ? formatTime(records.laps[track.id]!.time) : "No time yet"}</span></div>`).join("")}</div></section>`,
  );
}

export function dailyScreen(profile: Profile): string {
  const daily = dailyChallenge();
  const done = profile.daily.includes(daily.day);
  return shell(
    "Daily Challenge",
    daily.day,
    `<div class="panel"><h2>${daily.title}</h2><p>${daily.detail}</p><p class="eyebrow">${done ? "✓ REWARD CLAIMED" : `REWARD ${daily.reward} CR`}</p>
    <p class="lede">Changes at midnight on your device. Completion is stored in this browser.</p>
    ${done ? "" : button("Set up challenge →", "daily-start", "primary")}</div>`,
  );
}

export function helpScreen(settings: Settings): string {
  return shell(
    "How to Play",
    "DRIVER BRIEFING",
    `<div class="settings-grid">
    <section class="panel"><h2>Keyboard</h2><div class="parts">${Object.entries(
      ACTION_NAMES,
    )
      .map(
        ([id, label]) =>
          `<div><b>${label}</b><kbd>${settings.keys[id as Action].map(keyLabel).map(escapeHtml).join(" / ")}</kbd></div>`,
      )
      .join("")}</div></section>
    <section class="panel"><h2>Driving</h2><p>Hold the accelerator to build speed. Ease off or brake before a sharp turn. You lose grip in rain and snow.</p>
      <p>At speed, steer while holding drift. Release the drift button and recover inside the road edge to bank points. Chain several slides to build a multiplier.</p>
      <p>Close passes, clean drifts and checkpoints restore nitro. Hold nitro alongside the accelerator to use it.</p><h2>Touch</h2><p>Hold the steering, throttle and nitro buttons together. Adjust the layout, size and automatic acceleration in Settings.</p></section></div>`,
  );
}

export function creditsScreen(): string {
  return shell(
    "Credits",
    "MIDNIGHT RACER",
    '<div class="panel"><h2>Own the night. Rule the road.</h2><p>Original vehicle art, roads, scenery, interfaces and synthesized music were made for Midnight Racer.</p><p>Built with TypeScript, Canvas and Web Audio. Original project code and assets are released under the MIT license.</p></div>',
  );
}
