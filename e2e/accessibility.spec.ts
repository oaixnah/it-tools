import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

import { createJpeg, createTransparentPng } from "./image-fixture";

async function expectNoSeriousViolations(page: Page, include?: string) {
  const builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]);
  if (include) builder.include(include);
  const result = await builder.analyze();
  const blocking = result.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );
  expect(blocking).toEqual([]);
}

async function chooseKeyboardOption(
  page: Page,
  label: string,
  optionName: string,
) {
  const trigger = page.getByLabel(label);
  await trigger.focus();
  await page.keyboard.press("Enter");
  const option = page.getByRole("option", { name: optionName, exact: true });
  await expect(option).toBeVisible();
  await option.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toContainText(optionName);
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
  await page
    .getByRole("textbox", { name: "Text to recognize" })
    .fill('{"accessible":true}');
  const recommendation = page.getByRole("button", {
    name: "Open with content: JSON Formatter",
  });
  await expect(recommendation).toBeVisible();
  await recommendation.focus();
  await expect(recommendation).toBeFocused();
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Search tools" }).click();
  await expect(
    page.getByRole("dialog", { name: "Search tools" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps help and the continuous workspace accessible", async ({ page }) => {
  await page.goto("/en/help");
  await expectNoSeriousViolations(page);

  await page.goto("/en/pro");
  await expectNoSeriousViolations(page);

  await page.goto("/en/tools/json-formatter");
  await page.getByRole("textbox", { name: /Input/ }).fill('{"ok":true}');
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expectNoSeriousViolations(page);
});

test("keeps saved workflow creation keyboard accessible", async ({ page }) => {
  await page.route("**/api/account/access", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: false, code: "UNAVAILABLE" }),
    }),
  );
  await page.goto("/en/workflows");
  await expectNoSeriousViolations(page);

  await page.getByLabel("Workflow name").fill("Accessible workflow");
  const picker = page.getByRole("combobox");
  await picker.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "JSON Formatter", exact: true }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
  await page
    .getByRole("option", { name: "JSON Formatter", exact: true })
    .click();
  await page.getByRole("combobox").click();
  await page
    .getByRole("option", { name: "YAML Formatter", exact: true })
    .click();
  await page.getByRole("button", { name: "Save workflow" }).click();
  await expect(
    page.getByRole("heading", { name: "Accessible workflow", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Workflow saved")).toBeHidden({ timeout: 6_000 });
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Start workflow" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/);
  await expect(page.getByText("Workflow saved")).toBeHidden({ timeout: 6_000 });
  await expectNoSeriousViolations(page);
  await page.getByRole("textbox", { name: /Input/ }).fill('{"a11y":true}');
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await page
    .getByRole("region", { name: "Workflow progress: Accessible workflow" })
    .getByRole("button", { name: "Send to YAML Formatter" })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/yaml-formatter$/);
  await expect(page).toHaveTitle(/YAML Formatter/);
  await expectNoSeriousViolations(page);
});

test("keeps privacy, history, and a representative tool accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/json-formatter");
  await page.getByRole("textbox", { name: /Input/u }).fill('{"undo":true}');
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeEnabled();
  await undo.focus();
  await expect(undo).toBeFocused();
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Privacy & data handling" }).click();
  await expectNoSeriousViolations(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Open execution history" }).click();
  await expectNoSeriousViolations(page);
});

test("keeps Unicode inspection history keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/unicode-inspector");
  await page.getByRole("button", { name: "Invisible characters" }).click();
  await page
    .getByRole("textbox", { name: "Text to inspect" })
    .fill("accessible\u200b");
  const undo = page
    .getByRole("toolbar", { name: "Edit history" })
    .getByRole("button", { name: "Undo" });
  await undo.focus();
  await expect(undo).toBeFocused();
  await expectNoSeriousViolations(page);
});

test("keeps Base text history keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/base-encoder");
  await page
    .getByRole("textbox", { name: "Input", exact: true })
    .fill("accessible base text");
  const undo = page
    .getByRole("toolbar", { name: "Edit history" })
    .getByRole("button", { name: "Undo" });
  await undo.focus();
  await expect(undo).toBeFocused();
  await expectNoSeriousViolations(page);
});

test("keeps Mail text history keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/mail-encoding");
  await page
    .getByRole("textbox", { name: "Input", exact: true })
    .fill("accessible mail text");
  const undo = page
    .getByRole("toolbar", { name: "Edit history" })
    .getByRole("button", { name: "Undo" });
  await undo.focus();
  await expect(undo).toBeFocused();
  await expectNoSeriousViolations(page);
});

test("keeps Compression text history keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/compression");
  await page
    .getByRole("textbox", { name: "Text to compress" })
    .fill("accessible compression text");
  const undo = page
    .getByRole("toolbar", { name: "Edit history" })
    .getByRole("button", { name: "Undo" });
  await undo.focus();
  await expect(undo).toBeFocused();
  await expectNoSeriousViolations(page);
});

test("keeps Binary Serialization history keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/binary-serialization");
  await page
    .getByRole("textbox", { name: "Extended JSON input" })
    .fill('{"accessible":true}');
  const undo = page
    .getByRole("toolbar", { name: "Edit history" })
    .nth(1)
    .getByRole("button", { name: "Undo" });
  await undo.focus();
  await expect(undo).toBeFocused();
  await expectNoSeriousViolations(page);
});

test("keeps structured file import and overwrite confirmation accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/json-formatter");
  const chooseFile = page.getByRole("button", {
    name: "Choose file",
    exact: true,
  });
  await chooseFile.focus();
  await expect(chooseFile).toBeFocused();
  await expectNoSeriousViolations(page);

  await page.getByRole("textbox", { name: /Input/u }).fill('{"keep":true}');
  await page.getByLabel("Choose file · JSON").setInputFiles({
    name: "accessible.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"next":true}'),
  });
  const dialog = page.getByRole("dialog", {
    name: "Replace the current input?",
  });
  await expect(dialog).toBeVisible();
  await expectNoSeriousViolations(page);
  await dialog.getByRole("button", { name: "Cancel" }).focus();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
});

test("keeps explicit multi-input file confirmation accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/text-diff");
  await page.getByLabel("right upload").setInputFiles({
    name: "accessible.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("accessible replacement"),
  });
  const dialog = page.getByRole("dialog", {
    name: "Replace “Changed text”?",
  });
  await expect(dialog).toBeVisible();
  await expectNoSeriousViolations(page);
  await dialog.getByRole("button", { name: "Replace field" }).focus();
  await expect(
    dialog.getByRole("button", { name: "Replace field" }),
  ).toBeFocused();
});

test("keeps shared text file confirmation accessible", async ({ page }) => {
  await page.goto("/en/tools/text-statistics");
  await page.getByLabel("Upload text file").setInputFiles({
    name: "accessible.log",
    mimeType: "text/plain",
    buffer: Buffer.from("accessible text"),
  });
  const dialog = page.getByRole("dialog", { name: "Replace “Input”?" });
  await expect(dialog).toBeVisible();
  await expectNoSeriousViolations(page);
  await dialog.getByRole("button", { name: "Cancel" }).focus();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
});

