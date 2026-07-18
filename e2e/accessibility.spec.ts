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
