import { GameLoop } from '../core/GameLoop';
import { createSetup } from '../core/ModeFactory';
import { Race } from '../core/Race';
import type { Difficulty, Medal, Mode, RaceSetup } from '../core/RaceTypes';
import { CAREER, CLASS_ORDER } from '../data/career';
import { trackById, WEATHER, type Weather } from '../data/tracks';
import { STARTER } from '../data/vehicles';
import { RoadRenderer } from '../rendering/RoadRenderer';
import { InputManager } from '../systems/InputManager';
import { HUD } from './HUD';
import { careerScreen, playScreen, resultsScreen, setupScreen } from './modes';
import { button } from './view';

type Screen = 'home' | 'play' | 'setup' | 'career' | 'garage' | 'race' | 'pause' | 'results';
export class App {
  private readonly renderer: RoadRenderer;
  private readonly loop: GameLoop;
  private readonly input: InputManager;
  private readonly hud = new HUD();
  private readonly demo = new Race(createSetup('quick'));
  private race?: Race;
  private screen: Screen = 'home';
  private mode: Exclude<Mode, 'career'> = 'quick';
  private medals: Partial<Record<number, Medal>> = {};

  constructor(private readonly ui: HTMLElement, canvas: HTMLCanvasElement) {
    this.renderer = new RoadRenderer(canvas);
    this.input = new InputManager((action) => {
      if (action === 'pause') this.pause();
      if (action === 'restart') this.confirmRestart();
    }, () => this.pause());
    this.loop = new GameLoop((dt) => this.update(dt), (dt) => this.renderer.draw(this.race ?? this.demo, this.race?.paused ? 0 : dt, !this.race));
    this.ui.addEventListener('click', (event) => {
      const action = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-action]')?.dataset.action;
      if (action) this.act(action);
    });
    this.ui.addEventListener('submit', (event) => {
      const form = event.target;
      if (form instanceof HTMLFormElement && form.id === 'race-setup') {
        event.preventDefault();
        const data = new FormData(form);
        const weather = String(data.get('weather')) as Weather;
        this.start(createSetup(this.mode, {
          track: trackById(String(data.get('track'))), vehicle: STARTER,
          weather: Object.hasOwn(WEATHER, weather) ? weather : undefined,
          difficulty: (data.get('difficulty') ?? 'Normal') as Difficulty,
          laps: Number(data.get('laps') ?? 1), rivals: Number(data.get('rivals') ?? 4),
        }));
      }
    });
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape' && this.screen === 'pause' && !this.input.active && !event.defaultPrevented) this.resume();
    });
    document.addEventListener('visibilitychange', () => this.loop.reset());
    this.show('home');
    this.loop.start();
  }

  private act(action: string): void {
    if (action.startsWith('mode:')) {
      this.mode = action.slice(5) as typeof this.mode;
      this.show('setup');
      return;
    }
    if (action.startsWith('event:')) {
      const id = Number(action.slice(6));
      const entry = CAREER[id];
      if (entry && (id === 0 || this.medals[id - 1])) this.start(createSetup('career', { event: entry }));
      return;
    }
    switch (action) {
      case 'home': this.race = undefined; this.show('home'); break;
      case 'play': this.show('play'); break;
      case 'career': this.show('career'); break;
      case 'garage': this.show('play'); break;
      case 'resume': this.resume(); break;
      case 'restart': this.confirmRestart(); break;
      case 'retry': if (this.race) this.start(this.race.setup); break;
      case 'finish': this.race?.finish(true); this.complete(); break;
    }
  }

  private show(screen: Screen): void {
    this.screen = screen;
    this.ui.dataset.screen = screen;
    let markup = '';
    switch (screen) {
      case 'home':
        markup = `<div class="home"><div class="home-top"><span class="wordmark"><i></i> MIDNIGHT<span> / </span>RACER</span></div><section class="hero">
          <p class="eyebrow">OWN THE NIGHT. RULE THE ROAD.</p><h1 tabindex="-1">MIDNIGHT<br><em>RACER</em></h1>
          <div class="home-actions">${button('Play →', 'play', 'primary')}${button('Career', 'career')}</div></section></div>`;
        break;
      case 'play': markup = playScreen(); break;
      case 'setup': markup = setupScreen(this.mode, STARTER, [STARTER], 5); break;
      case 'career': markup = careerScreen(this.medals, STARTER, (tier) => CLASS_ORDER.indexOf(tier) === 0); break;
      case 'pause': markup = `<div class="shade"><section class="pause-panel" aria-labelledby="pause-title"><span class="eyebrow">RACE SUSPENDED</span><h1 id="pause-title" tabindex="-1">Paused</h1>
        ${button('Resume', 'resume', 'primary')}${button('Restart', 'restart')}${this.race?.setup.mode === 'endless' ? button('End run', 'finish') : ''}${button('Main menu', 'home', 'quiet')}</section></div>`; break;
      case 'results': {
        const race = this.race;
        const result = race?.result;
        if (race && result) markup = resultsScreen(result, race.setup.title, 0, false, result.eventId !== undefined && result.medal !== 'none' && result.eventId + 1 < CAREER.length ? result.eventId + 1 : undefined);
        break;
      }
      case 'race': if (this.race) this.hud.mount(this.ui, this.input, () => this.pause(), this.race); return;
    }
    this.ui.innerHTML = markup;
    this.ui.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }

  private start(setup: RaceSetup): void {
    this.race = new Race(setup);
    this.input.clear();
    this.input.active = true;
    this.show('race');
  }
  private pause(): void {
    if (!this.race || this.screen !== 'race') return;
    this.race.paused = true;
    this.input.clear();
    this.input.active = false;
    this.show('pause');
  }
  private resume(): void {
    if (!this.race) return;
    this.race.paused = false;
    this.input.active = true;
    this.show('race');
  }
  private confirmRestart(): void {
    if (!this.race) return;
    this.pause();
    if (window.confirm('Restart this race from the starting grid?')) this.start(this.race.setup);
  }
  private update(dt: number): void {
    if (!this.race || this.screen !== 'race') return;
    this.race.step(this.input.state(), dt);
    if (this.race.result) this.complete();
    else this.hud.update(this.race);
  }
  private complete(): void {
    const result = this.race?.result;
    if (!result) return;
    if (result.eventId !== undefined && result.medal !== 'none') this.medals[result.eventId] = result.medal;
    this.input.active = false;
    this.input.clear();
    this.show('results');
  }
}