test("keeps custom text file confirmation accessible", async ({ page }) => {
  await page.goto("/en/tools/regex-tester");
  await page.getByLabel("Upload text file").setInputFiles({
    name: "accessible.log",
    mimeType: "text/plain",
    buffer: Buffer.from("accessible regex text"),
  });
  const dialog = page.getByRole("dialog", {
    name: "Replace “Test text”?",
  });
  await expect(dialog).toBeVisible();
  await expectNoSeriousViolations(page);
  await dialog.getByRole("button", { name: "Replace field" }).focus();
  await expect(
    dialog.getByRole("button", { name: "Replace field" }),
  ).toBeFocused();
});

test("keeps sensitive package confirmation accessible", async ({ page }) => {
  await page.goto("/en/tools/aes-gcm");
  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Decrypt" }).click();
  await page.getByLabel("AES-GCM JSON package").fill("existing");
  await page.getByLabel("Import JSON package").setInputFiles({
    name: "accessible.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"accessible":true}'),
  });
  const dialog = page.getByRole("dialog", {
    name: "Replace “AES-GCM JSON package”?",
  });
  await expect(dialog).toBeVisible();
  await expectNoSeriousViolations(page);
  await dialog.getByRole("button", { name: "Cancel" }).focus();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
});

test("keeps advanced data editor history keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/data-diff");
  const left = page.getByRole("textbox", { name: "Left input" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" }).first();
  const undo = toolbar.getByRole("button", { name: "Undo" });
  const redo = toolbar.getByRole("button", { name: "Redo" });
  await left.fill('{"accessible":true}');
  await undo.focus();
  await expect(undo).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(redo).toBeEnabled();
  await expectNoSeriousViolations(page);
});

test("keeps advanced text editor history keyboard accessible", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const cases = [
    ["code-formatter", /Input/u, 0],
    ["markdown-workbench", /Markdown · example\.md/u, 0],
    ["regex-tester", "Test text", 0],
    ["merge-conflict-resolver", "Conflicted text", 0],
    ["text-case-converter", "Input", 0],
    ["line-processor", "Input", 0],
    ["text-statistics", "Input", 0],
    ["text-diff", "Original", 0],
    ["text-diff", "Changed", 1],
    ["text-escape", "Input", 0],
    ["text-generator", "Input", 0],
    ["url-encoder", "Input", 0],
    ["punycode-converter", "Domain or label", 0],
  ] as const;

  for (const [slug, label, toolbarIndex] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await editor.fill("accessible edit");
    await undo.focus();
    await expect(undo).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(redo).toBeEnabled();
    await expectNoSeriousViolations(page);
  }
});

test("keeps developer text editor history keyboard accessible", async ({
  page,
}) => {
  const cases = [
    ["commit-message-builder", "Body (optional)", 0],
    ["conventional-commit-validator", "Conventional Commit message", 0],
    ["curl-request-converter", "cURL command", 0],
  ] as const;

  async function verifyEditor(label: string, toolbarIndex: number) {
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await editor.fill("accessible developer edit");
    await undo.focus();
    await expect(undo).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(redo).toBeEnabled();
    await expectNoSeriousViolations(page);
  }

  for (const [slug, label, toolbarIndex] of cases) {
    await page.goto(`/en/tools/${slug}`);
    await verifyEditor(label, toolbarIndex);
  }

  await page.goto("/en/tools/git-command-builder");
  await page.getByRole("combobox", { name: "Workflow" }).click();
  await page.getByRole("option", { name: "Stage and commit" }).click();
  await verifyEditor("Conventional Commit message", 0);
  await verifyEditor("Pathspecs (one per line)", 1);
});

test("keeps DevOps configuration editor history keyboard accessible", async ({
  page,
}) => {
  const cases = [
    ["env-inspector", "dotenv input"],
    ["dockerfile-analyzer", "Dockerfile input"],
    ["docker-compose-analyzer", "Docker Compose YAML input"],
    ["kubernetes-manifest-analyzer", "Kubernetes YAML input"],
  ] as const;

  for (const [slug, label] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" });
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await editor.fill("accessible DevOps edit");
    await undo.focus();
    await expect(undo).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(redo).toBeEnabled();
    await expectNoSeriousViolations(page);
  }
});

test("keeps HTTP configuration editor history keyboard accessible", async ({
  page,
}) => {
  const cases = [
    ["cache-control-analyzer", "HTTP fields containing Cache-Control", 0],
    ["cors-analyzer", "Response CORS fields", 0],
    ["cors-analyzer", "Request fields (optional)", 1],
    ["http-header-analyzer", "HTTP field section", 0],
    ["http-request-builder", "Raw body (optional)", 0],
  ] as const;

  for (const [slug, label, toolbarIndex] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await editor.fill("accessible HTTP configuration edit");
    await undo.focus();
    await expect(undo).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(redo).toBeEnabled();
    await expectNoSeriousViolations(page);
  }
});

test("keeps remaining explicit text history keyboard accessible", async ({
  page,
}) => {
  const cases = [
    ["database-connection-inspector", "Database connection string"],
    ["gitignore-generator", "Custom patterns"],
  ] as const;

  for (const [slug, label] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" });
    await editor.fill("accessible remaining history edit");
    await toolbar.getByRole("button", { name: "Undo" }).focus();
    await page.keyboard.press("Enter");
    await expect(toolbar.getByRole("button", { name: "Redo" })).toBeEnabled();
    await expectNoSeriousViolations(page);
  }

  await page.goto("/en/tools/request-code-generator");
  await page.getByRole("checkbox", { name: "Include request body" }).click();
  const body = page.getByRole("textbox", { name: "Raw body" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  await body.fill("accessible request body edit");
  await toolbar.getByRole("button", { name: "Undo" }).focus();
  await page.keyboard.press("Enter");
  await expect(toolbar.getByRole("button", { name: "Redo" })).toBeEnabled();
  await expectNoSeriousViolations(page);
});

test("keeps Hash file batch selection and results accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/hash-hmac");
  await page.getByLabel("Input type").click();
  await page.getByRole("option", { name: "File batch" }).click();
  await page.getByLabel("Choose batch files").setInputFiles([
    {
      name: "first.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("same"),
    },
    {
      name: "copy.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("same"),
    },
  ]);
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Calculate batch" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await expectNoSeriousViolations(page);
});

test("keeps SRI file batch selection and results accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/sri-integrity");
  await page.getByLabel("Input type").click();
  await page.getByRole("option", { name: "File batch" }).click();
  await page.getByLabel("Choose SRI batch files").setInputFiles([
    {
      name: "app.js",
      mimeType: "application/javascript",
      buffer: Buffer.from("app"),
    },
    {
      name: "style.css",
      mimeType: "text/css",
      buffer: Buffer.from("style"),
    },
  ]);
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Generate batch metadata" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await expectNoSeriousViolations(page);
});

