import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoSeriousViolations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  const blocking = result.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );
  expect(blocking).toEqual([]);
}

test.beforeEach(({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  page.on("console", (message) => {
    if (message.type() === "error") throw new Error(message.text());
  });
});

test("keeps the home page and search accessible", async ({ page }) => {
  await page.goto("/en");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Search tools" }).click();
  await expect(
    page.getByRole("dialog", { name: "Search tools" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps privacy, history, and a representative tool accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/json-formatter");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Privacy & data handling" }).click();
  await expectNoSeriousViolations(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Open execution history" }).click();
  await expectNoSeriousViolations(page);
});

test("keeps time zone selection and DST results keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/time-zone-converter");
  await expectNoSeriousViolations(page);

  const source = page.getByRole("combobox", { name: "Source time zone" });
  await source.focus();
  await page.keyboard.press("Enter");
  const search = page.getByPlaceholder("Search IANA time zones…");
  await expect(search).toBeFocused();
  await expectNoSeriousViolations(page);
  await page.keyboard.type("America/New_York");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(source).toContainText("America/New_York");

  const targets = page.getByRole("combobox", { name: "Target time zones" });
  await targets.focus();
  await page.keyboard.press("Enter");
  await expect(search).toBeFocused();
  await page.keyboard.type("America/Los_Angeles");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Remove America/Los_Angeles" }),
  ).toBeVisible();
  const removeUtc = page.getByRole("button", { name: "Remove UTC" });
  await removeUtc.focus();
  await page.keyboard.press("Enter");
  await expect(removeUtc).not.toBeVisible();

  const input = page.getByLabel("Local date and time");
  await input.focus();
  await page.keyboard.type("2024-11-03T01:30");
  const convert = page.getByRole("button", { name: "Convert" });
  await convert.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Repeated local time")).toBeVisible();
  await expectNoSeriousViolations(page);
});
