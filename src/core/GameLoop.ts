export const STEP = 1 / 60;
const MAX_STEPS = 8;

export class GameLoop {
  private accumulator = 0;
  private lastTime: number | undefined;

  constructor(
    private readonly update: (seconds: number) => void,
    private readonly render: (seconds: number) => void,
  ) {}

  reset(): void {
    this.accumulator = 0;
    this.lastTime = undefined;
  }

  frame(time: number): void {
    const elapsed = Math.max(0, (time - (this.lastTime ?? time)) / 1000);
    this.lastTime = time;
    this.accumulator += Math.min(elapsed, STEP * MAX_STEPS);
    while (this.accumulator >= STEP) {
      this.update(STEP);
      this.accumulator -= STEP;
    }
    this.render(Math.min(elapsed, 0.1));
  }

  start(): void {
    const tick = (time: number) => {
      if (!document.hidden) this.frame(time);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