test("keeps number representation modes keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/number-base-converter");
  await expectNoSeriousViolations(page);

  const mode = page.getByRole("combobox", { name: "Conversion mode" });
  await mode.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "Integer bases" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(mode).toContainText("Two's complement");

  const input = page.getByLabel("Input value");
  await input.focus();
  await page.keyboard.type("255");
  const convert = page.getByRole("button", { name: "Convert" });
  await convert.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Unsigned decimal" }),
  ).toHaveFieldValue("255");
  await expect(
    page.getByRole("textbox", { name: "Signed decimal", exact: true }),
  ).toHaveFieldValue("255");
  await expectNoSeriousViolations(page);
});

test("keeps unit conversion keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/unit-converter");
  await expectNoSeriousViolations(page);

  const category = page.getByRole("combobox", { name: "Unit category" });
  await category.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "Length" })).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(category).toContainText("Area");

  const input = page.getByLabel("Input value");
  await input.focus();
  await page.keyboard.type("1");
  const convert = page.getByRole("button", { name: "Convert", exact: true });
  await convert.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Converted value" }),
  ).toHaveFieldValue("10.7639104167");
  await expectNoSeriousViolations(page);
});

test("keeps math calculations keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/math-calculator");
  await expectNoSeriousViolations(page);

  const category = page.getByRole("combobox", {
    name: "Calculation category",
  });
  await category.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "Percentage" })).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(category).toContainText("Ratio");

  await page.getByLabel("Left ratio term").focus();
  await page.keyboard.type("12");
  await page.getByLabel("Right ratio term").focus();
  await page.keyboard.type("18");
  const calculate = page.getByRole("button", {
    name: "Calculate",
    exact: true,
  });
  await calculate.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Simplified ratio" }),
  ).toHaveFieldValue("2:3");
  await expectNoSeriousViolations(page);
});

test("keeps network calculations keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/network-calculator");
  await expectNoSeriousViolations(page);

  const category = page.getByRole("combobox", {
    name: "Calculation category",
  });
  await category.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "Required bandwidth" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(category).toContainText("Download time");

  await page.getByLabel("Data size").focus();
  await page.keyboard.type("1");
  await page.getByRole("textbox", { name: "Bandwidth", exact: true }).focus();
  await page.keyboard.type("100");
  const calculate = page.getByRole("button", {
    name: "Calculate",
    exact: true,
  });
  await calculate.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Download duration (s)" }),
  ).toHaveFieldValue("85.89934592");
  await expectNoSeriousViolations(page);
});

test("keeps Unix permission modes keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/unix-permissions");
  await expectNoSeriousViolations(page);

  const mode = page.getByRole("combobox", { name: "Operation mode" });
  await mode.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "Convert permission mode" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(mode).toContainText("Apply chmod expression");

  await page.getByLabel("Base permission mode").focus();
  await page.keyboard.type("0644");
  await page.getByLabel("chmod expression").focus();
  await page.keyboard.type("u+x");
  const calculate = page.getByRole("button", { name: "Calculate" });
  await calculate.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Four-digit octal" }),
  ).toHaveFieldValue("0744");
  await expect(
    page.getByRole("textbox", { name: "Symbolic permissions" }),
  ).toHaveFieldValue("rwxr--r--");
  await expectNoSeriousViolations(page);
});

test("keeps SemVer modes keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/semver");
  await expectNoSeriousViolations(page);

  const mode = page.getByRole("combobox", { name: "Operation mode" });
  await mode.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "Compare versions" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(mode).toContainText("Test version range");

  await page.getByLabel("Version to test").focus();
  await page.keyboard.type("2.1.0");
  await page.getByLabel("Version range").focus();
  await page.keyboard.type("^2.0.0");
  const run = page.getByRole("button", { name: "Run" });
  await run.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Satisfies range" }),
  ).toHaveFieldValue("Yes");
  await expect(
    page.getByRole("textbox", { name: "Matched alternative" }),
  ).toHaveFieldValue("1");
  await expectNoSeriousViolations(page);
});

test("keeps Cron generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/cron");
  await expectNoSeriousViolations(page);

  const mode = page.getByRole("combobox", { name: "Input mode" });
  await mode.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "Full expression" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(mode).toContainText("Five-field builder");

  await page.getByLabel("Minute").focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("0");
  await page.getByLabel("Hour").focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("9");
  const run = page.getByRole("button", { name: "Generate and preview" });
  await run.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Normalized expression" }),
  ).toHaveFieldValue("0 9 * * *");
  await expectNoSeriousViolations(page);
});

test("keeps Unix time conversion keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/unix-time-converter");
  await expectNoSeriousViolations(page);

  const input = page.getByLabel("Time value");
  await input.focus();
  await page.keyboard.type("1704067200.123");
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("textbox", { name: "Unix seconds" }),
  ).toHaveFieldValue("1704067200.123");
  await expect(
    page.getByRole("textbox", { name: "ISO 8601 (UTC)" }),
  ).toHaveFieldValue("2024-01-01T00:00:00.123Z");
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

test("keeps date difference and age calculations keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/date-difference");
  await expectNoSeriousViolations(page);

  const mode = page.getByRole("combobox", { name: "Calculation type" });
  await mode.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "Date difference" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(mode).toContainText("Age");

  const birthDate = page.getByLabel("Birth date");
  await birthDate.focus();
  await page.keyboard.type("2000-02-29");
  const asOfDate = page.getByLabel("As-of date");
  await asOfDate.focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("2001-02-28");
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("textbox", { name: "Complete age" }),
  ).toHaveFieldValue("1 years, 0 months, 0 days");
  await expect(
    page.getByRole("textbox", { name: "Total days" }),
  ).toHaveFieldValue("365");
  await expectNoSeriousViolations(page);
});

test("keeps countdown execution keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/countdown");
  await expectNoSeriousViolations(page);

  const target = page.getByLabel("Target local date and time");
  await target.focus();
  await page.keyboard.type("2099-01-01T00:00:00");
  await page.keyboard.press("Enter");

  await expect(page.getByText("Until target", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Target instant" }),
  ).not.toHaveFieldValue("");
  await expectNoSeriousViolations(page);
});

test("keeps business day calculations keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/business-day");
  await expectNoSeriousViolations(page);

  const mode = page.getByRole("combobox", { name: "Calculation type" });
  await mode.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "Range count" })).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(mode).toContainText("Date shift");

  const start = page.getByLabel("Start date");
  await start.focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("2024-07-05");
  const amount = page.getByLabel("Business days to shift");
  await amount.focus();
  await page.keyboard.type("2");
  const sunday = page.getByLabel("Sunday");
  await sunday.focus();
  await page.keyboard.press("Space");
  await expect(sunday).toHaveAttribute("data-state", "unchecked");
  const holidays = page.getByLabel("Holidays");
  await holidays.focus();
  await page.keyboard.type("2024-07-08");
  const calculate = page.getByRole("button", { name: "Calculate" });
  await calculate.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("textbox", { name: "Result date" }),
  ).toHaveFieldValue("2024-07-09");
  await expect(
    page.getByRole("textbox", { name: "Skipped weekend days" }),
  ).toHaveFieldValue("1");
  await expect(
    page.getByRole("textbox", { name: "Skipped holiday days" }),
  ).toHaveFieldValue("1");
  await expectNoSeriousViolations(page);
});

