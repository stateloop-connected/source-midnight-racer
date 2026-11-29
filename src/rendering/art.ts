import { seeded } from "../core/math";
import type { TrackSpec, Weather } from "../data/tracks";
import type { Cosmetics } from "../data/vehicles";

type Context = CanvasRenderingContext2D;

export function polygon(
  ctx: Context,
  color: string | CanvasGradient,
  ...points: number[]
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2)
    ctx.lineTo(points[i]!, points[i + 1]!);
  ctx.closePath();
  ctx.fill();
}

export function skyline(
  ctx: Context,
  width: number,
  height: number,
  track: TrackSpec,
  weather: Weather,
): void {
  const random = seeded(track.seed);
  const desert = track.id === "sunset";
  const industrial = track.id === "storm";
  const coast = track.id === "coast";
  const mountain = track.id === "alpine";
  const base = height * 0.91;
  const sunset = weather === "sunset";
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, track.sky);
  sky.addColorStop(0.62, track.sky);
  sky.addColorStop(1, sunset ? "#ea575c" : track.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 115; i++) {
    ctx.fillStyle = random() > 0.8 ? "#8baed0" : "#ffffff40";
    const size = random() > 0.91 ? 2 : 1;
    ctx.fillRect(random() * width, random() * base * 0.77, size, size);
  }
  const sunX = width * (desert ? 0.51 : 0.74);
  const sunY = base * (desert ? 0.66 : 0.46);
  const radius = Math.min(height * (desert ? 0.23 : 0.12), width * 0.16);
  const halo = ctx.createRadialGradient(
    sunX,
    sunY,
    0,
    sunX,
    sunY,
    radius * 2.85,
  );
  halo.addColorStop(0, sunset ? "#ff995ca6" : "#a79bff44");
  halo.addColorStop(1, "#ffffff00");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - radius * 3, sunY - radius * 3, radius * 6, radius * 6);
  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, radius, 0, 2 * Math.PI);
  ctx.clip();
  const disk = ctx.createLinearGradient(0, sunY - radius, 0, sunY + radius);
  disk.addColorStop(0, sunset ? "#fff1ac" : "#e3defc");
  disk.addColorStop(1, sunset ? "#ff448c" : "#a988dd");
  ctx.fillStyle = disk;
  ctx.fillRect(sunX - radius, sunY - radius, radius * 2, radius * 2);
  if (sunset)
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = track.horizon;
      ctx.fillRect(
        sunX - radius,
        sunY + i * radius * 0.15,
        radius * 2,
        1 + i * 0.7,
      );
    }
  ctx.restore();
  if (desert || mountain || coast) {
    for (let layer = 0; layer < 2; layer++) {
      for (let i = -1; i < 14; i++) {
        const x = (i / 12) * width;
        const size = width * (0.09 + random() * 0.12);
        const peak =
          base -
          height * ((mountain ? 0.29 : 0.13) + random() * 0.2) +
          layer * 16;
        const color = layer ? "#191d38" : track.horizon;
        polygon(ctx, color, x - size, height, x, peak, x + size, height);
        if (mountain)
          polygon(
            ctx,
            layer ? "#55708d" : "#99b5cc",
            x - size * 0.41,
            peak + (height - peak) * 0.4,
            x,
            peak,
            x + size * 0.35,
            peak + (height - peak) * 0.35,
            x + 5,
            peak + (height - peak) * 0.23,
            x - 5,
            peak + (height - peak) * 0.33,
          );
      }
    }
  } else {
    for (let layer = 0; layer < 2; layer++) {
      let x = -15;
      while (x < width) {
        const wide = 12 + random() * (industrial ? 90 : 55);
        const tall =
          (0.11 + random() ** 1.6 * (industrial ? 0.33 : 0.55)) *
          height *
          (layer ? 1 : 0.61);
        // Leave a gap around the vanishing point to silhouette the distant road.
        const spread = Math.abs((x + wide / 2) / width - 0.5);
        const y = height - tall * Math.min(1, 0.3 + spread * 5);
        ctx.fillStyle = layer ? "#101229" : "#242144";
        ctx.fillRect(x, y, wide, height - y);
        if (layer && random() > 0.42) {
          ctx.fillRect(
            x + wide * 0.33,
            y - tall * 0.13,
            wide * 0.34,
            tall * 0.14,
          );
          ctx.fillStyle = random() > 0.5 ? track.accent : "#66e4fa";
          ctx.fillRect(x + wide * 0.48, y - tall * 0.19, 1.5, tall * 0.06);
        }
        if (layer) {
          const neon = random() > 0.51 ? "#4bd9fc" : "#fa59af";
          for (let column = x + 5; column < x + wide - 3; column += 7) {
            for (let row = y + 7; row < height - 6; row += 9) {
              const lit = random();
              if (lit < 0.23) continue;
              ctx.globalAlpha = lit > 0.87 ? 0.76 : 0.2;
              ctx.fillStyle = neon;
              ctx.fillRect(column, row, 2.5, 3.5);
            }
          }
          ctx.globalAlpha = 1;
          if (random() > 0.64) {
            ctx.fillStyle = track.accent;
            ctx.fillRect(x + 1, y + 1, 1.7, Math.min(tall * 0.68, height - y));
          }
        }
        x += wide + 2 + random() * 7;
      }
    }
  }
}

