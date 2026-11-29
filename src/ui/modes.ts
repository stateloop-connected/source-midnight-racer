import { CAREER, CHAPTERS, CLASS_ORDER } from "../data/career";
import { TRACKS, WEATHER } from "../data/tracks";
import type { Vehicle } from "../data/vehicles";
import {
  DIFFICULTIES,
  type Medal,
  type Mode,
  type RaceResult,
  type RaceSetup,
} from "../core/RaceTypes";
import { createSetup, MODE_NAMES } from "../core/ModeFactory";
import { SEGMENT } from "../tracks/TrackGenerator";
import { formatTime } from "./HUD";
import { button, shell } from "./view";

export const MODE_CARDS = [
  {
    id: "quick",
    name: "Quick Race",
    icon: "⚑",
    detail: "Pick your circuit, build the grid and race for first.",
  },
  {
    id: "endless",
    name: "Endless Highway",
    icon: "∞",
    detail: "Thread through traffic and push your distance further.",
  },
  {
    id: "time",
    name: "Time Attack",
    icon: "◷",
    detail: "Hit every checkpoint and chase your fastest lap.",
  },
  {
    id: "drift",
    name: "Drift Challenge",
    icon: "↗",
    detail: "Link clean slides and bank points before time runs out.",
  },
] as const;

export function playScreen(): string {
  return shell(
    "Choose a mode",
    "THE STARTING GRID",
    `<div class="mode-grid">${MODE_CARDS.map(
      (mode) => `
    <button type="button" class="mode-card" data-action="mode:${mode.id}"><span class="mode-icon">${mode.icon}</span><span><strong>${mode.name}</strong><small>${mode.detail}</small></span><b>↗</b></button>`,
    ).join("")}</div>
    <div class="foot-actions">${button("Explore Career →", "career")}</div>`,
  );
}

export function setupScreen(
  mode: Exclude<Mode, "career">,
  selected: Vehicle,
  owned: Vehicle[],
  level: number,
): string {
  const available = TRACKS.filter((track) => track.level <= level);
  return shell(
    MODE_NAMES[mode],
    "RACE SETUP",
    `
    <form id="race-setup" class="panel">
      <div class="fields">
        <label>Vehicle<select name="vehicle">${owned.map((car) => `<option value="${car.id}" ${car.id === selected.id ? "selected" : ""}>${car.name} · Class ${car.tier}</option>`).join("")}</select></label>
        <label>Track<select name="track">${available.map((track) => `<option value="${track.id}" ${mode === "endless" && track.id === "sunset" ? "selected" : ""}>${track.name}</option>`).join("")}</select></label>
        <label>Weather<select name="weather"><option value="track">Track default</option>${Object.entries(
          WEATHER,
        )
          .map(
            ([id, weather]) => `<option value="${id}">${weather.name}</option>`,
          )
          .join("")}</select></label>
        ${
          mode === "quick"
            ? `
          <label>Difficulty<select name="difficulty">${DIFFICULTIES.map((difficulty) => `<option ${difficulty === "Normal" ? "selected" : ""}>${difficulty}</option>`).join("")}</select></label>
          <label>Opponents<select name="rivals">${[1, 2, 3, 4, 5, 6, 7].map((count) => `<option ${count === 4 ? "selected" : ""}>${count}</option>`).join("")}</select></label>
        `
            : ""
        }
        ${mode === "quick" || mode === "time" ? '<label>Laps<select name="laps"><option>1</option><option>2</option><option>3</option></select></label>' : ""}
      </div>
      <div id="setup-preview"></div>
      <div class="foot-actions"><button class="button primary" type="submit">Start race <span>→</span></button></div>
    </form>`,
    "play",
  );
}

function goal(setup: RaceSetup, target: number): string {
  if (setup.objective === "time") return "≤ " + formatTime(target);
  if (setup.objective === "race") return "P" + target + " or higher";
  return target.toLocaleString() + " pts";
}