test("keeps HTTP header analysis keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/http-header-analyzer");
  await expectNoSeriousViolations(page);

  const input = page.getByLabel("HTTP field section");
  await input.focus();
  await page.keyboard.type("Cache-Control: no-store");
  const analyze = page.getByRole("button", { name: "Analyze" });
  await analyze.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByText("No structural or cookie warnings found."),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps dotenv inspection keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/env-inspector");
  await expectNoSeriousViolations(page);

  const input = page.getByLabel("dotenv input");
  await input.focus();
  await page.keyboard.type("PUBLIC_NAME=demo");
  await page.keyboard.press("Enter");
  await page.keyboard.type("API_TOKEN=secret");
  const inspect = page.getByRole("button", { name: "Inspect" });
  await inspect.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("[hidden]")).toHaveCount(2);
  const reveal = page
    .getByRole("button", { name: "Reveal variable value" })
    .first();
  await reveal.focus();
  await page.keyboard.press("Enter");
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Inspection results" }),
  });
  await expect(results.getByText("demo", { exact: true })).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps database connection inspection keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/database-connection-inspector");
  await expectNoSeriousViolations(page);

  const dialect = page.getByRole("combobox", { name: "Database dialect" });
  await dialect.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "PostgreSQL" })).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(dialect).toContainText("MySQL");

  const input = page.getByLabel("Database connection string");
  await input.focus();
  await page.keyboard.type(
    "mysql://demo:secret@localhost/app?ssl-mode=VERIFY_IDENTITY",
  );
  const inspect = page.getByRole("button", { name: "Inspect" });
  await inspect.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("[hidden]")).toHaveCount(6);
  const reveal = page
    .getByRole("button", { name: "Reveal component value" })
    .first();
  await reveal.focus();
  await page.keyboard.press("Enter");
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Inspection results" }),
  });
  await expect(results.getByText("mysql", { exact: true })).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps SQL DDL generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/sql-ddl-generator");
  await expectNoSeriousViolations(page);

  const dialect = page.getByRole("combobox", { name: "Database dialect" });
  await dialect.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "PostgreSQL" })).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(dialect).toContainText("MySQL");

  await page.getByLabel("Table name").focus();
  await page.keyboard.type("order");
  await page.getByLabel("Column name 1").focus();
  await page.keyboard.type("select");
  await chooseKeyboardOption(page, "Logical type 1", "Integer");
  await page.getByLabel("Primary key 1").focus();
  await page.keyboard.press("Space");
  const generate = page.getByRole("button", { name: "Generate DDL" });
  await generate.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("textbox", { name: "Generated SQL DDL" }),
  ).toContainText("CREATE TABLE `order`");
  await expectNoSeriousViolations(page);
});

test("keeps Data to SQL generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/data-to-sql");
  await expectNoSeriousViolations(page);

  const dialect = page.getByRole("combobox", { name: "Database dialect" });
  await dialect.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "PostgreSQL" })).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(dialect).toContainText("MySQL");

  await page.getByLabel("Table name").focus();
  await page.keyboard.type("people");
  await page.getByRole("textbox", { name: "CSV, TSV, or JSON data" }).focus();
  await page.keyboard.type("name,active");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Ada,true");
  const generate = page.getByRole("button", { name: "Generate SQL" });
  await generate.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Generated SQL INSERT" }),
  ).toContainText("INSERT INTO `people`");
  await expectNoSeriousViolations(page);
});

test("keeps image resizing keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/image-resizer");
  const png = await createTransparentPng(page);
  await page.getByLabel("Choose image").setInputFiles([
    { name: "accessible-first.png", mimeType: "image/png", buffer: png },
    { name: "accessible-second.png", mimeType: "image/png", buffer: png },
  ]);
  await expectNoSeriousViolations(page);
  await page.getByLabel("Target width").focus();
  await page.getByLabel("Target width").fill("4");
  const mode = page.getByRole("combobox", { name: "Resize mode" });
  await mode.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "Fit within bounds" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const resize = page.getByRole("button", { name: "Resize 2 images" });
  await resize.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download 2 successful results (ZIP)" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expectNoSeriousViolations(page, '[role="dialog"][aria-labelledby]');
});

