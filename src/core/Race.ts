import { clamp, wrap } from "./math";
import { RoadFleet } from "./Traffic";
import type { GhostPoint, Medal, RaceResult, RaceSetup } from "./RaceTypes";
import { WeatherSystem } from "../systems/WeatherSystem";
import { vehicleById } from "../data/vehicles";
import {
  createDriver,
  drive,
  impact,
  type DriveInput,
} from "../physics/VehiclePhysics";
import { generateTrack, segmentAt } from "../tracks/TrackGenerator";

export const GHOST_INTERVAL = 0.15;
export function medalFor(
  value: number,
  targets: [number, number, number],
  lower = false,
): Medal {
  const medals = ["bronze", "silver", "gold"] as const;
  for (let i = 2; i >= 0; i--) {
    if (lower ? value <= targets[i]! : value >= targets[i]!) return medals[i]!;
  }
  return "none";
}

export class Race {
  readonly track;
  readonly player;
  readonly fleet;
  readonly weather;
  countdown = 3;
  elapsed = 0;
  lap = 1;
  lapTime = 0;
  bestLap = 0;
  timeBonus = 0;
  checkpoints = 0;
  topSpeed = 0;
  overtakes = 0;
  nearMisses = 0;
  collisions = 0;
  boosts = 0;
  score = 0;
  message = "";
  messageTime = 0;
  paused = false;
  result?: RaceResult;
  private checkpoint = 0;
  private ghostClock = 0;
  private samples: GhostPoint[] = [];
  private bestSamples?: GhostPoint[];
  private cleanTime = 0;
  private highTime = 0;
  readonly visuals = { spark: 0, skid: 0 };

  constructor(readonly setup: RaceSetup) {
    this.track = generateTrack(setup.track);
    this.weather = new WeatherSystem(setup.weather, setup.changingWeather);
    this.player = createDriver(setup.vehicle);
    this.fleet = new RoadFleet(
      this.track,
      setup.rivals,
      setup.difficulty,
      vehicleById(setup.vehicle.id).topSpeed,
    );
    if (setup.objective === "distance") this.fleet.seedTraffic(6);
  }

  get remaining(): number {
    return Math.max(0, this.setup.limit + this.timeBonus - this.elapsed);
  }

  private announce(message: string): void {
    this.message = message;
    this.messageTime = 2;
  }

  finish(finished: boolean): void {
    if (this.result) return;
    const { setup, player } = this;
    const position = this.fleet.position(player.position);
    const objective = setup.objective;
    let medal: Medal = "none";
    if (finished && objective === "race")
      medal = medalFor(position, setup.targets, true);
    if (finished && objective === "time")
      medal = medalFor(this.elapsed, setup.targets, true);
    if (objective === "drift" && player.health > 0)
      medal = medalFor(player.driftBank, setup.targets);
    if (objective === "distance") medal = medalFor(this.score, setup.targets);
    this.result = {
      mode: setup.mode,
      objective,
      trackId: setup.track.id,
      carId: setup.vehicle.id,
      weather: this.weather.active,
      eventId: setup.eventId,
      dailyDate: setup.dailyDate,
      finished,
      position,
      entrants: setup.rivals + 1,
      elapsed: this.elapsed,
      bestLap: this.bestLap,
      distance: player.position,
      topSpeed: this.topSpeed,
      drift: player.driftBank,
      overtakes: this.overtakes,
      nearMisses: this.nearMisses,
      collisions: this.collisions,
      boosts: this.boosts,
      checkpoints: this.checkpoints,
      score: Math.floor(this.score),
      medal,
      ghost: this.bestSamples
        ? { time: this.bestLap, samples: this.bestSamples }
        : undefined,
    };
  }

