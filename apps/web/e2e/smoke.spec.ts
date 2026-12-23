import { expect, test } from "@playwright/test";

test("DineFlow AI live browser E2E journey", async ({ page }) => {
  const unique = Date.now();
  const email = `pw_${unique}@dineflow.ai`;

  // 1. Register new user
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Playwright Owner");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill("StrongPassword123!");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  // 2. Onboard restaurant
  await page.goto("/onboarding");
  await page.getByLabel(/Restaurant name/i).fill(`PW Bistro ${unique}`);
  await page.getByRole("button", { name: /Create restaurant/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });

  // 3. Navigate to Menus, Analytics, Approvals, and Assistant History without runtime errors
  await page.goto("/menus");
  await expect(page.getByRole("heading", { name: "Menus", exact: true })).toBeVisible();

  await page.goto("/analytics");
  await expect(page.getByRole("heading", { name: /Operational Analytics/i })).toBeVisible();

  await page.goto("/approvals");
  await expect(page.getByRole("heading", { name: "Human Approvals" })).toBeVisible();

  await page.goto("/assistant/history");
  await expect(page.getByRole("heading", { name: "Agent Activity History" })).toBeVisible();
});
