import { expect, test } from "@playwright/test";

test("garage preview and local cosmetic persistence survive a reload", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Garage", exact: true }).click();
  await expect(page.locator("#car-preview")).toBeVisible();
  await page.getByLabel("Wheels").selectOption("mesh");
  await page.reload();
  await page.getByRole("button", { name: "Garage", exact: true }).click();
  await expect(page.getByLabel("Wheels")).toHaveValue("mesh");
  await page.getByRole("button", { name: /Street Phantom/ }).click();
  await expect(
    page.getByRole("button", { name: /Insufficient credits/ }),
  ).toBeDisabled();
});
