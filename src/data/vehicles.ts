export type CarClass = "D" | "C" | "B" | "A" | "S";

export interface Vehicle {
  id: string;
  name: string;
  tier: CarClass;
  specialty: string;
  color: string;
  shape: number;
  topSpeed: number;
  acceleration: number;
  braking: number;
  handling: number;
  traction: number;
  nitro: number;
  weight: number;
  durability: number;
  price: number;
  level: number;
}

export const VEHICLES: Vehicle[] = [
  {
    id: "sprint",
    name: "Neon Sprint",
    tier: "D",
    specialty: "Street balance",
    color: "#00e5ff",
    shape: 0,
    topSpeed: 68,
    acceleration: 14,
    braking: 35,
    handling: 1.03,
    traction: 1,
    nitro: 100,
    weight: 1,
    durability: 1,
    price: 0,
    level: 1,
  },
  {
    id: "phantom",
    name: "Street Phantom",
    tier: "C",
    specialty: "Precision handling",
    color: "#9d76ff",
    shape: 1,
    topSpeed: 71,
    acceleration: 14.8,
    braking: 40,
    handling: 1.23,
    traction: 1.14,
    nitro: 92,
    weight: 0.88,
    durability: 0.89,
    price: 500,
    level: 1,
  },
  {
    id: "velocity",
    name: "Velocity XR",
    tier: "C",
    specialty: "Rapid acceleration",
    color: "#ff6b35",
    shape: 2,
    topSpeed: 73,
    acceleration: 18.2,
    braking: 34,
    handling: 1.0,
    traction: 0.96,
    nitro: 96,
    weight: 0.91,
    durability: 0.92,
    price: 640,
    level: 2,
  },
  {
    id: "shadow",
    name: "Shadow GT",
    tier: "B",
    specialty: "Long-angle drifting",
    color: "#ff489b",
    shape: 3,
    topSpeed: 77,
    acceleration: 16,
    braking: 37,
    handling: 1.27,
    traction: 0.88,
    nitro: 104,
    weight: 1.01,
    durability: 1.02,
    price: 860,
    level: 3,
  },
  {
    id: "thunder",
    name: "Thunder V8",
    tier: "B",
    specialty: "Straight-line speed",
    color: "#ffc261",
    shape: 4,
    topSpeed: 84,
    acceleration: 17.8,
    braking: 29,
    handling: 0.84,
    traction: 0.93,
    nitro: 105,
    weight: 1.27,
    durability: 1.22,
    price: 1000,
    level: 4,
  },
  {
    id: "falcon",
    name: "Cyber Falcon",
    tier: "A",
    specialty: "All-weather grip",
    color: "#00ff88",
    shape: 5,
    topSpeed: 82,
    acceleration: 18.1,
    braking: 41,
    handling: 1.21,
    traction: 1.19,
    nitro: 106,
    weight: 1.02,
    durability: 1.05,
    price: 1280,
    level: 5,
  },
  {
    id: "reaper",
    name: "Night Reaper",
    tier: "A",
    specialty: "Extended nitro",
    color: "#a2bafa",
    shape: 6,
    topSpeed: 85,
    acceleration: 18.7,
    braking: 36,
    handling: 1.08,
    traction: 0.97,
    nitro: 145,
    weight: 1.12,
    durability: 1.12,
    price: 1550,
    level: 6,
  },
  {
    id: "apex",
    name: "Apex Spectre",
    tier: "S",
    specialty: "High-speed aero",
    color: "#f5f7ff",
    shape: 7,
    topSpeed: 92,
    acceleration: 20,
    braking: 38,
    handling: 0.98,
    traction: 1.06,
    nitro: 119,
    weight: 1.05,
    durability: 0.96,
    price: 1890,
    level: 8,
  },
];
export const STARTER = VEHICLES[0]!;
export const vehicleById = (id: string) =>
  VEHICLES.find((car) => car.id === id) ?? STARTER;

export interface Cosmetics {
  paint: string;
  glow: string;
  wheels: "street" | "turbine" | "mesh";
  decal: "none" | "stripe" | "chevron";
  exhaust: "violet" | "cyan" | "amber";
}

export const factoryTrim = (car: Vehicle): Cosmetics => ({
  paint: car.color,
  glow: "#00e5ff",
  wheels: "street",
  decal: "none",
  exhaust: "violet",
});