const EXHAUST = { violet: "#bb83ff", cyan: "#54f7ff", amber: "#ff914e" };
export function carArt(
  ctx: Context,
  x: number,
  y: number,
  width: number,
  shape: number,
  trim: Cosmetics,
  angle = 0,
  boost = false,
  pulse = 0,
): void {
  const profile = shape % 8;
  const high = [0, 2, 0, 3, -3, 1, -1, 4][profile]!;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 100, width / 100);
  ctx.rotate(angle * 0.08);
  const glow = ctx.createRadialGradient(0, -2, 1, 0, -2, 49);
  glow.addColorStop(0, trim.glow + "bd");
  glow.addColorStop(1, trim.glow + "00");
  ctx.save();
  ctx.scale(1, 0.25);
  ctx.fillStyle = glow;
  ctx.fillRect(-53, -53, 106, 106);
  ctx.restore();
  ctx.fillStyle = "#050610";
  ctx.fillRect(-43, -22, 14, 24);
  ctx.fillRect(29, -22, 14, 24);
  const rims = trim.wheels === "mesh" ? 5 : trim.wheels === "turbine" ? 3 : 1;
  ctx.fillStyle = "#8293ad";
  for (let i = 0; i < rims; i++) {
    ctx.fillRect(-40, -2 - i * 2.2, 7, 0.9);
    ctx.fillRect(33, -2 - i * 2.2, 7, 0.9);
  }
  polygon(
    ctx,
    trim.paint,
    -48,
    -13,
    -46,
    -26,
    -32,
    -32,
    -23,
    -46 - high,
    23,
    -46 - high,
    34,
    -32,
    46,
    -26,
    48,
    -13,
    41,
    -7,
    -41,
    -7,
  );
  polygon(ctx, "#253653", -28, -31, -20, -43 - high, 20, -43 - high, 28, -31);
  polygon(ctx, "#0b1224", -25, -32, -18, -40 - high, 18, -40 - high, 24, -32);
  polygon(ctx, "#93d8f890", -16, -40 - high, -4, -40 - high, 10, -33, 3, -33);
  polygon(ctx, "#0a0b17", -44, -22, 44, -22, 41, -11, -41, -11);
  polygon(
    ctx,
    "#ffffff48",
    -45,
    -26,
    -28,
    -31,
    28,
    -31,
    45,
    -26,
    27,
    -24,
    -27,
    -24,
  );
  if ([2, 3, 6, 7].includes(profile)) {
    ctx.fillStyle = "#12152b";
    ctx.fillRect(-34, -34 - high, 68, 2.6);
    ctx.fillRect(-27, -34 - high, 2, 8 + high);
    ctx.fillRect(25, -34 - high, 2, 8 + high);
  }
  if (trim.decal === "stripe")
    polygon(ctx, "#f5f7ff", -6, -31, 1, -31, 2, -24, -7, -24);
  if (trim.decal === "chevron")
    polygon(
      ctx,
      "#f5f7ff",
      -22,
      -28,
      0,
      -25,
      22,
      -28,
      14,
      -24,
      0,
      -23,
      -14,
      -24,
    );
  ctx.fillStyle = "#fa245b";
  const tail = profile % 3;
  if (tail === 0) {
    ctx.fillRect(-40, -21, 28, 4);
    ctx.fillRect(12, -21, 28, 4);
  } else {
    for (const sign of [-1, 1])
      for (let i = 0; i < (tail === 1 ? 3 : 2); i++)
        ctx.fillRect(sign * (17 + 9 * i) - 3, -22, 6, tail === 1 ? 4 : 6);
  }
  ctx.fillStyle = "#ffafba";
  ctx.fillRect(-39, -20.5, 13, 0.85);
  ctx.fillRect(26, -20.5, 13, 0.85);
  polygon(ctx, "#1d2940", -13, -17, 13, -17, 10, -10, -10, -10);
  ctx.fillStyle = "#ffd678";
  ctx.fillRect(-6, -16, 12, 3.3);
  ctx.fillStyle = "#080a14";
  ctx.fillRect(-25, -10, 11, 4);
  ctx.fillRect(14, -10, 11, 4);
  if (boost)
    for (const side of [-1, 1]) {
      const ex = side * 20;
      const length = 16 + Math.sin(pulse * 78 + side) * 5;
      polygon(
        ctx,
        EXHAUST[trim.exhaust],
        ex - 5,
        -7,
        ex + 5,
        -7,
        ex + 3,
        3,
        ex,
        length,
        ex - 3,
        3,
      );
      polygon(ctx, "#f7ffff", ex - 2.3, -7, ex + 2.3, -7, ex, length * 0.55);
    }
  ctx.restore();
}
