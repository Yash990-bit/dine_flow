import { expect, test } from "@playwright/test";

test.describe("Phase 3: Restaurant & Menu End-to-End Flow", () => {
  test("owner creates restaurant, lunch menu, starters, paneer tikka, updates price & availability, and outsider is blocked", async ({
    page,
    browser,
  }) => {
    const suffix = Date.now();
    const ownerEmail = `owner-${suffix}@dineflow.ai`;
    const outsiderEmail = `outsider-${suffix}@dineflow.ai`;

    // 1. Register Owner
    await page.goto("/register");
    await page.getByLabel("Full name").fill("Aarav Mehta");
    await page.getByLabel("Work email").fill(ownerEmail);
    await page.getByLabel("Password").fill("StrongPassword123!");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Create Restaurant via Onboarding
    await page.getByRole("link", { name: /Onboard restaurant/i }).click();
    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByLabel(/Restaurant name/i).fill("Spice Route");
    await page.getByLabel(/Currency/i).fill("INR");
    await page.getByLabel(/Timezone/i).fill("Asia/Kolkata");
    await page.getByRole("button", { name: "Create restaurant" }).click();

    // 3-4. Verify Dashboard displays restaurant
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: "Spice Route" })).toBeVisible();

    // 5. Create Lunch Menu
    await page.getByRole("link", { name: "Menus" }).click();
    await page.getByRole("button", { name: "Create menu" }).click();
    await page.getByLabel(/Menu name/i).fill("Lunch Menu");
    await page.locator("form").getByRole("button", { name: "Create menu" }).click();
    await expect(page.getByText("Lunch Menu")).toBeVisible();
    await page.getByRole("link", { name: "Open editor" }).first().click();

    // 6. Create Starters Category
    await page.getByPlaceholder(/New category/i).fill("Starters");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("button", { name: "Starters" })).toBeVisible();

    // 7-8. Add Paneer Tikka with INR price
    await page.getByRole("button", { name: "Add item" }).click();
    await page.getByLabel(/Item name/i).fill("Paneer Tikka");
    await page.getByLabel(/Price/i).fill("220.00");
    await page.getByRole("button", { name: "Save item" }).click();
    await expect(page.getByText("Paneer Tikka")).toBeVisible();

    // 9. Mark unavailable
    await page.getByRole("button", { name: "Available", exact: true }).click();
    await expect(page.getByRole("button", { name: "Unavailable", exact: true })).toBeVisible();

    // 10-11. Edit price
    await page.getByRole("button", { name: "Edit Paneer Tikka" }).click();
    await page.getByLabel(/Price/i).fill("250.00");
    await page.getByRole("button", { name: "Save item" }).click();
    await expect(page.getByText(/250\.00/)).toBeVisible();

    // 12-13. Refresh and verify persistence
    await page.reload();
    await expect(page.getByText("Paneer Tikka")).toBeVisible();
    await expect(page.getByText(/250\.00/)).toBeVisible();
    const currentUrl = page.url();

    // 14. Unauthorized user cannot access the restaurant/menu
    const otherContext = await browser.newContext();
    const otherPage = await otherContext.newPage();
    await otherPage.goto("/register");
    await otherPage.getByLabel("Full name").fill("Outsider User");
    await otherPage.getByLabel("Work email").fill(outsiderEmail);
    await otherPage.getByLabel("Password").fill("StrongPassword123!");
    await otherPage.getByRole("button", { name: "Create account" }).click();
    await expect(otherPage).toHaveURL(/\/dashboard/);
    await otherPage.goto(currentUrl);
    await expect(otherPage.getByText(/Menu unavailable/i)).toBeVisible();
    await otherContext.close();
  });
});
