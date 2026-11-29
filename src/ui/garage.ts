import { MAX_UPGRADE, nextCost, PARTS, UPGRADES } from "../data/upgrades";
import {
  factoryTrim,
  VEHICLES,
  type Cosmetics,
  type Vehicle,
} from "../data/vehicles";
import { carArt } from "../rendering/art";
import { effectiveVehicle, playerLevel } from "../systems/ProgressionSystem";
import type { Profile } from "../systems/Profile";
import { button, shell } from "./view";

export function garageScreen(profile: Profile, car: Vehicle): string {
  const entry = profile.garage[car.id];
  const trim = entry?.trim ?? factoryTrim(car);
  const actual = effectiveVehicle(profile, car.id);
  const equipped = effectiveVehicle(profile, profile.selected);
  const level = playerLevel(profile.xp);
  const requires = level < car.level;
  const buyButton = requires
    ? `<button class="button" disabled>Requires level ${car.level}</button>`
    : profile.credits < car.price
      ? `<button class="button" disabled>${car.price.toLocaleString()} CR · Insufficient credits</button>`
      : button(
          `Purchase · ${car.price.toLocaleString()} CR`,
          `buy:${car.id}`,
          "primary",
        );
  const stats = [
    ["Top speed", actual.topSpeed * 3.6, equipped.topSpeed * 3.6, 360, " km/h"],
    ["Acceleration", actual.acceleration, equipped.acceleration, 25, ""],
    ["Braking", actual.braking, equipped.braking, 50, ""],
    ["Handling", actual.handling * 100, equipped.handling * 100, 145, ""],
    ["Traction", actual.traction * 100, equipped.traction * 100, 145, ""],
    ["Nitro reserve", actual.nitro, equipped.nitro, 180, ""],
  ] as const;
  const selector = (
    key: keyof Cosmetics,
    name: string,
    choices: Array<[string, string]>,
  ) =>
    `<label>${name}<select data-trim="${key}">${choices.map(([value, label]) => `<option value="${value}" ${trim[key] === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>`;
  return shell(
    "Garage",
    `LEVEL ${level} · ${profile.credits.toLocaleString()} CR`,
    `
    <div class="garage-nav" aria-label="Vehicle roster">${VEHICLES.map((item) => `<button type="button" class="car-tab" aria-pressed="${car.id === item.id}" data-action="car:${item.id}"><span>${item.tier}</span><b>${item.name}</b><small>${profile.garage[item.id] ? "Owned" : `Level ${item.level}`}</small></button>`).join("")}</div>
    <div class="garage-grid">
      <div class="panel garage-car"><canvas width="640" height="300" id="car-preview" aria-label="${car.name} rear view"></canvas><div class="garage-caption"><span class="eyebrow">CLASS ${car.tier} · ${car.specialty.toUpperCase()}</span><h2>${car.name}</h2>${entry ? (car.id === profile.selected ? '<span class="equipped">✓ Selected</span>' : button("Select vehicle", `equip:${car.id}`, "primary")) : buyButton}</div></div>
      <section class="panel stat-list"><h2>Performance</h2>${stats
        .map(([label, value, compared, max, suffix]) => {
          const rounded = Math.round(value);
          const difference = rounded - Math.round(compared);
          return `<div class="stat-line"><span>${label}</span><b>${rounded}${suffix}${difference ? ` <small>(${difference > 0 ? "+" : ""}${difference})</small>` : ""}</b><div class="progress" aria-hidden="true"><i style="width:${Math.min(100, (value / max) * 100)}%"></i></div></div>`;
        })
        .join("")}</section>
    </div>
    ${
      entry
        ? `
    <div class="garage-grid mods">
      <section class="panel"><h2>Studio</h2><div class="fields">
        <label>Paint color<input type="color" value="${trim.paint}" data-trim="paint"></label>
        <label>Underglow<input type="color" value="${trim.glow}" data-trim="glow"></label>
        ${selector("wheels", "Wheels", [
          ["street", "Street"],
          ["turbine", "Turbine"],
          ["mesh", "Mesh"],
        ])}
        ${selector("decal", "Decal", [
          ["none", "None"],
          ["stripe", "Center Stripe"],
          ["chevron", "Twin Chevron"],
        ])}
        ${selector("exhaust", "Exhaust", [
          ["violet", "Violet"],
          ["cyan", "Cyan"],
          ["amber", "Amber"],
        ])}
      </div><div class="foot-actions">${button("Reset cosmetics", "factory-trim", "quiet")}</div></section>
      <section class="panel"><h2>Upgrades</h2><div class="parts">${PARTS.map(
        (part) => {
          const n = entry.upgrades[part];
          const info = UPGRADES[part];
          const cost = nextCost(part, n);
          return `<div><span><b>${info.name}</b><small>${info.detail} · Level ${n}/${MAX_UPGRADE}</small></span>
          <button class="button" type="button" data-action="part:${part}" ${n >= MAX_UPGRADE || profile.credits < cost ? "disabled" : ""} aria-label="Upgrade ${info.name} for ${cost} credits">${n >= MAX_UPGRADE ? "MAX" : `${cost} CR`}</button></div>`;
        },
      ).join("")}</div></section>
    </div>`
        : `<p class="lede foot-actions">Earn credits in races and unlock vehicles by leveling up.</p>`
    }`,
  );
}

export function paintGarage(
  root: HTMLElement,
  car: Vehicle,
  trim: Cosmetics,
): void {
  const canvas = root.querySelector<HTMLCanvasElement>("#car-preview");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  const { width, height } = canvas;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#0b0f25");
  gradient.addColorStop(1, "#21234b");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  const aura = ctx.createRadialGradient(width / 2, 130, 5, width / 2, 130, 240);
  aura.addColorStop(0, trim.glow + "50");
  aura.addColorStop(1, trim.glow + "00");
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#8f91c649";
  ctx.beginPath();
  for (let x = -400; x <= width + 400; x += 60) {
    ctx.moveTo(width / 2 + (x - width / 2) * 0.1, 155);
    ctx.lineTo(x, height);
  }
  for (const y of [160, 169, 183, 201, 229, 265, 295]) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  carArt(ctx, width / 2, 224, 335, car.shape, trim, -0.12, true, 0);
}
