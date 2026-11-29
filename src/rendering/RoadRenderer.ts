import { clamp, lerp, wrap } from "../core/math";
import { GHOST_INTERVAL, type Race } from "../core/Race";
import { factoryTrim, STARTER } from "../data/vehicles";
import {
  elevationAt,
  HALF_ROAD,
  SEGMENT,
  segmentAt,
  type Segment,
} from "../tracks/TrackGenerator";
import { carArt, polygon, skyline } from "./art";

export type Quality = "Auto" | "Low" | "Medium" | "High";
export interface VisualSettings {
  quality: Quality;
  effects: boolean;
  reduced: boolean;
  shake: boolean;
}
export const defaultsVisual: VisualSettings = {
  quality: "Auto",
  effects: true,
  reduced: false,
  shake: true,
};
type Point = {
  x: number;
  y: number;
  w: number;
  clip: number;
  center: number;
  z: number;
  segment: Segment;
};
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  kind: 0 | 1;
};
const rivalTrim = { ...factoryTrim(STARTER), glow: "#9d77ff" };
const ROUND_LIMITS: Record<
  Exclude<Quality, "Auto">,
  { dpr: number; view: number; particles: number }
> = {
  Low: { dpr: 1, view: 35, particles: 22 },
  Medium: { dpr: 1.35, view: 48, particles: 50 },
  High: { dpr: 1.75, view: 62, particles: 100 },
};

