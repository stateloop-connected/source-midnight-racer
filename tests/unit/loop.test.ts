import { expect, test } from "vitest";
import { GameLoop, STEP } from "../../src/core/GameLoop";

test("fixed updates agree across refresh rates and cap a stalled frame", () => {
  const simulate = (hz: number) => {
    let steps = 0;
    const loop = new GameLoop(
      (dt) => {
        expect(dt).toBe(STEP);
        steps++;
      },
      () => undefined,
    );
    for (let frame = 0; frame <= hz; frame++) loop.frame((frame * 1000) / hz);
    return steps;
  };
  expect(Math.abs(simulate(60) - simulate(144))).toBeLessThanOrEqual(1);
  let steps = 0;
  const loop = new GameLoop(
    () => steps++,
    () => undefined,
  );
  loop.frame(0);
  loop.frame(30000);
  expect(steps).toBeLessThanOrEqual(8);
  loop.reset();
  loop.frame(60000);
  expect(steps).toBeLessThanOrEqual(8);
});
