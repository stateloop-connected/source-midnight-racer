import { GameLoop } from './core/GameLoop';

const ui = document.querySelector<HTMLDivElement>('#ui');
if (ui) ui.textContent = 'MIDNIGHT RACER';
const loop = new GameLoop(() => undefined, () => undefined);
document.addEventListener('visibilitychange', () => loop.reset());
loop.start();