export function setupPreview(setup: RaceSetup): string {
  return `<div class="setup-course"><span class="eyebrow">${setup.track.locale}</span><b>${setup.track.name}</b>
    <small>${setup.track.lanes} lanes · ${((setup.track.segments * SEGMENT) / 1000).toFixed(2)} km per lap · ${WEATHER[setup.weather].name}${setup.changingWeather ? " with changing conditions" : ""}</small></div>
    <div class="setup-targets">${["Bronze", "Silver", "Gold"].map((name, index) => `<div><span>${name}</span><b>${goal(setup, setup.targets[index]!)}</b></div>`).join("")}</div>`;
}

export function careerScreen(
  medals: Partial<Record<number, Medal>>,
  car: Vehicle,
  eligible: (tier: Vehicle["tier"]) => boolean,
): string {
  return shell(
    "Career",
    "THE MIDNIGHT CHAMPIONSHIP",
    `
    <p class="lede">Earn bronze or better to open the next event. Some events require an owned vehicle of the specified class or higher.</p>
    ${CHAPTERS.map(
      (chapter, index) => `
      <section class="chapter"><h2>${chapter}</h2><div class="event-grid">
      ${CAREER.slice(index * 5, index * 5 + 5)
        .map((event) => {
          const medal = medals[event.id] ?? "none";
          const setup = createSetup("career", { event });
          const open =
            event.id === 0 ||
            !!(medals[event.id - 1] && medals[event.id - 1] !== "none");
          const ready =
            CLASS_ORDER.indexOf(car.tier) >= CLASS_ORDER.indexOf(event.tier) ||
            eligible(event.tier);
          const state = !open
            ? "Locked"
            : !ready
              ? `Requires class ${event.tier}+`
              : medal === "none"
                ? "Enter event"
                : medal + " earned";
          return `<button type="button" class="event-card" ${!open ? "disabled" : ""} data-action="${ready ? `event:${event.id}` : "garage"}"><span class="eyebrow">${String(event.id + 1).padStart(2, "0")} · ${event.objective} · ${event.tier}+</span><strong>${event.name}</strong><small>${state}</small><small>${goal(setup, setup.targets[0])} for bronze</small></button>`;
        })
        .join("")}</div></section>`,
    ).join("")}`,
  );
}

export function resultsScreen(
  result: RaceResult,
  title: string,
  credits = 0,
  record = false,
  next?: number,
): string {
  const place =
    result.objective === "race" && result.finished
      ? `P${result.position}`
      : result.medal !== "none"
        ? result.medal.toUpperCase()
        : "—";
  const heading =
    result.objective === "distance"
      ? "Run complete"
      : result.finished
        ? "Finish line"
        : "Race ended";
  const stats = [
    ["Time", formatTime(result.elapsed)],
    ["Best lap", result.bestLap ? formatTime(result.bestLap) : "—"],
    ["Top speed", `${Math.round(result.topSpeed * 3.6)} km/h`],
    ["Distance", `${(result.distance / 1000).toFixed(2)} km`],
    ["Drift points", result.drift.toLocaleString()],
    ["Overtakes", result.overtakes],
    ["Near misses", result.nearMisses],
    ...(result.objective === "distance"
      ? [["Highway score", result.score.toLocaleString()]]
      : []),
    ["Credits earned", `+${credits.toLocaleString()}`],
  ];
  return shell(
    heading,
    title.toUpperCase(),
    `
    <div class="result-banner"><strong>${place}</strong><div><span class="eyebrow">${result.medal === "none" ? "RACE REPORT" : `${result.medal.toUpperCase()} MEDAL`}</span><p>${record ? "New personal record" : result.objective === "race" && result.finished ? `Position ${result.position} of ${result.entrants}` : result.finished || result.objective === "distance" ? "Session logged" : "Did not finish"}</p></div></div>
    <div class="result-grid">${stats.map(([name, value]) => `<div><span>${name}</span><strong>${value}</strong></div>`).join("")}</div>
    <div class="foot-actions">${button("Retry", "retry", next === undefined ? "primary" : "")}${next === undefined ? "" : button("Next event →", `event:${next}`, "primary")}${button("Main menu", "home", "quiet")}</div>`,
  );
}