test("keeps image compression keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/image-compressor");
  const jpeg = await createJpeg(page);
  await page.getByLabel("Choose image").setInputFiles([
    {
      name: "accessible-first.jpg",
      mimeType: "image/jpeg",
      buffer: jpeg,
    },
    {
      name: "accessible-second.jpg",
      mimeType: "image/jpeg",
      buffer: jpeg,
    },
  ]);
  await expectNoSeriousViolations(page);
  await page.getByLabel("JPEG / WebP quality").focus();
  await page.getByLabel("JPEG / WebP quality").fill("50");
  const compress = page.getByRole("button", { name: "Compress 2 images" });
  await compress.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download 2 successful results (ZIP)" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps image format conversion keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/image-format-converter");
  const png = await createTransparentPng(page);
  await page.getByLabel("Choose image").setInputFiles([
    { name: "accessible-first.png", mimeType: "image/png", buffer: png },
    { name: "accessible-second.png", mimeType: "image/png", buffer: png },
  ]);
  await expectNoSeriousViolations(page);
  const format = page.getByRole("combobox", { name: "Output format" });
  await format.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "WebP" })).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  const convert = page.getByRole("button", { name: "Convert 2 images" });
  await convert.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download 2 successful results (ZIP)" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps image crop and rotation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/image-crop-rotate");
  const jpeg = await createJpeg(page);
  await page.getByLabel("Choose image").setInputFiles([
    { name: "accessible-first.jpg", mimeType: "image/jpeg", buffer: jpeg },
    { name: "accessible-second.jpg", mimeType: "image/jpeg", buffer: jpeg },
  ]);
  await page.getByLabel("Crop width").fill("4");
  await page.getByLabel("Crop height").fill("3");
  await expectNoSeriousViolations(page);
  const rotation = page.getByRole("combobox", { name: "Clockwise rotation" });
  await rotation.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("option", { name: "0°", exact: true }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, '[role="listbox"]');
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const run = page.getByRole("button", { name: "Crop and rotate 2 images" });
  await run.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download 2 successful results (ZIP)" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps Dockerfile analysis keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/dockerfile-analyzer");
  await expectNoSeriousViolations(page);

  const input = page.getByLabel("Dockerfile input");
  await input.focus();
  await page.keyboard.type("FROM alpine:3.21");
  await page.keyboard.press("Enter");
  await page.keyboard.type("USER 1000");
  await page.getByLabel("Upload Dockerfile").setInputFiles({
    name: "Dockerfile",
    mimeType: "text/plain",
    buffer: Buffer.from("FROM scratch"),
  });
  await expectNoSeriousViolations(page, '[role="dialog"]');
  await page.getByRole("button", { name: "Cancel" }).click();
  const analyze = page.getByRole("button", { name: "Analyze" });
  await analyze.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("[hidden]")).toHaveCount(2);
  const reveal = page
    .getByRole("button", { name: "Reveal instruction argument" })
    .first();
  await reveal.focus();
  await page.keyboard.press("Enter");
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Analysis results" }),
  });
  await expect(results.getByText("alpine:3.21", { exact: true })).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps Docker Compose analysis keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/docker-compose-analyzer");
  await expectNoSeriousViolations(page);

  const input = page.getByLabel("Docker Compose YAML input");
  await input.focus();
  await page.keyboard.type("services:");
  await page.keyboard.press("Enter");
  await page.keyboard.type("  web:");
  await page.keyboard.press("Enter");
  await page.keyboard.type("    image: nginx:1.27");
  const analyze = page.getByRole("button", { name: "Analyze" });
  await analyze.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("[hidden]")).toHaveCount(1);
  const reveal = page
    .getByRole("button", { name: "Reveal field value" })
    .first();
  await reveal.focus();
  await page.keyboard.press("Enter");
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Analysis results" }),
  });
  await expect(results.getByText("nginx:1.27", { exact: true })).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps Kubernetes manifest analysis keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/kubernetes-manifest-analyzer");
  const input = page.getByLabel("Kubernetes YAML input");
  await input.fill(
    "apiVersion: v1\nkind: Pod\nmetadata: { name: web }\nspec:\n  containers:\n    - name: web\n      image: nginx:latest",
  );
  const analyze = page.getByRole("button", { name: "Analyze" });
  await analyze.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("K8S_LATEST_IMAGE")).toBeVisible();

  const reveal = page
    .getByRole("button", { name: "Reveal field value" })
    .last();
  await reveal.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("nginx:latest", { exact: true })).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps IP address inspection keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/ip-address-inspector");
  await expectNoSeriousViolations(page);

  const input = page.getByRole("textbox", { name: "IP address" });
  await input.focus();
  await page.keyboard.type("2001:db8::1");
  await page.keyboard.press("Enter");

  await expect(page.getByText("Documentation", { exact: true })).toBeVisible();
  const copy = page.getByRole("button", {
    name: "Copy value: Canonical form",
  });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps CIDR subnet calculation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/cidr-subnet-calculator");
  await expectNoSeriousViolations(page);

  const input = page.getByRole("textbox", { name: "CIDR network" });
  await input.focus();
  await page.keyboard.type("2001:db8::1/64");
  await page.keyboard.press("Enter");

  await expect(page.getByText("2001:db8::/64")).toBeVisible();
  await expect(
    page.getByText("18446744073709551616", { exact: true }),
  ).toBeVisible();
  const copy = page.getByRole("button", {
    name: "Copy value: Canonical CIDR",
  });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps IP range conversion keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/ip-range-converter");
  await expectNoSeriousViolations(page);

  await page
    .getByRole("textbox", { name: "First address" })
    .fill("2001:db8::3");
  const last = page.getByRole("textbox", { name: "Last address" });
  await last.focus();
  await page.keyboard.type("2001:db8::12");
  await page.keyboard.press("Enter");

  await expect(page.getByText("2001:db8::8/125")).toBeVisible();
  const copy = page.getByRole("button", {
    name: "Copy value: Minimal CIDR set",
  });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps CIDR matching keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/cidr-matcher");
  await expectNoSeriousViolations(page);

  await page
    .getByRole("textbox", { name: "Target CIDR" })
    .fill("2001:db8::1/64");
  await page
    .getByRole("textbox", { name: "IP addresses (one per line)" })
    .fill("2001:db8::\n2001:db8::ffff\n2001:db8:0:1::");
  const run = page.getByRole("button", { name: "Run" });
  await run.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("2001:db8::/64")).toBeVisible();
  const copy = page.getByRole("button", {
    name: "Copy value: Canonical target CIDR",
  });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps meta tag generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/meta-tag-generator");
  await expectNoSeriousViolations(page);

  const title = page.getByRole("textbox", { name: "Page title" });
  await title.focus();
  await page.keyboard.type("Accessible local metadata");
  const generate = page.getByRole("button", { name: "Generate tags" });
  await generate.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByText("<title>Accessible local metadata</title>", {
      exact: false,
    }),
  ).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy HTML" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps Web App Manifest generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/web-app-manifest-generator");
  await expectNoSeriousViolations(page);

  const name = page.getByRole("textbox", { name: "Application name" });
  await name.focus();
  await page.keyboard.type("Accessible App");
  await page.getByRole("textbox", { name: "Short name" }).fill("A11y App");
  const generate = page.getByRole("button", { name: "Generate manifest" });
  await generate.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("manifest-output")).toContainText(
    '"name": "Accessible App"',
  );
  await page.getByRole("button", { name: "Copy JSON" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps JSON-LD analysis keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/json-ld-workbench");
  await expectNoSeriousViolations(page);

  const source = page.getByRole("textbox", { name: "JSON-LD source" });
  await source.fill(
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Accessible structured data",
    }),
  );
  const history = page.getByRole("toolbar", { name: "Edit history" });
  const undo = history.getByRole("button", { name: "Undo" });
  const redo = history.getByRole("button", { name: "Redo" });
  await undo.focus();
  await page.keyboard.press("Enter");
  await expect(redo).toBeEnabled();
  await redo.focus();
  await page.keyboard.press("Enter");
  const analyze = page.getByRole("button", { name: "Analyze JSON-LD" });
  await analyze.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByText("Accessible structured data", { exact: true }),
  ).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy JSON-LD" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps robots.txt analysis keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/robots-txt-workbench");
  await expectNoSeriousViolations(page);

  const source = page.getByRole("textbox", { name: "robots.txt source" });
  await source.fill("User-agent: *\nDisallow: /private/\n");
  const analyze = page.getByRole("button", { name: "Analyze robots.txt" });
  await analyze.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("No local structural issues.")).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy robots.txt" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps Sitemap XML analysis keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/sitemap-workbench");
  await expectNoSeriousViolations(page);

  const source = page.getByRole("textbox", { name: "Sitemap XML source" });
  await source.fill(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/accessible</loc></url></urlset>',
  );
  const analyze = page.getByRole("button", { name: "Analyze Sitemap XML" });
  await analyze.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("No local structural issues.")).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy Sitemap XML" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps URL inspection keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/url-inspector");
  await expectNoSeriousViolations(page);

  await page
    .getByLabel("Primary URL")
    .fill("https://example.com/accessible?q=one&q=two#first");
  await page
    .getByLabel("Comparison URL (optional)")
    .fill("https://example.com/accessible?q=one&q=two#second");
  const inspect = page.getByRole("button", { name: "Inspect URLs" });
  await inspect.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("Same resource without fragment")).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy full report" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps HTTP request building keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/http-request-builder");
  await expectNoSeriousViolations(page);

  await page
    .getByLabel("Absolute HTTP(S) URL")
    .fill("https://example.com/accessible?source=url");
  await page.getByLabel("Structured query parameters Name 1").fill("source");
  await page.getByLabel("Structured query parameters Value 1").fill("builder");
  await page.getByLabel("Ordered headers Name 1").fill("X-Test");
  await page.getByLabel("Ordered headers Value 1").fill("accessible");
  const build = page.getByRole("button", { name: "Build request" });
  await build.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByText("GET /accessible?source=url&source=builder HTTP/1.1", {
      exact: true,
    }),
  ).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy complete request" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps cURL request conversion keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/curl-request-converter");
  await expectNoSeriousViolations(page);

  await page.getByLabel("cURL command").fill(`curl \\
  -X POST \\
  -H 'X-Test: accessible' \\
  --data-raw 'value=' \\
  'https://example.com/accessible?preview='`);
  await page.getByLabel("cURL command").focus();
  await page.keyboard.press("ControlOrMeta+Enter");

  await expect(
    page.getByText("https://example.com/accessible?preview=", { exact: true }),
  ).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy normalized cURL" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps request code generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/request-code-generator");
  await expectNoSeriousViolations(page);

  await page
    .getByLabel("Absolute HTTP(S) URL")
    .fill("https://example.com/accessible?source=url");
  await page.getByLabel("Structured query parameters Name 1").fill("source");
  await page
    .getByLabel("Structured query parameters Value 1")
    .fill("generator");
  await page.getByLabel("Ordered headers Name 1").fill("X-Test");
  await page.getByLabel("Ordered headers Value 1").fill("accessible");
  const generate = page.getByRole("button", { name: "Generate code" });
  await generate.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("heading", { name: "Request code", exact: true }),
  ).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy code" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps QR code generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/qr-code-generator");
  await expectNoSeriousViolations(page);

  const source = page.getByLabel("UTF-8 text");
  await source.focus();
  await page.keyboard.type("Keyboard accessible QR");
  await page.keyboard.press("ControlOrMeta+Enter");

  await expect(page.getByAltText("Generated QR code preview")).toBeVisible();
  const download = page.getByRole("button", { name: "Download SVG" });
  await download.focus();
  await expectNoSeriousViolations(page);
});

