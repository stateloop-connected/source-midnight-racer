import type { Vehicle } from "./vehicles";

export const UPGRADES = {
  engine: { name: "Engine", detail: "Higher top speed", cost: 180 },
  transmission: {
    name: "Transmission",
    detail: "Quicker acceleration",
    cost: 135,
  },
  tires: { name: "Tires", detail: "More grip in corners", cost: 150 },
  brakes: { name: "Brakes", detail: "Shorter braking distance", cost: 115 },
  turbo: { name: "Turbo", detail: "Stronger power delivery", cost: 205 },
  nitro: { name: "Nitro", detail: "Larger boost reserve", cost: 125 },
  suspension: {
    name: "Suspension",
    detail: "Sharper steering and durability",
    cost: 165,
  },
};
export type Part = keyof typeof UPGRADES;
export const PARTS = Object.keys(UPGRADES) as Part[];
export const MAX_UPGRADE = 3;
export type Upgrades = Record<Part, number>;
export const stockUpgrades = (): Upgrades => ({
  engine: 0,
  transmission: 0,
  tires: 0,
  brakes: 0,
  turbo: 0,
  nitro: 0,
  suspension: 0,
});
export const nextCost = (part: Part, level: number) =>
  Math.round(UPGRADES[part].cost * (1 + level * 0.8));

export function applyUpgrades(car: Vehicle, levels: Upgrades): Vehicle {
  return {
    ...car,
    topSpeed: car.topSpeed + levels.engine * 2.1 + levels.turbo * 1.2,
    acceleration:
      car.acceleration + levels.transmission * 0.75 + levels.turbo * 0.63,
    traction: car.traction + levels.tires * 0.045,
    braking: car.braking + levels.brakes * 2.8,
    nitro: car.nitro + levels.nitro * 13,
    handling: car.handling + levels.suspension * 0.055,
    durability: car.durability + levels.suspension * 0.035,
  };
}
