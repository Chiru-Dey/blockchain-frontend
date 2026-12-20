import { test, expect } from "@playwright/test";

test.describe("ChainVerify Frontend E2E", () => {
  test("home page renders with navigation links", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/ChainVerify/);
    await expect(page.getByText(/Tamper-Evident/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Login/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Get Started/i })).toBeVisible();
  });

  test("login page renders and has form fields", async ({ page }) => {
    await page.goto("/login");
    await page.waitForURL(/.*\/login/);
    await expect(page.locator("text=Sign In")).toBeVisible({ timeout: 10000 });
    await expect(page.locator('input[id="username"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();
    await expect(page.getByRole("button", { name: /Login/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Register/i })).toBeVisible();
  });

  test("register page renders and has form fields", async ({ page }) => {
    await page.goto("/register");
    await page.waitForURL(/.*\/register/);
    await expect(page.locator("text=Create Account")).toBeVisible({ timeout: 10000 });
    // @base-ui/react inputs don't set explicit ids; use positional selectors
    const inputs = page.locator("input");
    await expect(inputs.first()).toBeVisible();
    await expect(inputs.nth(1)).toBeVisible();
    await expect(page.locator("select")).toBeVisible();
    await expect(page.getByRole("button", { name: /Register/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Login/i })).toBeVisible();
  });

  test("verify page loads for public product lookup", async ({ page }) => {
    const response = await page.goto("/verify/test-product-id");
    // Verify page is public; should load without server error
    expect(response?.status()).toBeLessThan(500);
    await page.waitForURL(/.*\/verify/);
    await expect(page.locator("body")).toBeVisible();
  });

  test("navigation links work from home page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Login/i }).click();
    await expect(page).toHaveURL(/.*\/login/);
  });

  test("register page links to login page", async ({ page }) => {
    await page.goto("/register");
    await page.getByRole("link", { name: /Login/i }).click();
    await expect(page).toHaveURL(/.*\/login/);
  });
});