test("keeps Wi-Fi QR generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/wifi-qr-generator");
  await expectNoSeriousViolations(page);

  const ssid = page.getByLabel("Network name (SSID)");
  await ssid.focus();
  await page.keyboard.type("Keyboard Wi-Fi");
  const password = page.getByLabel("Wi-Fi password");
  await password.focus();
  await page.keyboard.type("keyboard-secret");
  await page.keyboard.press("ControlOrMeta+Enter");

  await expect(
    page.getByAltText("Generated Wi-Fi QR code preview"),
  ).toBeVisible();
  const download = page.getByRole("button", { name: "Download SVG" });
  await download.focus();
  await expectNoSeriousViolations(page);
});

test("keeps contact QR generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/contact-qr-generator");
  await expectNoSeriousViolations(page);

  const displayName = page.getByLabel("Display name");
  await displayName.focus();
  await page.keyboard.type("Keyboard Contact");
  await page.keyboard.press("ControlOrMeta+Enter");

  await expect(
    page.getByAltText("Generated contact QR code preview"),
  ).toBeVisible();
  const download = page.getByRole("button", { name: "Download SVG" });
  await download.focus();
  await expectNoSeriousViolations(page);
});

test("keeps calendar event QR generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/calendar-event-qr-generator");
  await expectNoSeriousViolations(page);

  await page.getByRole("button", { name: "Load sample" }).click();
  const title = page.getByLabel("Event title");
  await title.focus();
  await page.keyboard.press("ControlOrMeta+Enter");

  await expect(
    page.getByAltText("Generated calendar event QR code preview"),
  ).toBeVisible();
  const download = page.getByRole("button", { name: "Download SVG" });
  await download.focus();
  await expectNoSeriousViolations(page);
});

