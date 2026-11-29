import { GameLoop } from "../core/GameLoop";
import { createSetup } from "../core/ModeFactory";
import { Race } from "../core/Race";
import type { Difficulty, Mode, RaceSetup } from "../core/RaceTypes";
import { CAREER } from "../data/career";
import { trackById, WEATHER, type Weather } from "../data/tracks";
import { PARTS, type Part } from "../data/upgrades";
import {
  factoryTrim,
  vehicleById,
  VEHICLES,
  type Cosmetics,
} from "../data/vehicles";
import { RoadRenderer } from "../rendering/RoadRenderer";
import { AudioManager } from "../systems/AudioManager";
import { dailyChallenge } from "../systems/ChallengeSystem";
import {
  DEFAULT_KEYS,
  InputManager,
  type Action,
} from "../systems/InputManager";
import {
  award,
  claimAchievements,
  effectiveVehicle,
  eligibleVehicle,
  eventOpen,
  installUpgrade,
  ownedVehicles,
  playerLevel,
  purchase,
  type Payout,
} from "../systems/ProgressionSystem";
import type { Settings } from "../systems/Profile";
import { browserStorage, SaveManager } from "../systems/SaveManager";
import { garageScreen, paintGarage } from "./garage";
import { HUD } from "./HUD";
import {
  careerScreen,
  playScreen,
  resultsScreen,
  setupPreview,
  setupScreen,
} from "./modes";
import {
  ACTION_NAMES,
  achievementScreen,
  creditsScreen,
  dailyScreen,
  helpScreen,
  recordsScreen,
  settingsScreen,
} from "./profileViews";
import { button } from "./view";

type Screen =
  | "home"
  | "play"
  | "setup"
  | "career"
  | "garage"
  | "race"
  | "pause"
  | "results"
  | "settings"
  | "achievements"
  | "records"
  | "daily"
  | "help"
  | "credits";
const MENU_SCREENS: Screen[] = [
  "home",
  "play",
  "career",
  "garage",
  "settings",
  "achievements",
  "records",
  "daily",
  "help",
  "credits",
];

export class App {
  private readonly renderer: RoadRenderer;
  private readonly loop: GameLoop;
  private readonly input: InputManager;
  private readonly hud = new HUD();
  private readonly audio = new AudioManager();
  private readonly dialog =
    document.querySelector<HTMLDialogElement>("#confirm-dialog")!;
  private readonly demo = new Race(createSetup("quick"));
  private readonly saves = new SaveManager(browserStorage());
  private race?: Race;
  private payout?: Payout;
  private screen: Screen = "home";
  private mode: Exclude<Mode, "career"> = "quick";
  private daily?: string;
  private garageCar = this.saves.profile.selected;
  private settingsFromPause = false;
  private capturing?: Action;
  private toastTimer?: number;

