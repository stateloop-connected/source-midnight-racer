import { clamp, lerp, seeded } from "./math";
import type { Difficulty } from "./RaceTypes";
import { segmentAt, type Track } from "../tracks/TrackGenerator";

export function laneCenter(lane: number, count: number): number {
  return (2 * (lane + 0.5)) / count - 1;
}

export interface RoadCar {
  active: boolean;
  rival: boolean;
  x: number;
  z: number;
  speed: number;
  target: number;
  lane: number;
  cd: number;
  style: number;
  color: string;
  crossed: boolean;
  finish: number;
}

const COLORS = [
  "#f74d91",
  "#5fd4ff",
  "#ffa163",
  "#a38dff",
  "#dfefff",
  "#72f1a0",
];
const RATINGS: Record<Difficulty, number> = {
  Easy: 0.6,
  Normal: 0.74,
  Hard: 0.86,
  Expert: 0.94,
};

export class RoadFleet {
  readonly cars: RoadCar[] = Array.from({ length: 34 }, () => ({
    active: false,
    rival: false,
    x: 0,
    z: 0,
    speed: 0,
    target: 0,
    lane: 0,
    cd: 0,
    style: 0,
    color: COLORS[0]!,
    crossed: false,
    finish: 0,
  }));
  private readonly random: () => number;
  private spawnClock = 0;

  constructor(
    private readonly track: Track,
    rivals: number,
    difficulty: Difficulty,
    speed: number,
  ) {
    this.random = seeded(track.spec.seed ^ 0x324976bb);
    const lanes = track.spec.lanes;
    const gridLanes = Array.from({ length: lanes }, (_, lane) => lane).sort(
      (a, b) => Math.abs(laneCenter(b, lanes)) - Math.abs(laneCenter(a, lanes)),
    );
    const firstStyle = Math.floor(this.random() * COLORS.length);
    for (let i = 0; i < rivals; i++) {
      const car = this.cars[i]!;
      const gridZ = 25 + Math.floor(i / 2) * 17 + (i % 2) * 3;
      this.place(
        car,
        gridLanes[i % lanes]!,
        gridZ,
        speed * (RATINGS[difficulty] + (this.random() - 0.5) * 0.09),
        true,
      );
      car.style = (firstStyle + i) % COLORS.length;
      car.color = COLORS[car.style]!;
      car.speed = 0;
    }
  }

  private place(
    car: RoadCar,
    lane: number,
    z: number,
    target: number,
    rival: boolean,
  ): void {
    const style = Math.floor(this.random() * COLORS.length);
    Object.assign(car, {
      active: true,
      rival,
      x: laneCenter(lane, this.track.spec.lanes),
      z,
      speed: target,
      target,
      lane,
      cd: this.random() * 2,
      style,
      color: COLORS[style],
      crossed: false,
      finish: 0,
    });
  }

  seedTraffic(count: number): void {
    for (let i = 0; i < count; i++) {
      const car = this.cars.find((entry) => !entry.active);
      if (car)
        this.place(
          car,
          i % this.track.spec.lanes,
          155 + i * 77,
          20 + this.random() * 17,
          false,
        );
    }
  }

  private laneClear(
    car: RoadCar,
    lane: number,
    front: number,
    rear: number,
  ): boolean {
    const x = laneCenter(lane, this.track.spec.lanes);
    return !this.cars.some(
      (other) =>
        other !== car &&
        other.active &&
        (other.lane === lane || Math.abs(other.x - x) < 0.34) &&
        other.z - car.z < front &&
        other.z - car.z > -rear,
    );
  }

  step(
    dt: number,
    z: number,
    playerX: number,
    playerSpeed: number,
    density: number,
    finishLine: number,
    elapsed: number,
    grip: number,
  ): void {
    const lanes = this.track.spec.lanes;
    this.spawnClock -= dt;
    if (density > 0 && this.spawnClock <= 0) {
      const slot = this.cars.find((car) => !car.active);
      const active = this.cars.filter((car) => car.active && !car.rival).length;
      if (slot && active < 6 + density * 6) {
        const lane = Math.floor(this.random() * lanes);
        const position = z + 285 + this.random() * 150;
        if (
          !this.cars.some(
            (car) =>
              car.active &&
              car.lane === lane &&
              Math.abs(car.z - position) < 42,
          )
        ) {
          this.place(slot, lane, position, 17 + this.random() * 22, false);
        }
      }
      this.spawnClock = (1.45 + this.random() * 0.9) / density;
    }
    for (const car of this.cars) {
      if (!car.active) continue;
      if (!car.rival && (car.z < z - 70 || car.z > z + 800)) {
        car.active = false;
        continue;
      }
      car.cd -= dt;
      const curve = Math.abs(segmentAt(this.track, car.z + 45).curve);
      let desired =
        car.target *
        (car.rival ? 1 - curve * (0.1 + (1 - grip) * 0.29) : 1 - curve * 0.09);
      let ahead = Infinity;
      for (const other of this.cars) {
        if (car === other || !other.active || Math.abs(car.x - other.x) > 0.33)
          continue;
        const distance = other.z - car.z;
        if (distance > 0 && distance < ahead && distance < 42) {
          ahead = distance;
          desired = Math.min(desired, other.speed + (distance - 15) * 0.57);
        }
      }
      const playerAhead = z - car.z;
      if (
        Math.abs(car.x - playerX) < 0.33 &&
        playerAhead > 0 &&
        playerAhead < 36 &&
        playerAhead < ahead
      ) {
        ahead = playerAhead;
        desired = Math.min(desired, playerSpeed + (playerAhead - 14) * 0.61);
      }
      if (
        !car.finish &&
        car.cd <= 0 &&
        (ahead < 39 || (!car.rival && this.random() < dt * 0.16))
      ) {
        const first = car.style % 2 ? 1 : -1;
        for (const offset of [first, -first]) {
          const lane = car.lane + offset;
          if (lane < 0 || lane >= lanes || !this.laneClear(car, lane, 34, 19))
            continue;
          if (
            Math.abs(z - car.z) < 26 &&
            Math.abs(playerX - laneCenter(lane, lanes)) < 0.35
          )
            continue;
          car.lane = lane;
          car.cd = car.rival ? 1.3 : 3;
          break;
        }
      }
      car.x = lerp(
        car.x,
        laneCenter(car.lane, lanes),
        Math.min(1, dt * (car.rival ? 1.8 : 0.8)),
      );
      car.speed += clamp(
        Math.max(0, desired) - car.speed,
        -24 * dt,
        (car.rival ? 10.6 + car.style * 0.6 : 5) * dt,
      );
      car.z += car.speed * dt;
      if (car.rival && car.z >= finishLine && !car.finish) car.finish = elapsed;
    }
  }

  position(z: number): number {
    return (
      1 + this.cars.filter((car) => car.active && car.rival && car.z > z).length
    );
  }
}
