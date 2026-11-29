import { lerp, seeded, wrap } from "../core/math";
import type { TrackSpec } from "../data/tracks";

export const SEGMENT = 24;
export const HALF_ROAD = 7;
export type Prop =
  "lamp" | "sign" | "palm" | "pine" | "tower" | "rail" | "pylon";

export interface Segment {
  curve: number;
  elevation: number;
  prop?: Prop;
  side: number;
  gate: boolean;
  tunnel: boolean;
}
export interface Track {
  spec: TrackSpec;
  length: number;
  segments: Segment[];
  checkpoints: number[];
}

export function generateTrack(spec: TrackSpec, seed = spec.seed): Track {
  const random = seeded(seed);
  const twist = random() * Math.PI * 2;
  const phase = random() * Math.PI * 2;
  const checkpointSegments = [
    0,
    ...[0.25, 0.5, 0.75].map((part) => Math.round(spec.segments * part)),
  ];
  const segments: Segment[] = [];
  for (let index = 0; index < spec.segments; index++) {
    const t = index / spec.segments;
    const angle = t * Math.PI * 2;
    const startStraight = Math.min(1, Math.min(t, 1 - t) * 12);
    const curve =
      (Math.sin(angle * 3 + twist) * 0.54 +
        Math.sin(angle * 6 + phase) * 0.22) *
      spec.curves *
      startStraight;
    const elevation =
      (Math.sin(angle * 2 + phase) * 24 + Math.sin(angle * 4 + twist) * 5) *
      spec.hills;
    const side = random() > 0.5 ? 1 : -1;
    let prop: Prop | undefined;
    if (index % 4 === 1) {
      if (spec.id === "sunset") prop = "palm";
      else if (spec.id === "alpine") prop = "pine";
      else if (spec.id === "coast") prop = index % 12 === 1 ? "pylon" : "rail";
      else if (spec.id === "storm") prop = "tower";
      else prop = "lamp";
    }
    if (index % 15 === 6) prop = "sign";
    segments.push({
      curve,
      elevation,
      side,
      prop,
      gate: checkpointSegments.includes(index),
      tunnel:
        spec.id === "express" &&
        ((index >= 32 && index < 47) || (index >= 92 && index < 107)),
    });
  }
  return {
    spec,
    length: spec.segments * SEGMENT,
    segments,
    checkpoints: checkpointSegments.slice(1).map((i) => i * SEGMENT),
  };
}

export function segmentAt(track: Track, position: number): Segment {
  return track.segments[
    wrap(Math.floor(position / SEGMENT), track.segments.length)
  ]!;
}

export function elevationAt(track: Track, position: number): number {
  return lerp(
    segmentAt(track, position).elevation,
    segmentAt(track, position + SEGMENT).elevation,
    wrap(position, SEGMENT) / SEGMENT,
  );
}