  step(input: DriveInput, dt: number): void {
    if (this.paused || this.result) return;
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt);
      if (!this.countdown) this.announce("GO!");
      return;
    }
    this.elapsed += dt;
    this.weather.step(this.elapsed);
    this.lapTime += dt;
    this.messageTime = Math.max(0, this.messageTime - dt);
    this.visuals.spark = Math.max(0, this.visuals.spark - dt);
    const { player, setup } = this;
    const previousZ = player.position;
    const previousBoost = player.boosting;
    const driftPoints = drive(
      player,
      setup.vehicle,
      input,
      segmentAt(this.track, player.position).curve,
      this.weather.grip,
      dt,
    );
    if (player.boosting && !previousBoost) this.boosts++;
    if (driftPoints > 0) this.announce(`DRIFT BANKED +${driftPoints}`);
    if (player.drifting) this.visuals.skid += player.speed * dt;
    const density =
      setup.objective === "distance"
        ? setup.track.density * Math.min(2.8, 1 + this.elapsed / 50)
        : 0;
    const finish = this.track.length * setup.laps;
    this.fleet.step(
      dt,
      player.position,
      player.x,
      player.speed,
      density,
      finish,
      this.elapsed,
      this.weather.grip,
    );
    for (const car of this.fleet.cars) {
      if (!car.active) continue;
      const dz = car.z - player.position;
      const dx = Math.abs(car.x - player.x);
      if (
        Math.abs(dz) < 5 &&
        dx < 0.26 &&
        impact(
          player,
          setup.vehicle,
          15 + Math.abs(player.speed - car.speed) * 0.25,
          Math.sign(player.x - car.x) || 1,
        )
      ) {
        this.collisions++;
        const separation = Math.sign(player.x - car.x) || 1;
        player.x = clamp(car.x + separation * 0.28, -1.05, 1.05);
        this.cleanTime = 0;
        this.visuals.spark = 0.45;
        this.announce("IMPACT");
        car.crossed = true;
      }
      if (
        !car.crossed &&
        dz < -5 &&
        car.z >= previousZ - 6.5 &&
        player.speed > car.speed + 5
      ) {
        car.crossed = true;
        this.overtakes++;
        player.boost = Math.min(setup.vehicle.nitro, player.boost + 4);
        if (dx >= 0.26 && dx < 0.54 && player.speed > 28) {
          this.nearMisses++;
          player.boost = Math.min(setup.vehicle.nitro, player.boost + 16);
          this.announce("NEAR MISS + NITRO");
        }
      }
    }
    if (
      Math.abs(player.x) > 1.33 &&
      player.speed > 24 &&
      impact(player, setup.vehicle, 12, -Math.sign(player.x))
    ) {
      this.collisions++;
      this.cleanTime = 0;
      this.visuals.spark = 0.45;
      this.announce("BARRIER IMPACT");
    }
    this.topSpeed = Math.max(this.topSpeed, player.speed);
    this.cleanTime += dt;
    this.highTime =
      player.speed > setup.vehicle.topSpeed * 0.85 ? this.highTime + dt : 0;
    if (this.cleanTime > 9) {
      this.cleanTime = 0;
      if (player.speed > 27)
        player.boost = Math.min(setup.vehicle.nitro, player.boost + 7);
    }
    if (this.highTime > 4) {
      this.highTime = 0;
      player.boost = Math.min(setup.vehicle.nitro, player.boost + 6);
    }
    if (setup.objective === "time") {
      this.ghostClock += dt;
      if (this.ghostClock >= GHOST_INTERVAL && this.samples.length < 3000) {
        this.ghostClock -= GHOST_INTERVAL;
        this.samples.push({
          x: player.x,
          z: wrap(player.position, this.track.length),
        });
      }
    }
    const sector = this.track.checkpoints[this.checkpoint] ?? this.track.length;
    const boundary = (this.lap - 1) * this.track.length + sector;
    if (player.position >= boundary) {
      this.checkpoints++;
      player.boost = Math.min(setup.vehicle.nitro, player.boost + 12);
      if (setup.objective === "time") this.timeBonus += 5;
      this.announce(
        setup.objective === "time" ? "CHECKPOINT +5 SEC" : "CHECKPOINT + NITRO",
      );
      if (sector === this.track.length) {
        if (!this.bestLap || this.lapTime < this.bestLap) {
          this.bestLap = this.lapTime;
          if (this.samples.length) this.bestSamples = this.samples;
        }
        this.samples = [];
        this.ghostClock = 0;
        this.lap++;
        this.lapTime = 0;
        this.checkpoint = 0;
      } else this.checkpoint++;
    }
    const multiplier = clamp(1 + (player.speed - 25) / 45, 1, 2.5);
    this.score +=
      (player.position - previousZ) * multiplier +
      (this.nearMisses * 250 +
        this.overtakes * 40 +
        player.driftBank * 0.45 -
        this.skillScore);
    this.skillScore =
      this.nearMisses * 250 + this.overtakes * 40 + player.driftBank * 0.45;
    if (player.health <= 0) this.finish(false);
    else if (
      (setup.objective === "race" || setup.objective === "time") &&
      player.position >= finish
    )
      this.finish(true);
    else if (setup.limit && this.remaining <= 0) {
      if (setup.objective === "drift" && player.driftChain > 0) {
        // The timer closes with the score already earned by recovered drifts.
        player.driftChain = 0;
      }
      this.finish(setup.objective === "drift");
    }
  }
  private skillScore = 0;
}
