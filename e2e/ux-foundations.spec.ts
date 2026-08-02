import { expect, test } from "@playwright/test";

test("starts from task cards and keeps the full catalog collapsed", async ({
  page,
}) => {
  await page.goto("/en");
  await expect(
    page.getByRole("heading", { name: "Format and transform data" }),
  ).toBeVisible();
  const catalog = page
    .locator("details")
    .filter({ hasText: "Browse all tools" });
  await expect(catalog).not.toHaveAttribute("open", "");
  await catalog.locator("summary").click();
  await expect(
    catalog.getByRole("link", { name: "Open JSON Formatter" }),
  ).toBeVisible();
});

test("recognizes pasted content and carries it into a recommended tool", async ({
  page,
}) => {
  await page.goto("/en");
  const input = page.getByRole("textbox", { name: "Text to recognize" });
  await input.fill('{"name":"IT Tools","local":true}');
  await expect(page.getByText("Detected as JSON")).toBeVisible();
  await page
    .getByRole("button", { name: "Open with content: JSON Formatter" })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/u);
  await expect(page.getByRole("textbox", { name: /Input/u })).toContainText(
    '"name":"IT Tools"',
  );
});

test("keeps recognized content off the network and out of storage", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  const marker = "HOME_RECOMMENDER_PRIVATE_42";
  const requests: string[] = [];
  page.on("request", (request) => {
    const body = request.postData();
    if (body) requests.push(body);
  });
  await page.goto("/en");
  await page
    .getByRole("textbox", { name: "Text to recognize" })
    .fill(`API_KEY=${marker}\nMODE=local`);
  await expect(
    page.getByText("Detected as dotenv configuration"),
  ).toBeVisible();
  const stored = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  expect(`${requests.join("\n")} ${stored}`).not.toContain(marker);
  await page.getByRole("button", { name: "Clear content" }).click();
  await expect(
    page.getByRole("textbox", { name: "Text to recognize" }),
  ).toHaveValue("");
});

test("searches continuous-workspace targets before handing off", async ({
  page,
}) => {
  await page.goto("/en/tools/json-formatter");
  await page
    .getByRole("textbox", { name: /Input/ })
    .fill('{"name":"IT Tools"}');
  await page.getByRole("button", { name: "Format" }).click();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await workspace
    .getByRole("textbox", { name: "Search compatible tools" })
    .fill("yaml");
  await expect(
    workspace.getByRole("button", { name: "YAML Formatter" }),
  ).toBeVisible();
  await workspace.getByRole("button", { name: "YAML Formatter" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/yaml-formatter$/);
  await expect(page.getByRole("textbox", { name: /Input/ })).toContainText(
    '"name": "IT Tools"',
  );
});

test("uses mobile editor panels and the compact tool action menu", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile");
  await page.goto("/en/tools/json-formatter");
  expect(await page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(430);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(430);
  await expect(page.getByRole("tab", { name: "Input" })).toBeVisible();
  await page.getByRole("textbox", { name: /Input/ }).fill('{"mobile":true}');
  await page.getByRole("button", { name: "Format" }).click();
  await expect(page.getByRole("tab", { name: "Output" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(
    page.getByRole("button", { name: "More actions" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open continuous workspace" }),
  ).toBeVisible();
});

test("undoes and redoes structured input without persisting it", async ({
  page,
}, testInfo) => {
  const marker = "SESSION_ONLY_UNDO_42";
  await page.goto("/en/tools/json-formatter");
  const input = page.getByRole("textbox", { name: /Input/u });
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  await expect(
    page.getByRole("toolbar", { name: "Edit history" }),
  ).toBeVisible();
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();

  await input.fill(`{"value":"${marker}"}`);
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(input).not.toContainText(marker);
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(input).toContainText(marker);

  const stored = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  expect(stored).not.toContain(marker);
  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("keeps content recommendations within the Pixel 7 viewport", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile");
  await page.goto("/en");
  await page
    .getByRole("textbox", { name: "Text to recognize" })
    .fill("https://example.com/path?q=1");
  await expect(page.getByText("Detected as HTTP(S) URL")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(430);
  await expect(
    page.getByRole("button", { name: "Open with content: URL Inspector" }),
  ).toBeVisible();
});

test("opens localized help from navigation", async ({ page }, testInfo) => {
  await page.goto("/en");
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Open navigation" }).click();
  }
  await page.getByRole("link", { name: "Help & feedback" }).click();
  await expect(page).toHaveURL(/\/en\/help$/);
  await expect(
    page.getByRole("heading", { name: "Local, offline, and private" }),
  ).toBeVisible();
});

test("explains Pro value before asking for an account", async ({
  page,
}, testInfo) => {
  await page.goto("/en");
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Open navigation" }).click();
  }
  await page.getByRole("link", { name: "Pro plans" }).click();
  await expect(page).toHaveURL(/\/en\/pro$/);
  await expect(
    page.getByRole("heading", {
      name: "Local work stays free. Pay only for connected capabilities.",
    }),
  ).toBeVisible();
  await expect(page.getByText("USD 5 / month")).toBeVisible();
  await expect(page.getByText("Plan preview · sales not open")).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Team Preview" }),
  ).toBeVisible();
  await expect(page.getByText(/Team is not for sale/)).toBeVisible();
});
