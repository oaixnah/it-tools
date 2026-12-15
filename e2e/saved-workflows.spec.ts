import { expect, test, type Page } from "@playwright/test";

async function chooseTool(page: Page, name: string) {
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name, exact: true }).click();
}

test("manages a strict local workflow across reload and mobile layout", async ({
  page,
}, testInfo) => {
  await page.goto("/en/workflows");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Saved workflows",
  );
  await expect(page.getByText("No workflows saved yet.")).toBeVisible();

  await page.getByLabel("Workflow name").fill("JSON cleanup path");
  await chooseTool(page, "JSON Formatter");
  await chooseTool(page, "YAML Formatter");
  await page.getByRole("button", { name: "Save workflow" }).click();
  await expect(
    page.getByRole("heading", { name: "JSON cleanup path", exact: true }),
  ).toBeVisible();

  await page.reload();
  const heading = page.getByRole("heading", {
    name: "JSON cleanup path",
    exact: true,
  });
  await expect(heading).toBeVisible();
  const card = heading.locator("xpath=ancestor::li[1]");

  const downloadEvent = page.waitForEvent("download");
  await card.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("json-cleanup-path.workflow.json");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const artifact = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(Object.keys(artifact).sort()).toEqual([
    "connections",
    "kind",
    "name",
    "schemaVersion",
    "steps",
  ]);
  expect(JSON.stringify(artifact)).not.toContain("00000000-");

  await card.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Workflow name").fill("JSON release path");
  await page.getByRole("button", { name: "Update workflow" }).click();
  const renamed = page.getByRole("heading", {
    name: "JSON release path",
    exact: true,
  });
  await expect(renamed).toBeVisible();
  const renamedCard = renamed.locator("xpath=ancestor::li[1]");
  await renamedCard.getByRole("button", { name: "Duplicate" }).click();
  await expect(
    page.getByRole("heading", {
      name: "JSON release path (copy)",
      exact: true,
    }),
  ).toBeVisible();
  if (testInfo.project.name === "mobile") {
    await page.mouse.move(0, 0);
    await expect(
      page.locator('section[aria-label^="Notifications"] [data-sonner-toast]'),
    ).toHaveCount(0, { timeout: 15_000 });
  }
  await renamedCard.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete workflow" }).click();
  await expect(renamed).toHaveCount(0);

  if (testInfo.project.name === "mobile") {
    expect(await page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(
      430,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }

  const copyHeading = page.getByRole("heading", {
    name: "JSON release path (copy)",
    exact: true,
  });
  const copyCard = copyHeading.locator("xpath=ancestor::li[1]");
  await copyCard.getByRole("button", { name: "Start workflow" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/);
  const progress = page.getByRole("region", {
    name: "Workflow progress: JSON release path (copy)",
  });
  await expect(progress).toContainText("Step 1 of 2");
  await expect(progress).toContainText("Next: YAML Formatter");
  await page.getByRole("textbox", { name: /Input/ }).fill('{"guided":true}');
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await progress
    .getByRole("button", { name: "Send to YAML Formatter" })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/yaml-formatter$/);
  await expect(page.getByRole("textbox", { name: /Input/ })).toContainText(
    '"guided": true',
  );
  const finalProgress = page.getByRole("region", {
    name: "Workflow progress: JSON release path (copy)",
  });
  await expect(finalProgress).toContainText("Step 2 of 2");
  await finalProgress.getByRole("button", { name: "Finish workflow" }).click();
  await expect(finalProgress).toHaveCount(0);
});
