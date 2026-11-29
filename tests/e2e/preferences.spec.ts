import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("settings, remapped keys, JSON export, validated import and confirmed reset work", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Graphics quality").selectOption("Low");
  await page.getByRole("button", { name: /Accelerate/ }).click();
  await page.keyboard.press("KeyI");
  await expect(
    page.getByRole("button", { name: "Accelerate I" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export save" }).click();
  const file = await readFile((await (await download).path())!);
  expect(JSON.parse(file.toString()).settings.quality).toBe("Low");
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Graphics quality")).toHaveValue("Low");
  await page.getByLabel("Graphics quality").selectOption("High");
  const input = page.locator("#save-import");
  await input.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":99}'),
  });
  await expect(page.getByRole("status")).toHaveText(
    "Unsupported save version.",
  );
  await expect(page.getByLabel("Graphics quality")).toHaveValue("High");
  await input.setInputFiles({
    name: "save.json",
    mimeType: "application/json",
    buffer: file,
  });
  await expect(page.getByLabel("Graphics quality")).toHaveValue("Low");
  await page.getByRole("button", { name: "Reset progress" }).click();
  const dialog = page.getByRole("dialog", { name: "Reset progress?" });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByLabel("Graphics quality")).toHaveValue("Low");
  await page.getByRole("button", { name: "Reset progress" }).click();
  await dialog.getByRole("button", { name: "Reset progress" }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Graphics quality")).toHaveValue("Auto");
});

test("Web Audio starts only after a gesture and schedules original synth notes", async ({
  page,
  context,
  browserName,
}) => {
  await page.addInitScript(() => {
    const Native = window.AudioContext;
    if (!Native) return;
    class TrackedAudioContext extends Native {
      constructor() {
        super();
        document.documentElement.dataset.audio = this.state;
        this.addEventListener("statechange", () => {
          document.documentElement.dataset.audio = this.state;
        });
      }
      createOscillator() {
        const created = document.documentElement.dataset.oscillators ?? "0";
        document.documentElement.dataset.oscillators = String(
          Number(created) + 1,
        );
        return super.createOscillator();
      }
    }
    window.AudioContext = TrackedAudioContext;
  });
  await page.goto("./");
  await expect(page.locator("html")).not.toHaveAttribute("data-audio", /./);
  await page.getByRole("button", { name: "Play →" }).click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-audio", /running|suspended/);
  await expect
    .poll(async () => Number(await html.getAttribute("data-oscillators")))
    .toBeGreaterThanOrEqual(2);
  if (
    browserName === "firefox" &&
    (await html.getAttribute("data-audio")) !== "running"
  ) {
    const probe = await context.newPage();
    await probe.goto("./");
    await probe.evaluate(() => {
      const button = document.createElement("button");
      button.id = "audio-probe";
      button.textContent = "Run native audio probe";
      Object.assign(button.style, {
        position: "fixed",
        zIndex: "1000",
        top: "0",
        left: "0",
      });
      document.body.append(button);
      button.onclick = () => {
        const native = new AudioContext();
        const oscillator = native.createOscillator();
        const silent = native.createGain();
        silent.gain.value = 0;
        oscillator.connect(silent).connect(native.destination);
        oscillator.start();
        void native.resume().then(() => {
          button.dataset.started = "true";
        });
      };
    });
    await probe.locator("#audio-probe").click();
    const nativeRunning = await probe
      .locator("#audio-probe[data-started=true]")
      .waitFor({ timeout: 3500 })
      .then(
        () => true,
        () => false,
      );
    await probe.close();
    test.skip(
      !nativeRunning,
      "A native AudioContext could not start on this Firefox host.",
    );
  }
  await expect(html).toHaveAttribute("data-audio", "running");
  await expect
    .poll(async () =>
      Number(await page.locator("html").getAttribute("data-oscillators")),
    )
    .toBeGreaterThan(3);
});

test("the production subpath reloads offline and can start a race", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await expect
    .poll(
      () => page.evaluate(() => Boolean(navigator.serviceWorker?.controller)),
      { timeout: 10000 },
    )
    .toBe(true);
  expect(
    await page.evaluate(async () => (await fetch("./manifest.webmanifest")).ok),
  ).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Play →" }).click();
  await page.getByRole("button", { name: /Quick Race/ }).click();
  await page.getByRole("button", { name: "Start race" }).click();
  await expect(page.getByRole("button", { name: "Pause race" })).toBeVisible();
  await context.setOffline(false);
});
