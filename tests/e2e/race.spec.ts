import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, mode = "Quick Race"): Promise<void> {
  await page.getByRole("button", { name: "Play →" }).click();
  await page.getByRole("button", { name: new RegExp(mode) }).click();
  await page.getByRole("button", { name: "Start race" }).click();
}

test("production route renders the road and accepts race controls", async ({
  page,
  isMobile,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("./");
  await setup(page);
  await expect(page.locator("[data-hud=speed]")).toHaveText("000");
  if (isMobile)
    await expect(
      page.getByRole("button", { name: "Accelerate" }),
    ).toBeVisible();
  const colorVariety = await page
    .locator("#road")
    .evaluate((canvas: HTMLCanvasElement) => {
      const c = canvas.getContext("2d")!;
      const colors = new Set<string>();
      for (let y = 1; y < 10; y++)
        for (let x = 1; x < 10; x++) {
          const px = c.getImageData(
            (canvas.width * x) / 10,
            (canvas.height * y) / 10,
            1,
            1,
          ).data;
          colors.add([...px].join(","));
        }
      return colors.size;
    });
  expect(colorVariety).toBeGreaterThan(10);
  await page.keyboard.down("ArrowUp");
  await expect(page.locator("[data-hud=speed]")).not.toHaveText("000", {
    timeout: 8500,
  });
  await page.keyboard.up("ArrowUp");
  await page.getByRole("button", { name: "Pause race" }).click();
  await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Pause race" })).toBeVisible();
  await page.keyboard.press("r");
  const dialog = page.getByRole("dialog", { name: "Restart race?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await dialog.getByRole("button", { name: "Restart race" }).click();
  await expect(page.locator("[data-hud=speed]")).toHaveText("000");
  await page.getByRole("button", { name: "Pause race" }).click();
  await page.getByRole("button", { name: "Main menu" }).click();
  await expect(
    page.getByRole("heading", { name: /MIDNIGHT\s*RACER/ }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("five mode entry points expose the relevant objectives", async ({
  page,
}) => {
  for (const [mode, hud] of [
    ["Quick Race", "POSITION"],
    ["Endless Highway", "SCORE"],
    ["Time Attack", "LAP TIME"],
    ["Drift Challenge", "DRIFT SCORE"],
  ] as const) {
    await page.goto("./");
    await setup(page, mode);
    await expect(page.locator(".primary-hud .eyebrow")).toHaveText(hud);
  }
  await page.goto("./");
  await page.getByRole("button", { name: "Career", exact: true }).click();
  await expect(page.getByRole("button", { name: /Last Light/ })).toBeDisabled();
  await page.getByRole("button", { name: /First Contact/ }).click();
  await expect(page.locator(".primary-hud .eyebrow")).toHaveText("POSITION");
});

test("Endless results earn real credits and persist a record", async ({
  page,
}) => {
  await page.goto("./");
  await setup(page, "Endless Highway");
  await page.keyboard.down("ArrowUp");
  await expect
    .poll(
      async () =>
        Number(
          (await page.locator("[data-hud=secondary]").textContent())?.split(
            " ",
          )[0],
        ),
      { timeout: 17500 },
    )
    .toBeGreaterThan(0.18);
  await page.keyboard.up("ArrowUp");
  await page.getByRole("button", { name: "Pause race" }).click();
  await page.getByRole("button", { name: "End run" }).click();
  await expect(
    page.getByRole("heading", { name: "Run complete" }),
  ).toBeVisible();
  await expect(page.getByText("New personal record")).toBeVisible();
  await expect(
    page.locator(".result-grid > div").filter({ hasText: "Credits earned" }),
  ).toHaveText(/Credits earned\+[1-9]/);
  await page.reload();
  await page.getByRole("button", { name: "Personal Records" }).click();
  await expect(
    page
      .locator(".result-grid > div")
      .filter({ hasText: "Longest Endless run" }),
  ).not.toHaveText(/0\.00 km/);
});

test("trusted touch can hold throttle, steer and nitro concurrently", async ({
  page,
  context,
  browserName,
  isMobile,
}) => {
  test.skip(
    browserName !== "chromium" || !isMobile,
    "Uses Chrome DevTools native touch dispatch in the mobile project.",
  );
  await page.goto("./");
  await setup(page, "Endless Highway");
  const actions = ["Accelerate", "Steer right", "Nitro"];
  const buttons = actions.map((name) =>
    page.getByRole("button", { name, exact: true }),
  );
  const points = await Promise.all(
    buttons.map(async (button, index) => {
      const point = await button.boundingBox();
      if (!point) throw new Error("Touch button missing.");
      return {
        id: index + 1,
        x: point.x + point.width / 2,
        y: point.y + point.height / 2,
      };
    }),
  );
  const client = await context.newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [points[0]!],
  });
  await expect
    .poll(
      async () => Number(await page.locator("[data-hud=speed]").textContent()),
      { timeout: 9500 },
    )
    .toBeGreaterThan(48);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: points,
  });
  for (const button of buttons)
    await expect(button).toHaveAttribute("data-held", "true");
  await expect(page.locator("[data-hud=gear]")).toHaveText("NITRO ACTIVE");
  await expect
    .poll(
      async () =>
        parseInt(
          (await page.locator("[data-hud=nitro-value]").textContent()) ?? "",
        ),
      { timeout: 2500 },
    )
    .toBeLessThan(70);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  for (const button of buttons)
    await expect(button).not.toHaveAttribute("data-held", "true");
  await expect(page.locator("[data-hud=gear]")).not.toHaveText("NITRO ACTIVE");
});

test("portrait and landscape layouts keep controls on-screen", async ({
  page,
  isMobile,
}) => {
  test.skip(
    !isMobile,
    "Touch layout is specific to the mobile device profile.",
  );
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByText("Left-handed layout").check();
  await page.getByRole("button", { name: "Back" }).click();
  await setup(page);
  await expect(page.locator(".touch")).toHaveClass(/lefty/);
  const boundsAreVisible = async () => {
    const size = page.viewportSize()!;
    for (const button of await page.locator(".touch button").all()) {
      const box = await button.boundingBox();
      expect(box).toBeTruthy();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(size.height);
    }
  };
  await boundsAreVisible();
  await page.setViewportSize({ width: 780, height: 360 });
  await boundsAreVisible();
});
