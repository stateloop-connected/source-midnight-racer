import { clamp, lerp } from "../core/math";
import { WEATHER, type Weather } from "../data/tracks";

const CHANGE_PERIOD = 54;
const FADE = 12;
const nextConditions: Record<Weather, Weather> = {
  clear: "fog",
  sunset: "clear",
  rain: "clear",
  fog: "rain",
  storm: "rain",
  snow: "snow",
};
const rainAmount = (weather: Weather) =>
  weather === "storm" ? 1 : weather === "rain" ? 0.72 : 0;
export class WeatherSystem {
  private from: Weather;
  private to: Weather;
  private start = CHANGE_PERIOD;
  private mix = 0;

  constructor(
    initial: Weather,
    private readonly dynamic: boolean,
  ) {
    this.from = initial;
    this.to = dynamic ? nextConditions[initial] : initial;
  }

  step(elapsed: number): void {
    if (!this.dynamic) return;
    if (elapsed >= this.start + FADE) {
      this.from = this.to;
      this.to = nextConditions[this.to];
      this.start += CHANGE_PERIOD;
    }
    const linear = clamp((elapsed - this.start) / FADE, 0, 1);
    this.mix = linear * linear * (3 - 2 * linear);
  }

  get active(): Weather {
    return this.mix >= 0.5 ? this.to : this.from;
  }
  get grip(): number {
    return lerp(WEATHER[this.from].grip, WEATHER[this.to].grip, this.mix);
  }
  get visibility(): number {
    return lerp(
      WEATHER[this.from].visibility,
      WEATHER[this.to].visibility,
      this.mix,
    );
  }
  get rain(): number {
    return lerp(rainAmount(this.from), rainAmount(this.to), this.mix);
  }
  get haze(): number {
    return lerp(
      1 - WEATHER[this.from].visibility,
      1 - WEATHER[this.to].visibility,
      this.mix,
    );
  }
}
