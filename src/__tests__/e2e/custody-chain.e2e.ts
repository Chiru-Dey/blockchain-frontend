import { test, expect, APIRequestContext, BrowserContext, Page } from "@playwright/test";

/**
 * Full custody-chain E2E flow through a real browser (clicks + keyboard, like a normal user).
 *
 * Scenario:
 *   1. Register mock users for all 5 roles via the API (setup step).
 *   2. Log in as manufacturer in the browser.
 *   3. Create a new product (anchored to the blockchain).
 *   4. Ship: manufacturer -> distributor -> wholesaler -> retailer -> customer.
 *      Each recipient logs in (fresh browser context), confirms receipt, then ships onward.
 *   5. Customer verifies the product on the public verify page -> expects "Genuine Product".
 *
 * Notes:
 *   - Registration is done via API because the register endpoint is cross-origin from the
 *     locally-dev frontend (see existing chainverify-flow.e2e.ts).
 *   - Each user gets a fresh browser context (no shared React Query cache between users).
 *   - Every login, product creation, ship, receive, and verify step is performed through
 *     the browser UI with real clicks and typing.
 *   - Blockchain confirmation is waited for before each transfer/receive is allowed by the UI,
 *     so this test is intentionally slow (it hits a live Sepolia-backed Render API).
 */

const API_BASE = "https://blockchain-api-pgiv.onrender.com";
const PASSWORD = "SecurePass123!";

type Creds = { username: string; password: string; role: string };

// Backend enforces 3 registrations/minute and 5 logins/minute per IP (slowapi).
// Space out auth calls ~25s apart so multiple registrations/logins stay under
// the rolling 60s window, even when other e2e files share the same egress IP.
const AUTH_INTERVAL_MS = 25_000;

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry an auth API call when the backend rate-limits (429) or resets
 * the connection (ECONNRESET). Uses exponential backoff.
 */
async function retryAuthApiCall<T>(
  fn: () => Promise<T>,
  { maxRetries = 5 }: { maxRetries?: number } = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      const isRateLimited =
        message.includes("429") ||
        message.includes("Too Many Requests") ||
        message.includes("ECONNRESET");
      if (!isRateLimited || attempt === maxRetries - 1) throw err;
      const delay = AUTH_INTERVAL_MS * (attempt + 1);
      console.log(
        `Auth rate limited, retrying in ${delay / 1000}s (attempt ${attempt + 1}/${maxRetries})`,
      );
      await sleep(delay);
    }
  }
  throw lastError;
}

const ROLES: string[] = [
  "manufacturer",
  "distributor",
  "wholesaler",
  "retailer",
  "customer",
];

async function registerUser(apiContext: APIRequestContext, role: string): Promise<Creds> {
  const suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const username = `e2e_${role}_${suffix}`;
  return retryAuthApiCall(async () => {
    const res = await apiContext.post(`${API_BASE}/auth/register`, {
      data: { username, password: PASSWORD, role },
    });
    if (res.status() !== 201) {
      const text = await res.text();
      throw new Error(`Registration failed: ${res.status()} ${text}`);
    }
    return { username, password: PASSWORD, role };
  });
}

async function login(context: BrowserContext, creds: Creds): Promise<Page> {
  const page = await context.newPage();
  await page.goto("/login");
  await expect(page.locator("text=Sign In")).toBeVisible({ timeout: 20000 });

  const inputs = page.locator("input");
  await inputs.first().fill(creds.username);
  await inputs.nth(1).fill(creds.password);

  await page.getByRole("button", { name: /Login/i }).click();

  await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 30000 });
  await expect(
    page.getByRole("heading", { name: new RegExp(`Welcome back, ${creds.username}`) })
  ).toBeVisible();

  return page;
}

