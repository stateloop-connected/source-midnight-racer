import type { Race } from "../core/Race";
import { WEATHER } from "../data/tracks";
import { baseCredits } from "../systems/ProgressionSystem";
import type { InputManager } from "../systems/InputManager";

const formatTime = (seconds: number) => {
  const tenths = Math.round(seconds * 10);
  return `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, "0")}`;
};
export { formatTime };

export class HUD {
  private root?: HTMLElement;
  private last = -Infinity;
  private readonly values = new Map<string, HTMLElement>();

  mount(
    root: HTMLElement,
    input: InputManager,
    pause: () => void,
    race: Race,
  ): void {
    this.root = root;
    this.last = -Infinity;
    const isRace = race.setup.objective === "race";
    const endless = race.setup.objective === "distance";
    const time = race.setup.objective === "time";
    root.innerHTML = `
      <div class="race-top">
        <div class="telemetry primary-hud"><span class="eyebrow">${isRace ? "POSITION" : endless ? "SCORE" : time ? "LAP TIME" : "DRIFT SCORE"}</span><strong data-hud="main">–</strong><small data-hud="secondary"></small></div>
        <div class="race-course"><span class="eyebrow" data-hud="weather"></span><strong data-hud="track"></strong><div class="progress" role="progressbar" aria-label="Lap progress" aria-valuemin="0" aria-valuemax="100"><i data-hud="progress"></i></div></div>
        <button class="pause-button" type="button" aria-label="Pause race"><span aria-hidden="true"></span></button>
      </div>
      <div class="race-callout" data-hud="callout"></div>
      <div class="race-bottom">
        <div class="telemetry status-hud">
          <div class="meter-title"><span>INTEGRITY</span><b data-hud="health-value"></b></div>
          <div class="progress health"><i data-hud="health"></i></div>
          <div class="meter-title"><span>NITRO</span><b data-hud="nitro-value"></b></div>
          <div class="progress"><i data-hud="nitro"></i></div><small class="estimated" data-hud="credits"></small>
        </div>
        <div class="telemetry speed-hud">
          <div class="speed-row"><strong data-hud="speed" aria-label="Speed in kilometers per hour">000</strong><span>KM/H</span></div>
          <div class="progress rpm" aria-label="Engine RPM"><i data-hud="rpm"></i></div>
          <small data-hud="gear">GEAR 1</small>
        </div>
      </div>
      <div class="touch" aria-label="Touch driving controls">
        <div><button data-drive="left" aria-label="Steer left">◀</button><button data-drive="right" aria-label="Steer right">▶</button></div>
        <div><button data-drive="drift" aria-label="Drift">DRIFT</button><button data-drive="nitro" aria-label="Nitro">N₂O</button><button data-drive="brake" aria-label="Brake">BRK</button><button data-drive="throttle" aria-label="Accelerate">▲</button></div>
      </div>`;
    this.values.clear();
    for (const node of root.querySelectorAll<HTMLElement>("[data-hud]"))
      this.values.set(node.dataset.hud!, node);
    for (const button of root.querySelectorAll<HTMLButtonElement>(
      "[data-drive]",
    ))
      input.bind(
        button,
        button.dataset.drive as Parameters<InputManager["bind"]>[1],
      );
    root.querySelector("button.pause-button")?.addEventListener("click", pause);
    this.set("track", race.setup.track.name);
    this.update(race, true);
  }

  private set(key: string, value: string): void {
    const item = this.values.get(key);
    if (item && item.textContent !== value) item.textContent = value;
  }

  private meter(key: string, value: number): void {
    const item = this.values.get(key);
    if (!item) return;
    const percentage = Math.max(0, Math.min(100, Math.round(value)));
    item.style.width = `${percentage}%`;
    if (key === "progress")
      item.parentElement?.setAttribute("aria-valuenow", String(percentage));
  }

  update(race: Race, force = false): void {
    if (!this.root) return;
    const clock = race.elapsed + 3 - race.countdown;
    if (!force && clock < this.last + 0.052) return;
    this.last = clock;
    const { player, setup } = race;
    this.set("weather", WEATHER[race.weather.active].name.toUpperCase());
    const speed = Math.round(player.speed * 3.6);
    this.set("speed", String(speed).padStart(3, "0"));
    const gear = Math.min(6, 1 + Math.floor(speed / 48));
    const credits = baseCredits(
      player.position,
      player.driftBank,
      race.nearMisses,
      race.overtakes,
    );
    this.set("credits", credits ? `EST. +${credits} CR` : "");
    this.set("gear", player.boosting ? "NITRO ACTIVE" : `GEAR ${gear}`);
    this.meter("rpm", speed ? 25 + (speed % 48) * 1.54 : 11);
    this.meter("health", player.health);
    this.meter("nitro", (player.boost / setup.vehicle.nitro) * 100);
    this.set("health-value", `${Math.ceil(player.health)}%`);
    this.set(
      "nitro-value",
      `${Math.floor((player.boost / setup.vehicle.nitro) * 100)}%`,
    );
    this.meter(
      "progress",
      ((player.position % race.track.length) / race.track.length) * 100,
    );
    if (setup.objective === "race") {
      this.set(
        "main",
        `${race.fleet.position(player.position)} / ${setup.rivals + 1}`,
      );
      this.set(
        "secondary",
        `LAP ${Math.min(race.lap, setup.laps)} / ${setup.laps}  ·  ${formatTime(race.elapsed)}`,
      );
    } else if (setup.objective === "time") {
      this.set("main", formatTime(race.lapTime));
      this.set(
        "secondary",
        `LEFT ${formatTime(race.remaining)}  ·  CP ${race.checkpoints}`,
      );
    } else if (setup.objective === "drift") {
      this.set("main", player.driftBank.toLocaleString());
      this.set(
        "secondary",
        `LEFT ${formatTime(race.remaining)}  ·  ×${player.combo.toFixed(2)}`,
      );
    } else {
      this.set("main", Math.floor(race.score).toLocaleString());
      this.set(
        "secondary",
        `${(player.position / 1_000).toFixed(2)} KM  ·  ${race.nearMisses} NEAR MISSES`,
      );
    }
    const flash = player.drifting
      ? `DRIFT +${Math.floor(player.driftChain * player.combo)}`
      : race.messageTime > 0
        ? race.message
        : "";
    this.set(
      "callout",
      race.countdown > 0 ? String(Math.ceil(race.countdown)) : flash,
    );
  }
}
