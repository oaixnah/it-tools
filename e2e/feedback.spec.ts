import { expect, test, type Page } from "@playwright/test";

const message = "The mobile output panel should stay selected after each run.";

async function stubTurnstile(page: Page) {
  await page.route("**/turnstile/v0/api.js**", async (route) => {
    await route.fulfill({
      contentType: "application/javascript",
      body: `window.turnstile={render:function(_element,options){setTimeout(function(){options.callback("XXXX.DUMMY.TOKEN.XXXX")},0);return "test-widget"},reset:function(){},remove:function(){}};`,
    });
  });
}

test.beforeEach(async ({ page }) => {
  await stubTurnstile(page);
});

test("submits private feedback with authorized email and tool context", async ({
  page,
}) => {
  let payload: Record<string, unknown> | undefined;
  await page.route("**/api/feedback", async (route) => {
    payload = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 202,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, reference: payload.requestId }),
    });
  });
  await page.goto("/en/help?tool=json-formatter");
  await page
    .getByRole("textbox", { name: "Feedback", exact: true })
    .fill(message);
  await page.getByLabel("Contact email (optional)").fill("person@example.com");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(
    page.getByText("Check the fields and complete verification."),
  ).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText(/Feedback received/)).toBeVisible();
  expect(payload).toMatchObject({
    message,
    contactEmail: "person@example.com",
    contactConsent: true,
    toolSlug: "json-formatter",
    pagePath: "/en/help",
    turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
  });
  expect(payload).not.toHaveProperty("attachment");
});

for (const [status, code, text] of [
  [429, "RATE_LIMITED", "Too many submissions"],
  [400, "VERIFICATION_FAILED", "Verification failed"],
  [502, "DELIVERY_FAILED", "Delivery is temporarily unavailable"],
] as const) {
  test(`shows mapped feedback error ${code}`, async ({ page }) => {
    await page.route("**/api/feedback", async (route) => {
      await route.fulfill({
        status,
        headers: status === 429 ? { "Retry-After": "60" } : undefined,
        contentType: "application/json",
        body: JSON.stringify({ ok: false, code }),
      });
    });
    await page.goto("/en/help");
    await page
      .getByRole("textbox", { name: "Feedback", exact: true })
      .fill(message);
    await page.getByRole("button", { name: "Send feedback" }).click();
    await expect(page.getByText(new RegExp(text))).toBeVisible();
  });
}

test("keeps unsent feedback on the current page while offline", async ({
  context,
  page,
}) => {
  await page.goto("/en/help");
  const input = page.getByRole("textbox", { name: "Feedback", exact: true });
  await input.fill(message);
  await context.setOffline(true);
  await expect(
    page.getByText(/Submission is unavailable offline/),
  ).toBeVisible();
  await expect(input).toHaveValue(message);
  await expect(
    page.getByRole("button", { name: "Send feedback" }),
  ).toBeDisabled();
  await context.setOffline(false);
});
