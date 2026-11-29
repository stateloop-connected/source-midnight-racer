import { clamp, lerp } from "../core/math";
import type { Vehicle } from "../data/vehicles";

export interface DriveInput {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  nitro: boolean;
}
export const idleInput = (): DriveInput => ({
  throttle: false,
  brake: false,
  left: false,
  right: false,
  drift: false,
  nitro: false,
});

export interface Driver {
  position: number;
  speed: number;
  x: number;
  lateral: number;
  angle: number;
  health: number;
  boost: number;
  boosting: boolean;
  boostCooldown: number;
  drifting: boolean;
  driftChain: number;
  driftBank: number;
  driftTime: number;
  combo: number;
  comboTime: number;
  recovery: number;
}

export function createDriver(car: Vehicle): Driver {
  return {
    position: 0,
    speed: 0,
    x: 0,
    lateral: 0,
    angle: 0,
    health: 100,
    boost: car.nitro * 0.7,
    boosting: false,
    boostCooldown: 0,
    drifting: false,
    driftChain: 0,
    driftBank: 0,
    driftTime: 0,
    combo: 1,
    comboTime: 0,
    recovery: 0,
  };
}

export function drive(
  player: Driver,
  car: Vehicle,
  input: DriveInput,
  curve: number,
  grip: number,
  dt: number,
): number {
  const steer = Number(input.right) - Number(input.left);
  const offRoad = Math.abs(player.x) > 1;
  const ratio = clamp(player.speed / car.topSpeed, 0, 1.3);
  player.recovery = Math.max(0, player.recovery - dt);
  player.boostCooldown = Math.max(0, player.boostCooldown - dt);
  const wasBoosting = player.boosting;
  player.boosting =
    input.nitro &&
    input.throttle &&
    player.speed > 10 &&
    player.boost > 0.3 &&
    player.boostCooldown === 0 &&
    !offRoad;
  if (player.boosting) player.boost = Math.max(0, player.boost - 27 * dt);
  else if (wasBoosting) player.boostCooldown = 0.55;
  const limit =
    car.topSpeed *
    (player.boosting ? 1.22 : 1) *
    (1 - (100 - player.health) * 0.0022);
  const power = input.throttle
    ? (car.acceleration * (1 - ratio * 0.49)) / Math.sqrt(car.weight)
    : -5.3;
  const brake = input.brake ? car.braking : 0;
  player.speed +=
    (power + (player.boosting ? 18 : 0) - brake - (offRoad ? 18 * ratio : 0)) *
    dt;
  if (player.speed > limit)
    player.speed = Math.max(limit, player.speed - 19 * dt);
  player.speed = clamp(player.speed, 0, car.topSpeed * 1.22);

  const traction = grip * car.traction;
  player.drifting =
    input.drift &&
    player.speed > 23 &&
    Math.abs(player.x) < 1.03 &&
    (steer !== 0 || Math.abs(player.angle) > 0.12);
  const desired =
    steer *
    car.handling *
    (player.drifting ? 1.5 : 1) *
    Math.min(1, player.speed / 20) *
    0.95;
  const push =
    (curve * ratio * ratio * (player.drifting ? 0.5 : 0.37)) / traction;
  player.lateral = lerp(
    player.lateral,
    desired - push,
    Math.min(1, dt * (player.drifting ? 2.1 : 6 * traction)),
  );
  player.x = clamp(player.x + player.lateral * dt, -1.36, 1.36);
  player.angle = lerp(player.angle, player.lateral, Math.min(1, dt * 5.5));
  player.position += player.speed * dt;

  player.comboTime = Math.max(0, player.comboTime - dt);
  if (!player.comboTime) player.combo = 1;
  if (player.drifting && Math.abs(player.angle) > 0.15) {
    player.driftTime += dt;
    player.driftChain +=
      dt * player.speed * (0.7 + Math.min(1, Math.abs(player.angle))) * 3;
  } else if (player.driftChain > 0) {
    const clean =
      Math.abs(player.x) < 0.98 &&
      player.recovery === 0 &&
      player.driftTime > 0.42;
    const points = clean ? Math.round(player.driftChain * player.combo) : 0;
    player.driftBank += points;
    if (points) {
      player.boost = Math.min(
        car.nitro,
        player.boost + Math.min(24, points / 22),
      );
      player.combo = Math.min(4, player.combo + 0.35);
      player.comboTime = 4.5;
    }
    player.driftChain = 0;
    player.driftTime = 0;
    return points;
  }
  return 0;
}

export function impact(
  player: Driver,
  car: Vehicle,
  severity: number,
  direction: number,
): boolean {
  if (player.recovery > 0) return false;
  player.health = Math.max(0, player.health - severity / car.durability);
  player.speed *= 0.57;
  player.lateral = direction * 0.48;
  player.recovery = 1.12;
  player.driftChain = 0;
  player.driftTime = 0;
  player.combo = 1;
  player.comboTime = 0;
  return true;
}