test("keeps email QR generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/email-qr-generator");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).focus();
  await page.keyboard.press("Enter");
  const generate = page.getByRole("button", {
    name: "Generate email QR code",
  });
  await generate.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByAltText("Generated email QR code preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download SVG" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps phone QR generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/phone-qr-generator");
  await expectNoSeriousViolations(page);
  const phone = page.getByLabel("Global phone number");
  await phone.focus();
  await page.keyboard.type("+1 (212) 555-0187");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(
    page.getByAltText("Generated phone QR code preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download SVG" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps geo QR generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/geo-qr-generator");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Latitude").fill("31.2304");
  await page.getByLabel("Longitude").fill("121.4737");
  await page.getByLabel("Location label (optional)").focus();
  await page.keyboard.type("Keyboard location");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(
    page.getByAltText("Generated geo QR code preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download SVG" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps linear barcode generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/linear-barcode-generator");
  await expectNoSeriousViolations(page);
  const value = page.getByLabel("Barcode value");
  await value.focus();
  await page.keyboard.type("KEYBOARD-128");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(
    page.getByAltText("Generated linear barcode preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download SVG" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps retail barcode generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/retail-barcode-generator");
  await expectNoSeriousViolations(page);
  const value = page.getByLabel("Retail digits");
  await value.focus();
  await page.keyboard.type("400638133393");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(
    page.getByAltText("Generated retail barcode preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download SVG" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps matrix barcode generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/matrix-barcode-generator");
  await expectNoSeriousViolations(page);
  const value = page.getByLabel("Barcode text");
  await value.focus();
  await page.keyboard.type("Keyboard matrix payload");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(
    page.getByAltText("Generated matrix barcode preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download SVG" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps color conversion keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/color-converter");
  await expectNoSeriousViolations(page);

  const hex = page.getByLabel("HEX");
  await hex.focus();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByTestId("color-preview")).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy CSS" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps contrast checking keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/contrast-checker");
  await expectNoSeriousViolations(page);

  const foreground = page.getByLabel("Foreground HEX");
  await foreground.focus();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByTestId("contrast-ratio")).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy JSON" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps color palette generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/color-palette-generator");
  await expectNoSeriousViolations(page);

  const seed = page.getByLabel("Seed HEX (opaque)");
  await seed.focus();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(
    page.getByRole("button", { name: /^Copy color/u }).first(),
  ).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy CSS" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps CSS gradient generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/css-gradient-generator");
  await expectNoSeriousViolations(page);

  const angle = page.getByLabel("Angle (0–360°)");
  await angle.focus();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByTestId("gradient-preview")).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy CSS" });
  await copy.focus();
  await expectNoSeriousViolations(page);
});

test("keeps PDF merging keyboard accessible", async ({ page }) => {
  const first = await PDFDocument.create();
  first.addPage([200, 300]);
  const second = await PDFDocument.create();
  second.addPage([300, 400]);
  await page.goto("/en/tools/pdf-merger");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Add PDFs").setInputFiles([
    {
      name: "first.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await first.save()),
    },
    {
      name: "second.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await second.save()),
    },
  ]);
  const merge = page.getByRole("button", { name: "Merge PDFs" });
  await merge.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("merged.pdf", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Download merged PDF" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps PDF page extraction keyboard accessible", async ({ page }) => {
  const source = await PDFDocument.create();
  source.addPage([200, 300]);
  source.addPage([300, 400]);
  await page.goto("/en/tools/pdf-page-extractor");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "accessible.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByLabel("Pages and ranges").fill("2-1");
  const extract = page.getByRole("button", { name: "Extract pages" });
  await extract.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("2, 1")).toBeVisible();
  await page.getByRole("button", { name: "Download extracted PDF" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps PDF page organization keyboard accessible", async ({ page }) => {
  const source = await PDFDocument.create();
  source.addPage([200, 300]);
  source.addPage([300, 400]);
  await page.goto("/en/tools/pdf-page-organizer");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "accessible.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByLabel("Page instructions").fill("2@90,1");
  const organize = page.getByRole("button", { name: "Organize pages" });
  await organize.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Output 1.*source 2.*final 90/)).toBeVisible();
  await page.getByRole("button", { name: "Download organized PDF" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps Gitignore generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/gitignore-generator");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Custom patterns").fill(".env\nprivate/");
  const generate = page.getByRole("button", { name: "Generate .gitignore" });
  await generate.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("gitignore-output")).toContainText("private/");
  await page.getByRole("button", { name: "Download .gitignore" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps Conventional Commit validation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/conventional-commit-validator");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  const validate = page.getByRole("button", {
    name: "Validate commit message",
  });
  await validate.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("conventional-commit-result")).toContainText(
    "Valid",
  );
  await page.getByRole("button", { name: "Download JSON" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps Commit Message generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/commit-message-builder");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  const build = page.getByRole("button", { name: "Build commit message" });
  await build.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("commit-message-result")).toContainText(
    "Verified by the shared parser",
  );
  await page.getByRole("button", { name: "Download message" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps Git command generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/git-command-builder");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  const build = page.getByRole("button", { name: "Build Git commands" });
  await build.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("git-command-result")).toContainText(
    "git switch --create",
  );
  await page.getByRole("button", { name: "Download script" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps SVG sanitization keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/svg-sanitizer");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByLabel("Upload SVG file").setInputFiles({
    name: "accessible.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>',
    ),
  });
  const overwrite = page.getByRole("dialog", {
    name: "Replace “SVG source”?",
  });
  await expect(overwrite).toBeVisible();
  await expectNoSeriousViolations(page, '[role="dialog"]');
  await overwrite.getByRole("button", { name: "Replace field" }).click();
  const sanitize = page.getByRole("button", { name: "Sanitize SVG" });
  await sanitize.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("svg-sanitizer-result")).toContainText(
    "No removals were required",
  );
  await page.getByRole("button", { name: "Download SVG" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps SVG formatting keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/svg-formatter-minifier");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Minified" }).focus();
  await page.keyboard.press("Enter");
  const process = page.getByRole("button", { name: "Process SVG" });
  await process.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("svg-formatter-result")).toContainText(
    "Source matched the allowlist",
  );
  await page.getByRole("button", { name: "Download SVG" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps SVG conversion keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/svg-converter");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "PNG" }).focus();
  await page.keyboard.press("Enter");
  await page.getByLabel("PNG width").fill("128");
  await page.getByLabel("PNG height").fill("96");
  const convert = page.getByRole("button", { name: "Convert SVG" });
  await convert.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("svg-converter-result")).toContainText(
    "128 × 96",
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Download result" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps EditorConfig generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/editorconfig-generator");
  await expectNoSeriousViolations(page);
  await chooseKeyboardOption(page, "Indent style", "tab");
  const generate = page.getByRole("button", { name: "Generate .editorconfig" });
  await generate.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("editorconfig-output")).toContainText(
    "tab_width = 2",
  );
  await page.getByRole("button", { name: "Download .editorconfig" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps Prettier config generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/prettier-config-generator");
  await expectNoSeriousViolations(page);
  await chooseKeyboardOption(page, "Print width", "100");
  const generate = page.getByRole("button", {
    name: "Generate Prettier config",
  });
  await generate.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("prettier-config-output")).toContainText(
    '"printWidth": 100',
  );
  await page.getByRole("button", { name: "Download" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps ESLint config generation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/eslint-config-generator");
  await expectNoSeriousViolations(page);
  await chooseKeyboardOption(page, "Project language", "typescript");
  await page.getByLabel("Enable React").click();
  const generate = page.getByRole("button", {
    name: "Generate ESLint config",
  });
  await generate.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("eslint-config-output")).toContainText(
    "typescript-eslint",
  );
  await page.getByRole("button", { name: "Download" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps PDF metadata inspection keyboard accessible", async ({ page }) => {
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([200, 300]);
  source.setTitle("Accessible metadata");
  await page.goto("/en/tools/pdf-metadata-inspector");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "accessible-metadata.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  const inspect = page.getByRole("button", { name: "Inspect metadata" });
  await inspect.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Accessible metadata")).toBeVisible();
  await page.getByRole("button", { name: "Download JSON report" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps PDF metadata removal keyboard accessible", async ({ page }) => {
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([200, 300]);
  source.setTitle("Accessible private metadata");
  await page.goto("/en/tools/pdf-metadata-remover");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "accessible-private-metadata.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  const remove = page.getByRole("button", { name: "Remove metadata" });
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Info removed")).toBeVisible();
  await page.getByRole("button", { name: "Download cleared PDF" }).focus();
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByRole("button", { name: "PDF Metadata Inspector" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps PDF text watermarking keyboard accessible", async ({ page }) => {
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([300, 400]);
  await page.goto("/en/tools/pdf-text-watermark");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "accessible-watermark.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByLabel("Watermark text").fill("ACCESSIBLE DRAFT");
  const add = page.getByRole("button", { name: "Add text watermark" });
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("watermarked.pdf", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Download watermarked PDF" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps secret scanning keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/secret-scanner");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByLabel("Upload text file").setInputFiles({
    name: "accessible.env",
    mimeType: "text/plain",
    buffer: Buffer.from("API_TOKEN=accessible-import-secret"),
  });
  await expectNoSeriousViolations(page, '[role="dialog"]');
  await page.getByRole("button", { name: "Cancel" }).click();
  const scan = page.getByRole("button", { name: "Scan for secrets" });
  await scan.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Bearer token")).toBeVisible();
  await page.getByRole("button", { name: "Copy JSON report" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps personal data scanning keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/personal-data-scanner");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  const scan = page.getByRole("button", {
    name: "Scan personal data candidates",
  });
  await scan.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Email candidate")).toBeVisible();
  await page.getByRole("button", { name: "Copy JSON report" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps text redaction keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/text-redactor");
  await expectNoSeriousViolations(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  const redact = page.getByRole("button", { name: "Redact text" });
  await redact.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Redacted text")).toHaveFieldValue(
    /\[REDACTED_EMAIL\]/,
  );
  await page.getByRole("button", { name: "Copy redacted text" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps file type inspection keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/file-type-inspector");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose file").setInputFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  });
  const inspect = page.getByRole("button", { name: "Inspect file type" });
  await inspect.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Claims match")).toBeVisible();
  await page.getByRole("button", { name: "Copy JSON report" }).focus();
  await expectNoSeriousViolations(page);

  await page.getByLabel("Input type").click();
  await page.getByRole("option", { name: "File batch" }).click();
  await page.getByLabel("Choose file type batch").setInputFiles([
    {
      name: "sample.png",
      mimeType: "image/png",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
    {
      name: "sample.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
  ]);
  const inspectBatch = page.getByRole("button", {
    name: "Inspect file type batch",
  });
  await inspectBatch.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Copy manifest" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps favicon package generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/favicon-package-generator");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose image").setInputFiles({
    name: "accessible.jpg",
    mimeType: "image/jpeg",
    buffer: await createJpeg(page),
  });
  const generate = page.getByRole("button", {
    name: "Generate favicon package",
  });
  await generate.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("favicon.ico")).toBeVisible();
  await page.getByRole("button", { name: "Download favicon ZIP" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps PWA icon package generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/pwa-icon-package-generator");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose image").setInputFiles({
    name: "accessible.jpg",
    mimeType: "image/jpeg",
    buffer: await createJpeg(page),
  });
  await page.getByLabel("Maskable background color").fill("#336699");
  const generate = page.getByRole("button", {
    name: "Generate PWA icon package",
  });
  await generate.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("icon-maskable-512.png")).toBeVisible();
  await page.getByRole("button", { name: "Download PWA icon ZIP" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps text encoding inspection keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/text-encoding-inspector");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose file").setInputFiles({
    name: "sample.txt",
    mimeType: "text/plain",
    buffer: Buffer.from([
      0xff, 0xfe, 0x48, 0, 0x65, 0, 0x6c, 0, 0x6c, 0, 0x6f, 0,
    ]),
  });
  const inspect = page.getByRole("button", {
    name: "Inspect text encoding",
  });
  await inspect.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("BOM evidence").first()).toBeVisible();
  await page.getByRole("button", { name: "Copy JSON report" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps Hex viewing keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/hex-viewer");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose file").setInputFiles({
    name: "sample.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([
      0x20, 0x41, 0x42, 0x43, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]),
  });
  const view = page.getByRole("button", { name: "View page" });
  await view.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("00000000")).toBeVisible();
  await page.getByRole("button", { name: "Copy current page" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps archive inspection keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/archive-inspector");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose archive").setInputFiles({
    name: "sample.gz",
    mimeType: "application/gzip",
    buffer: Buffer.concat([
      Buffer.from([0x1f, 0x8b, 8, 8, 0, 0, 0, 0, 0, 3]),
      Buffer.from("notes.txt\0"),
      Buffer.from([1, 2, 3]),
      Buffer.from([0, 0, 0, 0, 12, 0, 0, 0]),
    ]),
  });
  const inspect = page.getByRole("button", { name: "Inspect archive" });
  await inspect.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("notes.txt")).toBeVisible();
  await page.getByRole("button", { name: "Copy JSON report" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps archive creation keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/archive-creator");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Add files").setInputFiles({
    name: "sample.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("sample"),
  });
  await page.getByRole("button", { name: "TAR.GZ" }).focus();
  await page.keyboard.press("Enter");
  const create = page.getByRole("button", { name: "Create archive" });
  await create.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("archive.tar.gz")).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Download archive" }).focus();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByRole("button", { name: "Archive Entry Extractor" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps archive entry extraction keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/archive-entry-extractor");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Choose archive").setInputFiles({
    name: "sample.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync({ "sample.txt": Buffer.from("sample") })),
  });
  const list = page.getByRole("button", { name: "List extractable files" });
  await list.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel(/sample\.txt/u)).toBeVisible({
    timeout: 15_000,
  });
  const extract = page.getByRole("button", { name: "Extract selected file" });
  await extract.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("archive-extraction-result")).toContainText(
    "extracted-entry.bin",
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Download extracted file" }).focus();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await workspace.getByRole("button", { name: /All compatible tools/ }).click();
  await expect(
    workspace.getByRole("button", { name: "File Type Inspector" }),
  ).toBeVisible();
  await expect(
    workspace.getByRole("button", { name: "Text Encoding Inspector" }),
  ).toBeVisible();
  await expect(
    workspace.getByRole("button", { name: "Hex Viewer" }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});

test("keeps LLM token counting keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/llm-tokenizer");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Text to count").fill("hello world");
  const count = page.getByRole("button", { name: "Count tokens" });
  await count.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Tokens", { exact: true }).locator(".."),
  ).toContainText("2");
  await page.getByRole("button", { name: "Copy JSON report" }).focus();
  await expectNoSeriousViolations(page);
});

