import { GameLoop } from './core/GameLoop';
import { Race } from './core/Race';
import { TRACKS } from './data/tracks';
import { factoryTrim, STARTER } from './data/vehicles';
import { RoadRenderer } from './rendering/RoadRenderer';
import { InputManager } from './systems/InputManager';
import { HUD } from './ui/HUD';
import './styles/main.css';

const ui = document.querySelector<HTMLDivElement>('#ui')!;
const renderer = new RoadRenderer(document.querySelector<HTMLCanvasElement>('#road')!);
const hud = new HUD();
const setup = { mode: 'quick', objective: 'race', title: 'Night Run', track: TRACKS[0]!, weather: 'clear', vehicle: STARTER, trim: factoryTrim(STARTER), difficulty: 'Normal', laps: 1, rivals: 4, targets: [4, 2, 1], limit: 0 } as const;
const makeRace = () => new Race({ ...setup, targets: [...setup.targets] });
const demo = makeRace();
let race: Race | undefined;

function menu(): void {
  race = undefined;
  input.active = false;
  ui.innerHTML = '<section style="position:absolute;inset:15%;max-width:450px"><p class="eyebrow">OWN THE NIGHT. RULE THE ROAD.</p><h1 style="font-size:5em;line-height:.88;margin:12px 0">MIDNIGHT RACER</h1><button>Start quick race</button></section>';
  ui.querySelector('button')?.addEventListener('click', start);
}

function start(): void {
  race = makeRace();
  input.clear();
  input.active = true;
  hud.mount(ui, input, pause, race);
}

function pause(): void {
  if (!race || race.result) return;
  race.paused = true;
  input.active = false;
  input.clear();
  ui.innerHTML = '<section style="position:absolute;inset:25%;background:#101025;padding:24px"><h2>Paused</h2><button>Resume</button> <button>Restart</button> <button>Main menu</button></section>';
  const buttons = ui.querySelectorAll('button');
  buttons[0]?.addEventListener('click', () => { if (race) {race.paused = false; input.active = true; hud.mount(ui, input, pause, race);} });
  buttons[1]?.addEventListener('click', start);
  buttons[2]?.addEventListener('click', menu);
}

const input = new InputManager((command) => { if (command === 'pause') pause(); }, pause);
menu();
const loop = new GameLoop((dt) => {
  if (!race || race.paused || Boolean(race.result)) return;
  race.step(input.state(), dt);
  if (race.result) {
    input.active = false;
    input.clear();
    ui.innerHTML = `<section style="position:absolute;inset:25%;background:#101025;padding:24px"><h2>Race complete</h2><p>Position ${race.result.position} of ${race.result.entrants}</p><button>Retry</button> <button>Main menu</button></section>`;
    const buttons = ui.querySelectorAll('button');
    buttons[0]?.addEventListener('click', start);
    buttons[1]?.addEventListener('click', menu);
  } else hud.update(race);
}, (dt) => renderer.draw(race ?? demo, race?.paused ? 0 : dt, !race));
document.addEventListener('visibilitychange', () => loop.reset());
loop.start();