  constructor(
    private readonly ui: HTMLElement,
    canvas: HTMLCanvasElement,
  ) {
    this.renderer = new RoadRenderer(canvas);
    this.input = new InputManager(
      (action) => {
        if (action === "pause") this.pause();
        if (action === "restart") this.confirmRestart();
        if (action === "mute") {
          this.saves.profile.settings.mute = !this.saves.profile.settings.mute;
          this.save();
          this.notify(
            this.saves.profile.settings.mute ? "Audio muted" : "Audio active",
          );
        }
      },
      () => this.pause(),
    );
    this.loop = new GameLoop(
      (dt) => this.update(dt),
      (dt) => {
        this.renderer.draw(
          this.race ?? this.demo,
          this.race?.paused ? 0 : dt,
          !this.race,
        );
        this.audio.update(this.race);
      },
    );
    this.ui.addEventListener("click", (event) => {
      const action = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "[data-action]",
      )?.dataset.action;
      if (action) {
        this.audio.unlock("navigate");
        this.act(action);
      }
    });
    this.ui.addEventListener("submit", (event) => {
      const form = event.target;
      if (form instanceof HTMLFormElement && form.id === "race-setup") {
        event.preventDefault();
        this.start(this.setupFromForm(form));
      }
    });
    this.ui.addEventListener("input", (event) => {
      const el = event.target as HTMLInputElement;
      if (el.dataset.setting && el.type === "range")
        this.changeSetting(el, false);
      if (el.type === "color" && el.dataset.trim) this.changeTrim(el, false);
    });
    this.ui.addEventListener("change", (event) => {
      const el = event.target as HTMLInputElement;
      if (el.dataset.setting) this.changeSetting(el, true);
      if (el.dataset.trim) this.changeTrim(el, true);
      if (el.id === "save-import" && el.files?.[0])
        void this.importFile(el.files[0]);
      if (el.closest("#race-setup")) this.refreshSetup();
    });
    window.addEventListener("keydown", (event) => this.handleMenuKey(event));
    document.addEventListener("visibilitychange", () => {
      this.loop.reset();
      this.audio.visibility(document.hidden);
    });
    window.addEventListener("pagehide", () => this.saves.save());
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
      "change",
      () => this.applySettings(),
    );
    this.applySettings();
    this.show("home");
    if (this.saves.notice) this.notify(this.saves.notice);
    this.loop.start();
  }

  private setupFromForm(form: HTMLFormElement): RaceSetup {
    const data = new FormData(form);
    const weather = String(data.get("weather")) as Weather;
    const track = trackById(String(data.get("track")));
    const profile = this.saves.profile;
    const selected = String(data.get("vehicle"));
    const id = profile.garage[selected] ? selected : profile.selected;
    return createSetup(this.mode, {
      track,
      vehicle: effectiveVehicle(profile, id),
      trim: profile.garage[id]?.trim,
      weather: Object.hasOwn(WEATHER, weather) ? weather : undefined,
      difficulty: (data.get("difficulty") ?? "Normal") as Difficulty,
      laps: Number(data.get("laps") ?? 1),
      rivals: Number(data.get("rivals") ?? 4),
      ghost: this.mode === "time" ? profile.records.laps[track.id] : undefined,
      dailyDate: this.daily,
    });
  }

  private refreshSetup(): void {
    const form = this.ui.querySelector<HTMLFormElement>("#race-setup");
    const preview = form?.querySelector<HTMLElement>("#setup-preview");
    if (form && preview)
      preview.innerHTML = setupPreview(this.setupFromForm(form));
  }

  private handleMenuKey(event: KeyboardEvent): void {
    if (this.dialog.open) return;
    if (this.capturing && !event.repeat) {
      event.preventDefault();
      const action = this.capturing;
      this.capturing = undefined;
      if (event.code === "Escape") {
        this.notify("Key binding unchanged");
        return;
      }
      if (
        !/^[A-Za-z][A-Za-z0-9]{1,25}$/.test(event.code) ||
        ["Tab", "Enter"].includes(event.code)
      ) {
        this.notify("Choose a gameplay key");
        return;
      }
      const keys = this.saves.profile.settings.keys;
      if (
        (Object.keys(keys) as Action[]).some(
          (name) => name !== action && keys[name].includes(event.code),
        )
      ) {
        this.notify("That key is assigned to another action.");
        return;
      }
      keys[action] = [event.code];
      this.applySettings();
      this.save();
      this.show("settings");
      this.notify(`${ACTION_NAMES[action]} updated`);
      return;
    }
    if (
      this.screen === "pause" &&
      !event.defaultPrevented &&
      this.saves.profile.settings.keys.pause.includes(event.code)
    ) {
      event.preventDefault();
      this.resume();
    }
  }

  private changeSetting(element: HTMLInputElement, persist: boolean): void {
    const key = element.dataset.setting as keyof Settings;
    const preferences = this.saves.profile.settings;
    if (element.type === "range") {
      if (typeof preferences[key] === "number")
        Object.assign(preferences, { [key]: Number(element.value) });
    } else if (element.type === "checkbox") {
      if (typeof preferences[key] === "boolean")
        Object.assign(preferences, { [key]: element.checked });
    } else if (
      key === "quality" &&
      ["Auto", "Low", "Medium", "High"].includes(element.value)
    ) {
      preferences.quality = element.value as Settings["quality"];
    }
    this.applySettings();
    if (persist) this.save();
  }

  private changeTrim(element: HTMLInputElement, persist: boolean): void {
    const entry = this.saves.profile.garage[this.garageCar];
    if (!entry) return;
    const key = element.dataset.trim as keyof Cosmetics;
    Object.assign(entry.trim, { [key]: element.value });
    paintGarage(this.ui, vehicleById(this.garageCar), entry.trim);
    if (persist) this.save();
  }

  private applySettings(): void {
    const preferences = this.saves.profile.settings;
    const reduced =
      preferences.reduced ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer.settings = { ...preferences, reduced };
    this.audio.settings(preferences);
    this.input.keys = preferences.keys;
    this.input.auto = preferences.auto;
    document.documentElement.dataset.reduced = String(reduced);
    this.ui.style.setProperty("--touch-size", String(preferences.touchSize));
    this.ui.style.setProperty(
      "--touch-opacity",
      String(preferences.touchOpacity),
    );
    this.ui.style.setProperty("--ui-scale", String(preferences.hudSize));
    this.ui
      .querySelector(".touch")
      ?.classList.toggle("lefty", preferences.lefty);
  }

  private act(action: string): void {
    const [name, value] = action.split(":");
    const profile = this.saves.profile;
    if (name === "mode") {
      this.mode = value as typeof this.mode;
      this.daily = undefined;
      this.show("setup");
      return;
    }
    if (name === "event") {
      const entry = CAREER[Number(value)];
      if (!entry || !eventOpen(profile, entry.id)) return;
      const car = eligibleVehicle(profile, entry.tier);
      if (!car) {
        this.show("garage");
        this.notify(`Requires a Class ${entry.tier} or higher vehicle`);
        return;
      }
      this.start(
        createSetup("career", {
          event: entry,
          vehicle: effectiveVehicle(profile, car.id),
          trim: profile.garage[car.id]?.trim,
        }),
      );
      return;
    }
    if (name === "car" && value && VEHICLES.some((car) => car.id === value)) {
      this.garageCar = value;
      this.show("garage");
      this.ui
        .querySelector<HTMLElement>('[aria-pressed="true"]')
        ?.focus({ preventScroll: true });
      return;
    }
    if (name === "buy" && value && purchase(profile, value)) {
      this.changedGarage();
      return;
    }
    if (name === "equip" && value && profile.garage[value]) {
      profile.selected = value;
      this.changedGarage();
      return;
    }
    if (
      name === "part" &&
      PARTS.includes(value as Part) &&
      installUpgrade(profile, this.garageCar, value as Part)
    ) {
      this.changedGarage();
      return;
    }
    if (name === "bind" && value && Object.hasOwn(DEFAULT_KEYS, value)) {
      this.capturing = value as Action;
      this.notify(
        `Press a key for ${ACTION_NAMES[this.capturing]}. Esc cancels.`,
      );
      return;
    }
    this.capturing = undefined;
    if (action === "settings") this.settingsFromPause = this.screen === "pause";
    if (action === "garage") this.garageCar = profile.selected;
    if (MENU_SCREENS.includes(action as Screen)) {
      if (action === "home") this.race = undefined;
      this.show(action as Screen);
      return;
    }
    switch (action) {
      case "back-pause":
        this.show("pause");
        break;
      case "daily-start": {
        const daily = dailyChallenge();
        this.daily = daily.day;
        this.mode = daily.mode;
        this.show("setup");
        break;
      }
      case "resume":
        this.resume();
        break;
      case "restart":
        this.confirmRestart();
        break;
      case "retry":
        if (this.race) this.start(this.race.setup);
        break;
      case "finish":
        this.race?.finish(true);
        this.complete();
        break;
      case "factory-trim": {
        const entry = profile.garage[this.garageCar];
        if (entry) {
          entry.trim = factoryTrim(vehicleById(this.garageCar));
          this.changedGarage();
        }
        break;
      }
      case "key-defaults":
        profile.settings.keys = structuredClone(DEFAULT_KEYS);
        this.applySettings();
        this.save();
        this.show("settings");
        break;
      case "export":
        this.exportFile();
        break;
      case "import":
        this.ui.querySelector<HTMLInputElement>("#save-import")?.click();
        break;
      case "reset":
        this.confirm(
          "Reset progress?",
          "This clears all local credits, cars, records and settings.",
          "Reset progress",
          () => {
            this.saves.reset();
            this.applySettings();
            this.show("home");
            this.notify(this.saves.notice || "Progress reset.");
          },
        );
        break;
    }
  }

  private changedGarage(): void {
    const achievements = claimAchievements(this.saves.profile);
    this.save();
    this.show("garage");
    if (achievements.length) {
      this.audio.play("achievement");
      this.notify(`Unlocked · ${achievements.join(" · ")}`);
    } else this.audio.play("confirm");
  }
  private save(): void {
    if (!this.saves.save() && this.saves.notice) this.notify(this.saves.notice);
  }

  private exportFile(): void {
    const url = URL.createObjectURL(
      new Blob([this.saves.export()], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "midnight-racer-save.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.notify("Save exported.");
  }

  private async importFile(file: File): Promise<void> {
    try {
      if (file.size > 1_000_000) throw new Error("Save file exceeds 1 MB.");
      const persisted = this.saves.import(await file.text());
      this.applySettings();
      this.show("settings");
      this.notify(persisted ? "Save imported." : this.saves.notice);
    } catch (error) {
      this.notify(
        error instanceof Error ? error.message : "Could not import this save.",
      );
      const input = this.ui.querySelector<HTMLInputElement>("#save-import");
      if (input) input.value = "";
    }
  }

  private notify(message: string): void {
    const toast = document.querySelector<HTMLElement>("#toast");
    if (!toast || !message) return;
    toast.textContent = message;
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      toast.textContent = "";
    }, 3800);
  }

  private show(screen: Screen): void {
    this.screen = screen;
    this.ui.dataset.screen = screen;
    const profile = this.saves.profile;
    const selected = vehicleById(profile.selected);
    let markup = "";
    switch (screen) {
      case "home":
        markup = `<div class="home"><header class="home-top"><span class="wordmark"><i></i> MIDNIGHT<span> / </span>RACER</span><span class="profile-tag">LEVEL ${playerLevel(profile.xp)} <b>${profile.credits.toLocaleString()} CR</b></span></header><section class="hero">
          <p class="eyebrow">OWN THE NIGHT. RULE THE ROAD.</p><h1 tabindex="-1">MIDNIGHT<br><em>RACER</em></h1>
          <div class="home-actions">${button("Play →", "play", "primary")}${button("Career", "career")}${button("Garage", "garage")}</div>
          <nav class="hero-links" aria-label="Driver menu">${button("Daily Challenge", "daily", "quiet")}${button("Achievements", "achievements", "quiet")}${button("Personal Records", "records", "quiet")}${button("Settings", "settings", "quiet")}${button("How to Play", "help", "quiet")}${button("Credits", "credits", "quiet")}</nav></section></div>`;
        break;
      case "play":
        markup = playScreen();
        break;
      case "setup":
        markup = setupScreen(
          this.mode,
          selected,
          ownedVehicles(profile),
          playerLevel(profile.xp),
        );
        break;
      case "career":
        markup = careerScreen(
          profile.medals,
          selected,
          (tier) => !!eligibleVehicle(profile, tier),
        );
        break;
      case "garage":
        markup = garageScreen(profile, vehicleById(this.garageCar));
        break;
      case "settings":
        markup = settingsScreen(
          profile.settings,
          this.settingsFromPause,
          this.saves.notice,
        );
        break;
      case "achievements":
        markup = achievementScreen(profile);
        break;
      case "records":
        markup = recordsScreen(profile);
        break;
      case "daily":
        markup = dailyScreen(profile);
        break;
      case "help":
        markup = helpScreen(profile.settings);
        break;
      case "credits":
        markup = creditsScreen();
        break;
      case "pause":
        markup = `<div class="shade"><section class="pause-panel" aria-labelledby="pause-title"><span class="eyebrow">RACE SUSPENDED</span><h1 id="pause-title" tabindex="-1">Paused</h1>
        ${button("Resume", "resume", "primary")}${button("Restart", "restart")}${button("Settings", "settings")}${this.race?.setup.mode === "endless" ? button("End run", "finish") : ""}${button("Main menu", "home", "quiet")}</section></div>`;
        break;
      case "results": {
        const race = this.race;
        const result = race?.result;
        if (race && result) {
          const next =
            result.eventId === undefined ? undefined : result.eventId + 1;
          markup = resultsScreen(
            result,
            race.setup.title,
            this.payout?.credits,
            this.payout?.record,
            next !== undefined && eventOpen(profile, next) ? next : undefined,
          );
        }
        break;
      }
      case "race":
        if (this.race)
          this.hud.mount(this.ui, this.input, () => this.pause(), this.race);
        this.applySettings();
        return;
    }
    this.ui.innerHTML = markup;
    this.ui.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    if (screen === "setup") this.refreshSetup();
    if (screen === "garage") {
      const car = vehicleById(this.garageCar);
      paintGarage(
        this.ui,
        car,
        profile.garage[car.id]?.trim ?? factoryTrim(car),
      );
    }
  }

  private start(setup: RaceSetup): void {
    this.payout = undefined;
    this.audio.unlock("confirm");
    this.race = new Race(setup);
    this.input.clear();
    this.input.active = true;
    this.show("race");
  }
  private pause(): void {
    if (!this.race || this.screen !== "race") return;
    this.race.paused = true;
    this.input.clear();
    this.input.active = false;
    this.show("pause");
  }
  private resume(): void {
    if (!this.race) return;
    this.race.paused = false;
    this.input.active = true;
    this.show("race");
  }
  private confirmRestart(): void {
    if (!this.race) return;
    this.pause();
    this.confirm(
      "Restart race?",
      "The current session will return to the starting grid.",
      "Restart race",
      () => {
        if (this.race) this.start(this.race.setup);
      },
    );
  }
  private confirm(
    title: string,
    detail: string,
    label: string,
    action: () => void,
  ): void {
    const dialog = this.dialog;
    dialog.querySelector<HTMLElement>("h2")!.textContent = title;
    dialog.querySelector<HTMLElement>("p")!.textContent = detail;
    dialog.querySelector<HTMLButtonElement>('[value="confirm"]')!.textContent =
      label;
    dialog.returnValue = "";
    dialog.addEventListener(
      "close",
      () => {
        if (dialog.returnValue === "confirm") action();
      },
      { once: true },
    );
    dialog.showModal();
  }

  private update(dt: number): void {
    if (!this.race || this.screen !== "race") return;
    this.race.step(this.input.state(), dt);
    if (this.race.result) this.complete();
    else this.hud.update(this.race);
  }
  private complete(): void {
    const result = this.race?.result;
    if (!result || this.payout) return;
    this.payout = award(this.saves.profile, result);
    this.save();
    this.input.active = false;
    this.input.clear();
    this.show("results");
    const notices = [...this.payout.achievements];
    if (this.payout.daily) notices.unshift("Daily reward earned");
    this.audio.play(notices.length ? "achievement" : "finish");
    if (notices.length) this.notify(`Unlocked · ${notices.join(" · ")}`);
  }
}