async function createProduct(
  page: Page,
  name: string,
  brand: string,
  batch: string,
): Promise<{ page: Page; productId: string }> {
  await page.getByRole("button", { name: /Create New Product/i }).click();
  await expect(page).toHaveURL(/.*\/products\/new/, { timeout: 15000 });

  const inputs = page.locator("input");
  await inputs.first().fill(name);
  await inputs.nth(1).fill(brand);
  await inputs.nth(2).fill(batch);

  await page.getByRole("button", { name: /Create & Anchor/i }).click();
  await expect(page.locator("text=Product created!")).toBeVisible({ timeout: 15000 });
  await expect(page).toHaveURL(/\/products\//, { timeout: 20000 });

  const productId = page.url().split("/products/")[1].split("?")[0].split("#")[0];

  await expect(page.locator("text=Confirmed on Sepolia")).toBeVisible({ timeout: 300000 });

  return { page, productId };
}

async function shipProduct(page: Page, recipientUsername: string): Promise<void> {
  // Wait for the TransferDialog to render (appears after a successful receive,
  // once React Query invalidates and refetches the product data).
  const recipientInput = page.locator('input[placeholder="e.g. dist_123"]');

  // Poll for up to 30s; if the UI hangs (as seen manually), reload once.
  let seen = false;
  const pollDeadline = Date.now() + 30000;
  while (Date.now() < pollDeadline && !seen) {
    try {
      seen = await recipientInput.isVisible();
    } catch {
      seen = false;
    }
    if (!seen) await new Promise((r) => setTimeout(r, 2000));
  }

  if (!seen) {
    await page.reload();
    await new Promise((r) => setTimeout(r, 5000));
  }

  await recipientInput.waitFor({ state: "visible", timeout: 60000 });
  await recipientInput.fill(recipientUsername);

  await page.getByRole("button", { name: /Search/i }).click();

  await expect(
    page.getByRole("button", { name: /Ship to Recipient/i })
  ).toBeEnabled({ timeout: 30000 });

  await page.getByRole("button", { name: /Ship to Recipient/i }).click();
  await expect(page.locator("text=/Shipped to/")).toBeVisible({ timeout: 30000 });
}

/**
 * Wait until the receiver's product page shows the "Mark as Received" button.
 * Polls the DOM without reloading; if the button doesn't appear after 30s,
 * reloads once (the UI sometimes doesn't reflect the updated state immediately
 * and needs a refresh, as you observed manually).
 */
async function waitForReceiveButton(page: Page): Promise<void> {
  const pollDeadline = Date.now() + 30000; // 30s of DOM polling
  while (Date.now() < pollDeadline) {
    const btn = page.getByRole("button", { name: /Mark as Received/i });
    if ((await btn.count()) > 0 && (await btn.isEnabled())) return;
    await new Promise((r) => setTimeout(r, 2000));
  }

  // UI may not have auto-updated; reload once and wait for it to settle.
  await page.reload();
  await new Promise((r) => setTimeout(r, 5000));

  const finalDeadline = Date.now() + 300000; // 5 more min after reload
  while (Date.now() < finalDeadline) {
    const btn = page.getByRole("button", { name: /Mark as Received/i });
    if ((await btn.count()) > 0 && (await btn.isEnabled())) return;
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error("Timed out waiting for Mark as Received button");
}

async function receiveProduct(page: Page): Promise<void> {
  await waitForReceiveButton(page);

  await page.getByRole("button", { name: /Mark as Received/i }).click();
  await expect(page.locator("text=Product marked as received!")).toBeVisible({
    timeout: 30000,
  });
}

test.setTimeout(900000);

test.describe("Custody chain E2E (live browser)", () => {
  test(
    "register roles -> mfg creates product -> ship/receive chain -> customer verifies Genuine",
    async ({ browser, request: apiRequest }) => {
      const apiContext: APIRequestContext = apiRequest;
      const users: Creds[] = [];
      for (const role of ROLES) {
        users.push(await registerUser(apiContext, role));
        if (role !== ROLES[ROLES.length - 1]) {
          await sleep(AUTH_INTERVAL_MS);
        }
      }

      const [mfg, distributor, wholesaler, retailer, customer] = users;

      const productName = `E2E Chain Product ${Date.now().toString(36)}`;
      const productBrand = "E2E Brand";
      const productBatch = `B-E2E-${Date.now().toString(36)}`;

      // --- Manufacturer: login, create product ---
      const mfgContext = await browser.newContext();
      const mfgPage = await login(mfgContext, mfg);
      const { productId } = await createProduct(
        mfgPage,
        productName,
        productBrand,
        productBatch,
      );

      // Manufacturer ships to distributor.
      await shipProduct(mfgPage, distributor.username);
      await mfgContext.close();

      // --- Ship/Receive chain: distributor -> wholesaler -> retailer -> customer ---
      const receivers = [distributor, wholesaler, retailer, customer];
      const nextRoles = {
        distributor: wholesaler.username,
        wholesaler: retailer.username,
        retailer: customer.username,
      };

      for (let i = 0; i < receivers.length; i++) {
        const receiver = receivers[i];

        // Receiver logs in with a FRESH browser context (no shared cache).
        const receiverContext = await browser.newContext();
        const receiverPage = await login(receiverContext, receiver);
        await receiverPage.goto(`/products/${productId}`);

        // Wait for the "Mark as Received" button to appear (backend must have
        // processed the SHIPPED transfer and updated owner_id).
        await receiveProduct(receiverPage);

        // If the receiver will ship onward, ship from their page.
        if (receiver.role !== "customer") {
          const nextUsername =
            nextRoles[receiver.role as keyof typeof nextRoles];
          await shipProduct(receiverPage, nextUsername);
        }

        await receiverContext.close();
      }

      // --- Customer verifies on the public verify page ---
      const verifyContext = await browser.newContext();
      const verifyPage = await verifyContext.newPage();
      await verifyPage.goto(`/verify/${productId}`);
      await expect(verifyPage).toHaveURL(`/verify/${productId}`, { timeout: 20000 });
      await expect(
        verifyPage.getByRole("heading", { name: productName })
      ).toBeVisible({ timeout: 30000 });
      await expect(verifyPage.getByText(/Genuine Product/)).toBeVisible({
        timeout: 60000,
      });
      await verifyContext.close();
    }
  );
});