test("keeps Prompt Diff keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/prompt-diff");
  await expectNoSeriousViolations(page);
  await page.getByLabel("Original prompt").fill("Return JSON.\n");
  await page.getByLabel("Revised prompt").fill("Return valid JSON.\n");
  const compare = page.getByRole("button", { name: "Compare prompts" });
  await compare.focus();
  await page.keyboard.press("Enter");
  const diffRegion = page.getByRole("region", {
    name: "Focusable prompt difference",
  });
  await expect(
    diffRegion.getByText("Return valid JSON.", { exact: true }),
  ).toBeVisible();
  await diffRegion.focus();
  await expectNoSeriousViolations(page);
});

test("keeps Prompt Variable Template keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/prompt-variable-template");
  await expectNoSeriousViolations(page);
  const render = page.getByRole("button", { name: "Render prompt" });
  await render.focus();
  await page.keyboard.press("Enter");
  const result = page.getByRole("region", { name: "Rendered prompt" });
  await expect(result).toContainText("TypeScript");
  await result.focus();
  await expectNoSeriousViolations(page);
});

test("keeps OpenAI definition generation keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/openai-definition");
  await expectNoSeriousViolations(page);
  const generate = page.getByRole("button", {
    name: "Generate strict definition",
  });
  await generate.focus();
  await page.keyboard.press("Enter");
  const result = page.getByRole("region", { name: "OpenAI definition" });
  await expect(result).toContainText('"text"');
  await result.focus();
  await expectNoSeriousViolations(page);
});

test("keeps Token Cost Estimator keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/token-cost-estimator");
  await expectNoSeriousViolations(page);
  const estimate = page.getByRole("button", { name: "Estimate cost" });
  await estimate.focus();
  await page.keyboard.press("Enter");
  const result = page.getByRole("region", { name: "Cost estimates" });
  await expect(result.getByText("GPT-5.6 Terra")).toBeVisible();
  await result.focus();
  await expectNoSeriousViolations(page);
});

test("keeps Cache-Control analysis keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/cache-control-analyzer");
  await expectNoSeriousViolations(page);

  const input = page.getByLabel("HTTP fields containing Cache-Control");
  await input.focus();
  await page.keyboard.type("Cache-Control: no-store");
  const analyze = page.getByRole("button", { name: "Analyze" });
  await analyze.focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("no-store prevents storage")).toHaveCount(2);
  await expectNoSeriousViolations(page);
});

test("keeps CORS analysis keyboard accessible", async ({ page }) => {
  await page.goto("/en/tools/cors-analyzer");
  await expectNoSeriousViolations(page);

  await page.getByRole("button", { name: "Load sample" }).focus();
  await page.keyboard.press("Enter");
  const analyze = page.getByRole("button", { name: "Analyze" });
  await analyze.focus();
  await page.keyboard.press("Enter");

  await expect(
    page.getByText("The modeled CORS checks allow script access."),
  ).toBeVisible();
  await expectNoSeriousViolations(page);
});