export class RoadRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly background = document.createElement("canvas");
  private cache = "";
  private readonly points: Point[] = [];
  private readonly rivalSprites = new Map<string, HTMLCanvasElement>();
  private readonly particles: Particle[] = Array.from({ length: 105 }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    kind: 0,
  }));
  private readonly skidMarks = Array.from({ length: 72 }, () => ({
    z: -Infinity,
    x: 0,
  }));
  private skidIndex = 0;
  private lastSkid = -Infinity;
  private lastRace?: Race;
  private time = 0;
  private cameraX = 0;
  private frameAverage = 1 / 60;
  settings = defaultsVisual;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Canvas 2D is unavailable.");
    this.ctx = context;
  }

  draw(race: Race, dt: number, menu = false): void {
    const { ctx, canvas } = this;
    if (this.lastRace !== race) {
      this.cameraX = 0;
      this.skidMarks.forEach((mark) => {
        mark.z = -Infinity;
      });
      this.particles.forEach((particle) => {
        particle.life = 0;
      });
      this.lastSkid = -Infinity;
      this.lastRace = race;
    }
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w < 1 || h < 1) return;
    if (dt > 0)
      this.frameAverage = lerp(this.frameAverage, Math.min(dt, 0.07), 0.014);
    const quality =
      this.settings.quality === "Auto"
        ? w < 780 || this.frameAverage > 0.028
          ? "Low"
          : "High"
        : this.settings.quality;
    const config = ROUND_LIMITS[quality];
    const dpr = Math.min(config.dpr, devicePixelRatio || 1);
    const bitmapW = Math.round(w * dpr);
    const bitmapH = Math.round(h * dpr);
    if (canvas.width !== bitmapW || canvas.height !== bitmapH) {
      canvas.width = bitmapW;
      canvas.height = bitmapH;
    }
    ctx.setTransform(bitmapW / w, 0, 0, bitmapH / h, 0, 0);
    this.time += dt;
    const { player, track, setup } = race;
    const visibility = race.weather.visibility;
    const weather = race.weather.active;
    const horizon = h * (w < h ? 0.42 : 0.45);
    const backgroundKey = `${w}/${h}/${track.spec.id}/${weather}`;
    if (this.cache !== backgroundKey) {
      this.cache = backgroundKey;
      this.background.width = w + 200;
      this.background.height = Math.ceil(horizon + 1);
      skyline(
        this.background.getContext("2d")!,
        w + 200,
        horizon + 1,
        track.spec,
        weather,
      );
    }
    const menuShift =
      menu && !this.settings.reduced ? Math.sin(this.time * 0.25) * 12 : 0;
    const z =
      player.position + (menu && !this.settings.reduced ? this.time * 7 : 0);
    const shake =
      this.settings.shake && !this.settings.reduced
        ? Math.sin(this.time * 72) * race.visuals.spark * 10
        : 0;
    const parallax = clamp(
      -player.x * 27 - segmentAt(track, z + 90).curve * 47 + menuShift,
      -95,
      95,
    );
    ctx.fillStyle = track.spec.ground;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(this.background, -100 + parallax, 0);
    if (track.spec.id === "coast") {
      const sea = ctx.createLinearGradient(0, horizon, 0, h);
      sea.addColorStop(0, "#32657b");
      sea.addColorStop(1, "#0b2a3e");
      ctx.fillStyle = sea;
      ctx.fillRect(0, horizon, w, h - horizon);
      ctx.fillStyle = "#a8edf32e";
      for (let i = 1; i < 29; i++) {
        const offset = this.settings.reduced ? 0 : this.time * (9 + (i % 4));
        ctx.fillRect(
          wrap(i * 111 + offset, w),
          horizon + (i * i * (h - horizon)) / 793,
          ((5 + (i % 8) * 5) * i) / 15,
          1 + i / 26,
        );
      }
    }
    if (
      this.settings.effects &&
      !this.settings.reduced &&
      menu &&
      track.spec.id === "downtown"
    ) {
      ctx.fillStyle = "#ccf6ff";
      ctx.fillRect(
        w * 0.05 + wrap(this.time * 23, w * 0.9),
        horizon * 0.5,
        6,
        1,
      );
    }

    const focal = Math.min(h * 0.94, w * 1.21);
    const cameraDistance = w < h ? 8.4 : 10.4;
    const cameraZ = z - cameraDistance;
    const cameraY = elevationAt(track, z) + (w < h ? 5.1 : 4.7);
    this.cameraX = lerp(this.cameraX, player.x, Math.min(1, dt * 7 + 0.045));
    const bias = (menu && w > 760 ? w * 0.13 : 0) + shake;
    const base = Math.floor(cameraZ / SEGMENT);
    const depth = Math.round(config.view * visibility);
    const points = this.points;
    let center = 0;
    let velocity = -segmentAt(track, cameraZ).curve * 2;
    const project = (worldZ: number, worldX: number, elevation: number) => {
      const scale = focal / Math.max(1, worldZ - cameraZ);
      return {
        x: w / 2 + bias + scale * (worldX - this.cameraX * HALF_ROAD),
        y: horizon + scale * (cameraY - elevation),
        w: HALF_ROAD * scale,
      };
    };
    let clip = h + 8;
    for (let i = 0; i <= depth; i++) {
      const worldZ = (base + i) * SEGMENT;
      const segment = segmentAt(track, worldZ);
      const nearZ = Math.max(cameraZ + 1, worldZ);
      const projected = project(nearZ, center, elevationAt(track, nearZ));
      const point = points[i] ?? (points[i] = {} as Point);
      Object.assign(point, projected, { clip, center, z: worldZ, segment });
      clip = Math.min(clip, projected.y);
      center += velocity;
      velocity = (velocity + segment.curve * 1.12) * 0.96;
    }
    const wet = race.weather.rain;
    for (let i = depth - 1; i >= 0; i--) {
      const a = points[i]!;
      const b = points[i + 1]!;
      if (b.y >= Math.min(a.y, a.clip) || a.y < horizon - h) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, Math.max(0, a.clip));
      ctx.clip();
      this.road(
        a,
        b,
        i + base,
        w,
        track.spec.accent,
        track.spec.asphalt,
        track.spec.lanes,
        wet,
        this.settings.effects,
      );
      if (b.segment.tunnel && (i + base) % 2 === 0) this.arch(b);
      ctx.restore();
    }
    const object = (worldZ: number, lateral: number) => {
      const index = Math.floor(worldZ / SEGMENT) - base;
      if (index < 0 || index >= depth || worldZ < cameraZ + 3) return;
      const a = points[index]!;
      const b = points[index + 1]!;
      const worldX =
        lerp(a.center, b.center, wrap(worldZ, SEGMENT) / SEGMENT) +
        lateral * HALF_ROAD;
      const point = project(worldZ, worldX, elevationAt(track, worldZ));
      if (point.y > h + 80 || point.y > a.clip + 3) return;
      return point;
    };
    if (!menu && this.settings.effects) {
      if (player.drifting && z - this.lastSkid > 5) {
        Object.assign(this.skidMarks[this.skidIndex]!, { z, x: player.x });
        this.skidIndex = (this.skidIndex + 1) % this.skidMarks.length;
        this.lastSkid = z;
      }
      ctx.fillStyle = "#0c0d186e";
      for (const mark of this.skidMarks) {
        if (z - mark.z > 130) continue;
        const p = object(mark.z, mark.x);
        if (!p) continue;
        for (const side of [-1, 1])
          ctx.fillRect(p.x + side * p.w * 0.1, p.y, p.w * 0.025, p.w * 0.065);
      }
    }
    const scenery = [];
    for (let i = 1; i < depth; i++) {
      const p = points[i]!;
      if (p.segment.prop || p.segment.gate)
        scenery.push({
          z: p.z,
          draw: () => {
            const gate = p.segment.gate;
            const point = object(
              p.z,
              gate
                ? 0
                : p.segment.side * (p.segment.prop === "tower" ? 1.86 : 1.44),
            );
            if (point)
              this.prop(
                point,
                p.segment,
                track.spec.accent,
                wrap(p.z, track.length) === 0,
              );
          },
        });
    }
    if (!menu) {
      for (const car of race.fleet.cars)
        if (
          car.active &&
          car.z > cameraZ + 4 &&
          car.z - cameraZ < depth * SEGMENT
        )
          scenery.push({
            z: car.z,
            draw: () => {
              const p = object(car.z, car.x);
              if (p)
                this.roadCar(
                  p.x,
                  p.y,
                  p.w * (car.rival ? 0.36 : 0.32),
                  car.style,
                  car.color,
                );
            },
          });
      const ghost = setup.ghost;
      const sample = ghost?.samples[Math.floor(race.lapTime / GHOST_INTERVAL)];
      if (sample && race.lapTime < (ghost?.time ?? 0)) {
        const ghostZ = (race.lap - 1) * track.length + sample.z;
        scenery.push({
          z: ghostZ,
          draw: () => {
            const p = object(ghostZ, sample.x);
            if (!p) return;
            ctx.globalAlpha = 0.34;
            carArt(ctx, p.x, p.y, p.w * 0.34, setup.vehicle.shape, setup.trim);
            ctx.globalAlpha = 1;
          },
        });
      }
    }
    scenery.sort((a, b) => b.z - a.z).forEach((entry) => entry.draw());

    const carX =
      w / 2 +
      bias +
      (player.x - this.cameraX) * Math.min(focal * 0.68, w * 0.51);
    const carY = menu
      ? h * 0.9
      : horizon + (focal / cameraDistance) * (cameraY - elevationAt(track, z));
    const size = menu
      ? Math.min(w * (w < 760 ? 0.43 : 0.3), h * 0.5)
      : Math.min(w * 0.37, h * 0.27);
    carArt(
      ctx,
      carX,
      carY,
      size,
      setup.vehicle.shape,
      setup.trim,
      player.angle,
      player.boosting,
      this.time,
    );
    this.atmosphere(race, dt, w, h, carX, carY, config.particles, menu);
  }

  private roadCar(
    x: number,
    y: number,
    width: number,
    shape: number,
    paint: string,
  ): void {
    const id = `${shape}:${paint}`;
    let sprite = this.rivalSprites.get(id);
    if (!sprite) {
      sprite = document.createElement("canvas");
      sprite.width = 220;
      sprite.height = 126;
      carArt(sprite.getContext("2d")!, 110, 102, 200, shape, {
        ...rivalTrim,
        paint,
      });
      this.rivalSprites.set(id, sprite);
    }
    const scale = width / 200;
    this.ctx.drawImage(
      sprite,
      x - 110 * scale,
      y - 102 * scale,
      220 * scale,
      126 * scale,
    );
  }

  private road(
    a: Point,
    b: Point,
    index: number,
    width: number,
    accent: string,
    asphalt: string,
    lanes: number,
    wet: number,
    effects: boolean,
  ): void {
    const ctx = this.ctx;
    const stripe = wrap(index, 4) < 2;
    if (b.segment.tunnel) {
      ctx.fillStyle = stripe ? "#101627" : "#151a2a";
      ctx.fillRect(0, b.y, width, a.y - b.y + 1);
    } else if (stripe) {
      ctx.fillStyle = "#00000012";
      ctx.fillRect(0, b.y, width, a.y - b.y + 1);
    }
    const band = (left: number, right: number, color: string) =>
      polygon(
        ctx,
        color,
        a.x + a.w * left,
        a.y + 1,
        b.x + b.w * left,
        b.y,
        b.x + b.w * right,
        b.y,
        a.x + a.w * right,
        a.y + 1,
      );
    band(-1.15, 1.15, stripe ? "#11162a" : "#17152c");
    band(-1, 1, asphalt);
    if (stripe) band(-0.997, 0.997, "#ffffff09");
    for (const side of [-1, 1]) {
      const edge = side * 1.03;
      if (effects) band(edge - 0.065, edge + 0.065, accent + "24");
      band(edge - 0.019, edge + 0.019, stripe ? accent : "#a67bc6");
      if (wet > 0.015 && effects)
        band(
          side * 0.85 - 0.095,
          side * 0.85 + 0.095,
          accent +
            Math.round(wet * (stripe ? 57 : 24))
              .toString(16)
              .padStart(2, "0"),
        );
    }
    if (stripe)
      for (let i = 1; i < lanes; i++) {
        const x = -1 + (i * 2) / lanes;
        band(x - 0.012, x + 0.012, wet ? "#d0d9e6b0" : "#c3cee5a0");
      }
    if (b.segment.gate)
      for (let i = 0; i < 12; i++) {
        const left = -1 + i / 6;
        const right = left + 1 / 6;
        polygon(
          ctx,
          i % 2 ? "#22243a" : "#d9f6ff",
          lerp(b.x + b.w * left, a.x + a.w * left, 0.15),
          lerp(b.y, a.y, 0.15),
          b.x + b.w * left,
          b.y,
          b.x + b.w * right,
          b.y,
          lerp(b.x + b.w * right, a.x + a.w * right, 0.15),
          lerp(b.y, a.y, 0.15),
        );
      }
  }

  private arch(p: Point): void {
    const c = this.ctx;
    const { x, y, w } = p;
    const top = y - w * 1.25;
    polygon(
      c,
      "#242b43",
      x - w * 1.5,
      y,
      x - w * 1.5,
      top,
      x + w * 1.5,
      top,
      x + w * 1.5,
      y,
      x + w * 1.24,
      y,
      x + w * 1.24,
      top + w * 0.25,
      x - w * 1.24,
      top + w * 0.25,
      x - w * 1.24,
      y,
    );
    c.fillStyle = "#79eeff";
    c.fillRect(x - w * 0.7, top + w * 0.15, w * 1.4, w * 0.035);
  }

  private prop(
    p: { x: number; y: number; w: number },
    segment: Segment,
    accent: string,
    start: boolean,
  ): void {
    const c = this.ctx;
    const { x, y, w } = p;
    if (w < 2 || w > 320) return;
    if (segment.gate) {
      c.fillStyle = "#252841";
      for (const side of [-1, 1])
        c.fillRect(
          x + side * w * 1.1 - w * 0.025,
          y - w * 0.85,
          w * 0.08,
          w * 0.85,
        );
      c.fillStyle = "#15182c";
      c.fillRect(x - w * 1.16, y - w * 0.89, w * 2.32, w * 0.2);
      c.fillStyle = start ? "#00e5ff" : accent;
      c.fillRect(x - w * 1.16, y - w * 0.71, w * 2.32, w * 0.024);
      if (w > 24) {
        c.textAlign = "center";
        c.font = `bold ${w * 0.12}px monospace`;
        c.fillText(start ? "MIDNIGHT RACER" : "CHECKPOINT", x, y - w * 0.75);
      }
      return;
    }
    const side = segment.side;
    if (segment.prop === "palm") {
      polygon(
        c,
        "#34243b",
        x - w * 0.07,
        y,
        x - w * 0.2,
        y - w * 1.05,
        x - w * 0.13,
        y - w * 1.05,
        x + w * 0.03,
        y,
      );
      for (let i = -2; i <= 2; i++)
        polygon(
          c,
          "#262642",
          x - w * 0.16,
          y - w * 1.06,
          x + i * w * 0.21,
          y - w * (1.35 - Math.abs(i) * 0.08),
          x + i * w * 0.26,
          y - w * (1.06 - Math.abs(i) * 0.1),
        );
    } else if (segment.prop === "pine") {
      for (let i = 0; i < 3; i++)
        polygon(
          c,
          i === 2 ? "#638888" : "#30475c",
          x - w * (0.42 - i * 0.08),
          y - i * w * 0.28,
          x,
          y - (0.63 + i * 0.26) * w,
          x + w * (0.42 - i * 0.08),
          y - i * w * 0.28,
        );
    } else if (segment.prop === "sign") {
      c.fillStyle = "#2b3451";
      c.fillRect(x - w * 0.04, y - w * 0.94, w * 0.075, w * 0.94);
      c.fillStyle = accent;
      c.fillRect(x - w * 0.43, y - w * 0.99, w * 0.86, w * 0.31);
      c.fillStyle = "#151328";
      c.fillRect(x - w * 0.4, y - w * 0.966, w * 0.8, w * 0.26);
      if (w > 26) {
        c.fillStyle = "#e9f7ff";
        c.textAlign = "center";
        c.font = `bold ${w * 0.11}px monospace`;
        c.fillText("NIGHT SHIFT", x, y - w * 0.79);
      }
    } else if (segment.prop === "rail") {
      c.fillStyle = "#a6cbd2";
      c.fillRect(x - w * 0.21, y - w * 0.22, w * 0.42, w * 0.05);
      c.fillRect(x - w * 0.02, y - w * 0.22, w * 0.04, w * 0.22);
    } else {
      const tall =
        segment.prop === "tower" || segment.prop === "pylon" ? 1.48 : 0.88;
      const top = y - w * tall;
      c.fillStyle = "#47536e";
      c.fillRect(x - w * 0.025, top, w * 0.05, tall * w);
      if (segment.prop === "pylon")
        c.fillRect(x - w * 0.27, top + w * 0.22, w * 0.54, w * 0.045);
      if (segment.prop === "tower")
        c.fillRect(x - w * 0.23, top, w * 0.46, w * 0.2);
      c.fillStyle = accent + "43";
      c.fillRect(
        x - side * w * 0.29 - w * 0.045,
        top - w * 0.06,
        w * 0.38,
        w * 0.15,
      );
      c.fillStyle = "#dffcff";
      c.fillRect(x - side * w * 0.29, top, w * 0.28, w * 0.048);
    }
  }

  private atmosphere(
    race: Race,
    dt: number,
    w: number,
    h: number,
    x: number,
    y: number,
    budget: number,
    menu: boolean,
  ): void {
    const { ctx, settings, time } = this;
    const weather = race.weather.active;
    if (race.weather.haze > 0.03) {
      const fog = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.74);
      fog.addColorStop(0, `rgba(132,152,173,${race.weather.haze * 0.7})`);
      fog.addColorStop(1, "#8498ad00");
      ctx.fillStyle = fog;
      ctx.fillRect(0, h * 0.38, w, h * 0.36);
    }
    if (!settings.effects || settings.reduced) return;
    const rain = race.weather.rain > 0.03;
    if (rain || weather === "snow" || race.player.boosting) {
      ctx.strokeStyle = rain ? "#92bfff45" : "#e4f7ff59";
      ctx.fillStyle = "#deefff80";
      ctx.beginPath();
      for (
        let i = 0;
        i < (rain ? Math.ceil(budget * race.weather.rain) : budget);
        i++
      ) {
        const px = wrap(i * 137.67 + time * (weather === "snow" ? 25 : -73), w);
        const py = wrap(
          i * 89.74 + time * (weather === "snow" ? 66 : 600 + (i % 9) * 19),
          h,
        );
        if (weather === "snow")
          ctx.fillRect(px, py, 1.5 + (i % 3), 1.5 + (i % 3));
        else {
          ctx.moveTo(px, py);
          ctx.lineTo(px - 6, py + (rain ? 17 : 26));
        }
      }
      ctx.stroke();
    }
    if (weather === "storm" && time % 17 > 16.87) {
      ctx.fillStyle = "#c7dcff20";
      ctx.fillRect(0, 0, w, h);
    }
    if (menu) return;
    if (race.player.boosting) {
      for (const side of [-1, 1]) {
        const tail = ctx.createLinearGradient(x, y, x, y + h * 0.24);
        tail.addColorStop(0, "#9665ff70");
        tail.addColorStop(1, "#00e5ff00");
        polygon(
          ctx,
          tail,
          x + side * 24 - 4,
          y,
          x + side * 24 + 5,
          y,
          x + side * 66,
          y + h * 0.24,
          x + side * 54,
          y + h * 0.24,
        );
      }
    }
    if (dt > 0 && (race.player.drifting || race.visuals.spark > 0.27)) {
      const kind = race.visuals.spark > 0.27 ? 1 : 0;
      for (let i = 0; i < (kind ? 3 : 2); i++) {
        const p = this.particles.find((item) => item.life <= 0);
        if (p)
          Object.assign(p, {
            x: x + (i - 0.5) * 38,
            y: y - 9,
            vx: (Math.random() - 0.5) * 210,
            vy: kind ? -80 * Math.random() : 27,
            life: 0.25 + Math.random() * 0.4,
            kind,
          });
      }
    }
    for (const p of this.particles)
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.kind ? "#ff9f55" : "#c1bddc44";
        const size = p.kind ? 3 : 14 * (1 - p.life);
        ctx.fillRect(p.x, p.y, size, size);
      }
    ctx.globalAlpha = 1;
  }
}
