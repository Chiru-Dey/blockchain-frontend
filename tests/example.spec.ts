import { test, expect } from '@playwright/test';

test('Homepage loads correctly', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('ChainVerify')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Supply Chain Verification/i })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get Started' })).toBeVisible();
});

test('Login page loads correctly', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Sign In', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Username')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Login' })).toBeVisible();
});

test('Registration page loads correctly', async ({ page }) => {
  await page.goto('/register');
  await expect(page.getByText('Create Account', { exact: true })).toBeVisible();
  await expect(page.locator('input[required]')).toHaveCount(2);
  await expect(page.locator('select')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register' })).toBeVisible();
});
test('Homepage is responsive on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });

  await page.goto('/');

  await expect(page.getByText('ChainVerify')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Supply Chain Verification/i })
  ).toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth >
      document.documentElement.clientWidth;
  });

  expect(hasHorizontalOverflow).toBe(false);
});


test('Login form required field validation', async ({ page }) => {
  await page.goto('/login');

  await page.getByRole('button', { name: 'Login' }).click();

  const username = page.getByLabel('Username');

  const isRequired = await username.evaluate(
    (element) => (element as HTMLInputElement).validity.valueMissing
  );

  expect(isRequired).toBe(true);
});

test('Registration password minimum length validation', async ({ page }) => {
  await page.goto('/register');

  await page.locator('input').nth(0).fill('testuser');

  const password = page.locator('input[type="password"]');
  await password.fill('12345');

  await page.getByRole('button', { name: 'Register' }).click();

  const isTooShort = await password.evaluate(
    (element) => (element as HTMLInputElement).validity.tooShort
  );

  expect(isTooShort).toBe(true);
});


test('Dashboard loads for authenticated manufacturer', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'playwright-test-token');
  });

  await page.route('**/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'test-user-1',
        username: 'testmanufacturer',
        role: 'manufacturer',
      }),
    });
  });

  await page.goto('/dashboard');

  await expect(
    page.getByText('Welcome back, testmanufacturer')
  ).toBeVisible();

  await expect(
    page.getByText('Your Role')
  ).toBeVisible();

  await expect(
    page.getByRole('button', { name: /Create New Product/i })
  ).toBeVisible();
});

test('Products page displays empty state', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'playwright-test-token');
  });

  await page.route('**/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'test-user-1',
        username: 'testmanufacturer',
        role: 'manufacturer',
      }),
    });
  });

  await page.route('**/products?*', async (route) => {
  await route.fulfill({
    status: 200,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify({
      items: [],
      has_more: false,
    }),
  });
});

  await page.goto('/products');

  await expect(
    page.getByRole('heading', { name: 'Products' })
  ).toBeVisible();

  await expect(
    page.getByText(/No products found/i)
  ).toBeVisible();

  await expect(
    page.getByRole('link', { name: /New Product/i })
  ).toBeVisible();
});

