import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { arch, cpus, platform, release } from "node:os";
import { chromium, devices } from "playwright";

const output = "docs/screenshots";
const url = "http://127.0.0.1:4173/midnight-racer/";
const server = spawn(process.execPath, ["scripts/serve-build.mjs"], {
  stdio: "ignore",
});
let browser;
try {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (
      await fetch(url).then(
        (response) => response.ok,
        () => false,
      )
    )
      break;
    if (attempt === 29)
      throw new Error(
        "Build and serve the static site before taking captures.",
      );
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await mkdir(output, { recursive: true });
  browser = await chromium.launch({
    executablePath: process.env.MR_CHROMIUM_PATH || undefined,
  });
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  desktop.setDefaultTimeout(16000);
  await desktop.goto(url);
  await desktop.screenshot({ path: output + "/home.png" });
  await startRace(desktop, "rain");
  await desktop.keyboard.down("ArrowUp");
  await desktop.waitForFunction(
    () =>
      Number(document.querySelector('[data-hud="speed"]')?.textContent) > 92,
  );
  await desktop.keyboard.down("Shift");
  await desktop.waitForFunction(
    () =>
      document.querySelector('[data-hud="gear"]')?.textContent ===
      "NITRO ACTIVE",
  );
  await desktop.screenshot({ path: output + "/race.png" });
  await desktop.keyboard.up("Shift");
  const desktopIntervals = await intervals(desktop);
  await desktop.close();

  const touch = await browser.newContext({ ...devices["Pixel 7"] });
  const mobile = await touch.newPage();
  mobile.setDefaultTimeout(16000);
  await mobile.goto(url);
  await startRace(mobile, "clear");
  const box = await mobile
    .getByRole("button", { name: "Accelerate" })
    .boundingBox();
  const client = await touch.newCDPSession(mobile);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 },
    ],
  });
  await mobile.waitForFunction(
    () =>
      Number(document.querySelector('[data-hud="speed"]')?.textContent) > 86,
  );
  await mobile.screenshot({ path: output + "/mobile.png", scale: "css" });
  const mobileIntervals = await intervals(mobile);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });

  console.log(
    JSON.stringify(
      {
        engine: browser.version(),
        host: {
          os: platform(),
          release: release(),
          architecture: arch(),
          cpu: cpus()[0]?.model,
        },
        desktop: { viewport: "1440×900", ...summarize(desktopIntervals) },
        mobileEmulation: {
          profile: "Playwright Pixel 7, 412×839",
          ...summarize(mobileIntervals),
        },
      },
      null,
      2,
    ),
  );
} finally {
  await browser?.close();
  server.kill();
}

async function startRace(page, weather) {
  await page.getByRole("button", { name: "Play →" }).click();
  await page.getByRole("button", { name: /Quick Race/ }).click();
  await page.getByLabel("Weather").selectOption(weather);
  await page.getByRole("button", { name: "Start race" }).click();
}

function intervals(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const values = [];
        let previous;
        function frame(when) {
          if (previous !== undefined) values.push(when - previous);
          previous = when;
          if (values.length === 240) resolve(values);
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      }),
  );
}
function summarize(intervals) {
  const sorted = intervals.slice().sort((a, b) => a - b);
  const round = (value) => Math.round(value * 100) / 100;
  return {
    sampledFrameIntervals: intervals.length,
    averageFrameMs: round(
      intervals.reduce((sum, n) => sum + n, 0) / intervals.length,
    ),
    medianFrameMs: round(sorted[Math.floor(sorted.length * 0.5)]),
    p95FrameMs: round(sorted[Math.floor(sorted.length * 0.95)]),
    intervalsOver25Ms: sorted.filter((ms) => ms > 25).length,
  };
}
