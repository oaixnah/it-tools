import {
  getFieldValue,
  expect,
  test,
  type Locator,
  type Page,
} from "./fixtures";
import ExcelJS from "exceljs";
import { unzipSync, zipSync } from "fflate";
import {
  decodePDFRawStream,
  degrees,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
} from "pdf-lib";

import { sampleCertificatePem } from "../src/test/certificate";
import { sampleCsrPem } from "../src/test/csr";
import { toolRegistry } from "../src/lib/tools/registry";
import { createJpeg, createTransparentPng } from "./image-fixture";

async function getEditorValue(editor: Locator) {
  return (await editor.locator(".cm-line").allTextContents()).join("\n");
}

function decodedPdfPageContents(document: PDFDocument, pageIndex: number) {
  const contents = document.getPage(pageIndex).node.Contents();
  const streams =
    contents instanceof PDFArray
      ? Array.from({ length: contents.size() }, (_, index) =>
          contents.lookup(index, PDFRawStream),
        )
      : contents instanceof PDFRawStream
        ? [contents]
        : [];
  return streams
    .map((stream) =>
      new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode()),
    )
    .join("\n");
}

async function expectEditorValue(editor: Locator, expected: string | RegExp) {
  if (typeof expected === "string") {
    await expect.poll(() => getEditorValue(editor)).toBe(expected);
    return;
  }

  await expect.poll(() => getEditorValue(editor)).toMatch(expected);
}

async function replaceEditorValue(page: Page, editor: Locator, value: string) {
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(value);
  await expectEditorValue(editor, value);
}

async function chooseEditorPanelIfVisible(
  page: Page,
  name: "Input" | "Output",
) {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

async function chooseSelectOption(
  page: Page,
  trigger: Locator,
  optionName: string,
) {
  await trigger.click();
  await page.getByRole("option", { name: optionName, exact: true }).click();
}

async function chooseWorkspaceTab(
  workspace: Locator,
  name: "Draft" | "Presets",
) {
  await workspace.getByRole("tab", { name, exact: true }).click();
}

async function chooseWorkspaceTarget(workspace: Locator, name: string) {
  await workspace
    .getByRole("textbox", { name: "Search compatible tools" })
    .fill(name);
  await workspace.getByRole("button", { name, exact: true }).click();
}

async function expectWorkspaceSections(
  workspace: Locator,
  options: { presets?: boolean; sessionOnly?: boolean } = {},
) {
  await chooseWorkspaceTab(workspace, "Draft");
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toBeVisible();
  if (options.sessionOnly) {
    await expect(workspace.getByText("Current session only")).toBeVisible();
  }
  if (options.presets !== false) {
    await chooseWorkspaceTab(workspace, "Presets");
    await expect(
      workspace.getByText("Safe presets", { exact: true }),
    ).toBeVisible();
  }
  await workspace.getByRole("tab", { name: "Continue", exact: true }).click();
}

async function openToolHistory(page: Page) {
  const historyButton = page.getByRole("button", {
    name: "Open execution history",
  });
  if (!(await historyButton.isVisible())) {
    await page.getByRole("button", { name: "More actions" }).click();
  }
  await historyButton.click();
}

async function chooseTimeZone(page: Page, label: string, timeZone: string) {
  await page.getByRole("combobox", { name: label }).click();
  const search = page.getByPlaceholder("Search IANA time zones…");
  await search.fill(timeZone);
  await page.getByRole("option", { name: timeZone, exact: true }).click();
  if (await search.isVisible()) await page.keyboard.press("Escape");
}

async function expectSameControlHeight(...controls: Locator[]) {
  const boxes = await Promise.all(
    controls.map((control) => control.boundingBox()),
  );
  for (const box of boxes) expect(box).not.toBeNull();
  const height = boxes[0]!.height;
  for (const box of boxes.slice(1)) {
    expect(Math.abs(box!.height - height)).toBeLessThanOrEqual(0.5);
  }
}

async function expectVerticallyCentered(label: Locator, control: Locator) {
  const [labelBox, controlBox] = await Promise.all([
    label.boundingBox(),
    control.boundingBox(),
  ]);
  expect(labelBox).not.toBeNull();
  expect(controlBox).not.toBeNull();
  const labelCenter = labelBox!.y + labelBox!.height / 2;
  const controlCenter = controlBox!.y + controlBox!.height / 2;
  expect(Math.abs(labelCenter - controlCenter)).toBeLessThanOrEqual(1);
}

function captureReactScriptWarnings(page: Page) {
  const warnings: string[] = [];
  page.on("console", (message) => {
    if (
      message
        .text()
        .includes("Encountered a script tag while rendering React component")
    ) {
      warnings.push(message.text());
    }
  });
  return warnings;
}

test("redirects the root path using browser language", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await context.setExtraHTTPHeaders({ "Accept-Language": "en-US,en;q=0.9" });
  await page.goto("/");

  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Privacy-first developer toolbox",
  );
  await expect(
    page.getByRole("heading", { name: "Start by task" }),
  ).toBeVisible();
  await page.locator("summary").filter({ hasText: "Browse all tools" }).click();
  for (const tool of [
    "JSON Formatter",
    "Data Diff & Patch",
    "YAML Formatter",
    "XML Formatter",
    "TOML Formatter",
    "INI Formatter",
    "Properties Formatter",
    "CSV Viewer & Converter",
    "TSV Viewer & Converter",
    "JSON Schema & Mock",
    "Query & Transform Lab",
    "Data Structure Generator",
    "Text Case Converter",
    "Line Processor",
    "Text Statistics",
    "Regex Tester",
    "Text Diff",
    "Code Formatter",
    "Markdown Workbench",
    "Text Generator",
    "Unicode Inspector",
    "Base Encoder & Decoder",
    "Mail Encoder & Decoder",
    "URL Encoder & Query Parser",
    "Binary Serialization Workbench",
    "Text Escape & Unescape",
    "Secure Generator Workbench",
    "Number Base & Representation",
    "Unit Converter",
    "Time Zone Converter",
    "Date Difference & Age",
    "Business Day Calculator",
    "Countdown",
  ]) {
    await expect(
      page.getByRole("link", { name: `Open ${tool}` }),
    ).toBeVisible();
  }
});

test("preserves the tool path when switching language", async ({ page }) => {
  const reactScriptWarnings = captureReactScriptWarnings(page);
  await page.goto("/zh/tools/json-formatter");
  await page.getByRole("button", { name: "切换语言" }).click();

  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "JSON Formatter",
  );
  expect(reactScriptWarnings).toEqual([]);
});

test("preserves the help query when switching language", async ({ page }) => {
  await page.goto("/zh/help?tool=json-formatter#details");
  await page.getByRole("button", { name: "切换语言" }).click();

  await expect(page).toHaveURL(/\/en\/help\?tool=json-formatter#details$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Help & feedback",
  );
});

test("renders every registry-driven tool route and rejects unknown slugs", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const reactScriptWarnings = captureReactScriptWarnings(page);
  const tools = [
    ["json-formatter", "JSON Formatter"],
    ["data-diff", "Data Diff & Patch"],
    ["yaml-formatter", "YAML Formatter"],
    ["xml-formatter", "XML Formatter"],
    ["toml-formatter", "TOML Formatter"],
    ["ini-formatter", "INI Formatter"],
    ["properties-formatter", "Properties Formatter"],
    ["csv-viewer", "CSV Viewer & Converter"],
    ["tsv-viewer", "TSV Viewer & Converter"],
    ["json-schema-mock", "JSON Schema & Mock"],
    ["query-transform-lab", "Query & Transform Lab"],
    ["data-structure-generator", "Data Structure Generator"],
    ["text-case-converter", "Text Case Converter"],
    ["line-processor", "Line Processor"],
    ["text-statistics", "Text Statistics"],
    ["regex-tester", "Regex Tester"],
    ["text-diff", "Text Diff"],
    ["merge-conflict-resolver", "Merge Conflict Resolver"],
    ["code-formatter", "Code Formatter"],
    ["markdown-workbench", "Markdown Workbench"],
    ["text-generator", "Text Generator"],
    ["unicode-inspector", "Unicode Inspector"],
    ["base-encoder", "Base Encoder & Decoder"],
    ["mail-encoding", "Mail Encoder & Decoder"],
    ["url-encoder", "URL Encoder & Query Parser"],
    ["punycode-converter", "Punycode Converter"],
    ["jose-inspector", "JWT / JWS / JWE Inspector"],
    ["binary-serialization", "Binary Serialization Workbench"],
    ["compression", "Compression Workbench"],
    ["text-escape", "Text Escape & Unescape"],
    ["number-base-converter", "Number Base & Representation"],
    ["unit-converter", "Unit Converter"],
    ["math-calculator", "Math Calculator"],
    ["network-calculator", "Network Calculator"],
    ["unix-permissions", "Unix Permissions & chmod"],
    ["cron", "Cron Expression & Preview"],
    ["time-zone-converter", "Time Zone Converter"],
    ["date-difference", "Date Difference & Age"],
    ["business-day", "Business Day Calculator"],
    ["countdown", "Countdown"],
    ["http-header-analyzer", "HTTP Header & Cookie Analyzer"],
    ["cache-control-analyzer", "Cache-Control Analyzer"],
    ["cors-analyzer", "CORS Analyzer"],
    ["database-connection-inspector", "Database Connection Inspector"],
    ["sql-ddl-generator", "SQL DDL Generator"],
    ["data-to-sql", "Data to SQL Generator"],
    ["image-resizer", "Image Resizer"],
    ["image-compressor", "Image Compressor"],
    ["image-format-converter", "Image Format Converter"],
    ["image-crop-rotate", "Image Crop & Rotate"],
    ["env-inspector", ".env Inspector"],
    ["dockerfile-analyzer", "Dockerfile Analyzer"],
    ["docker-compose-analyzer", "Docker Compose Analyzer"],
    ["kubernetes-manifest-analyzer", "Kubernetes Manifest Analyzer"],
    ["ip-address-inspector", "IP Address Inspector"],
    ["cidr-subnet-calculator", "CIDR & Subnet Calculator"],
    ["ip-range-converter", "IP Range Converter"],
    ["cidr-matcher", "CIDR Matcher"],
    ["meta-tag-generator", "Meta Tag Generator"],
    ["web-app-manifest-generator", "Web App Manifest Generator"],
    ["favicon-package-generator", "Favicon Package Generator"],
    ["pwa-icon-package-generator", "PWA Icon Package Generator"],
    ["json-ld-workbench", "JSON-LD Workbench"],
    ["robots-txt-workbench", "robots.txt Workbench"],
    ["sitemap-workbench", "Sitemap Workbench"],
    ["qr-code-generator", "QR Code Generator"],
    ["wifi-qr-generator", "Wi-Fi QR Generator"],
    ["contact-qr-generator", "Contact QR Generator"],
    ["calendar-event-qr-generator", "Calendar Event QR Generator"],
    ["email-qr-generator", "Email QR Generator"],
    ["phone-qr-generator", "Phone QR Generator"],
    ["geo-qr-generator", "Geo QR Generator"],
    ["linear-barcode-generator", "Linear Barcode Generator"],
    ["retail-barcode-generator", "Retail Barcode Generator"],
    ["matrix-barcode-generator", "Matrix Barcode Generator"],
    ["color-converter", "Color Converter"],
    ["contrast-checker", "Contrast Checker"],
    ["color-palette-generator", "Color Palette Generator"],
    ["css-gradient-generator", "CSS Gradient Generator"],
    ["file-type-inspector", "File Type Inspector"],
    ["text-encoding-inspector", "Text Encoding Inspector"],
    ["hex-viewer", "Hex Viewer"],
    ["archive-inspector", "Archive Inspector"],
    ["archive-creator", "Archive Creator"],
    ["archive-entry-extractor", "Archive Entry Extractor"],
    ["llm-tokenizer", "LLM Tokenizer"],
    ["prompt-diff", "Prompt Diff"],
    ["prompt-variable-template", "Prompt Variable Template"],
    ["openai-definition", "Structured Output & Tool Calling"],
    ["token-cost-estimator", "Token Cost Estimator"],
  ] as const;

  for (const [slug, name] of tools) {
    await page.goto(`/en/tools/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  }

  await page.goto("/en/tools/not-registered");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Page not found",
  );
  await page.goto("/zh/tools/not-registered");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "页面未找到",
  );
  await expect(page.getByRole("link", { name: "返回首页" })).toHaveAttribute(
    "href",
    "/zh",
  );
  expect(reactScriptWarnings).toEqual([]);
});

test("publishes localized tool metadata", async ({ page }) => {
  await page.goto("/en/tools/json-formatter");

  await expect(page).toHaveTitle(/JSON Formatter/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "/en/tools/json-formatter",
  );
  await expect(page.locator('link[hreflang="zh"]')).toHaveAttribute(
    "href",
    "/zh/tools/json-formatter",
  );
});

test("persists favorites, records recent tools, and shows privacy details", async ({
  page,
}) => {
  await page.goto("/en");
  await page.locator("summary").filter({ hasText: "Browse all tools" }).click();
  await page
    .getByRole("button", { name: "Add to favorites: JSON Formatter" })
    .click();

  const favorites = page.getByRole("region", { name: "Favorites" });
  await expect(favorites).toBeVisible();
  await expect(
    favorites.getByRole("link", { name: "Open JSON Formatter" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("region", { name: "Favorites" })).toBeVisible();

  await favorites.getByRole("link", { name: "Open JSON Formatter" }).click();
  const privacy = page.getByRole("button", {
    name: "Privacy & data handling",
  });
  await privacy.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Only in this browser")).toBeVisible();
  await expect(
    page.getByText(/Execution history is off by default/),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/json-formatter$/);
  await page.goto("/zh");

  const recent = page.getByRole("region", { name: "最近访问" });
  await expect(recent).toBeVisible();
  await expect(
    recent.getByRole("link", { name: "打开 JSON 格式化" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "清空最近访问" }).click();
  await expect(recent).not.toBeVisible();

  await page
    .getByRole("button", { name: "取消收藏: JSON 格式化" })
    .first()
    .click();
  await expect(page.getByRole("region", { name: "收藏" })).not.toBeVisible();
});

test("opts into local execution history and restores a JSON operation", async ({
  page,
}) => {
  const marker = "history-private-marker-7f3a";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(`${request.url()} ${request.postData() ?? ""}`);
  });

  await page.goto("/en/tools/json-formatter");
  await openToolHistory(page);
  await page
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page.getByRole("button", { name: "Close" }).click();

  const input = page.getByRole("textbox", { name: /Input/ });
  await input.fill(`{"value":"${marker}"}`);
  await page.getByRole("button", { name: "Format" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /Output/ }),
    new RegExp(marker),
  );

  await page.reload();
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Format", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(history).not.toBeVisible();
  await expectEditorValue(input, new RegExp(marker));

  await openToolHistory(page);
  await page.getByRole("button", { name: "Delete record" }).click();
  await expect(page.getByText("No restorable executions yet.")).toBeVisible();
  expect(requests.join("\n")).not.toContain(marker);
});

test("finds and opens a tool from the command search", async ({ page }) => {
  await page.goto("/en");
  await page.keyboard.press("Control+k");
  await page
    .getByPlaceholder(
      "Search JSON, YAML, XML, TOML, INI, Properties, CSV, TSV, Diff…",
    )
    .fill("格式化");
  await page.getByRole("option", { name: /JSON Formatter/ }).click();

  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/);
});

test("styles search motion, focus, scrollbars, cursors, and tool icons", async ({
  page,
}) => {
  await page.goto("/en");
  const searchButton = page.getByRole("button", { name: "Search tools" });
  await expect(searchButton).toHaveCSS("cursor", "pointer");
  await searchButton.click();

  const dialog = page.getByRole("dialog", { name: "Search tools" });
  const searchInput = page.getByRole("combobox");
  const listbox = page.getByRole("listbox", { name: "Suggestions" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("animation-name", "search-dialog-in");
  await expect(dialog).toHaveCSS("animation-duration", "0.2s");
  await expect(listbox).toHaveCSS("scrollbar-width", "thin");

  const inputShadow = await searchInput.evaluate(
    (element) => getComputedStyle(element).boxShadow,
  );
  expect(inputShadow).not.toContain("0px 0px 0px 2px");

  const options = dialog.getByRole("option");
  const expectedIcons = toolRegistry.map((tool) => tool.icon);
  await expect(options).toHaveCount(toolRegistry.length);
  await expect(options.first()).toHaveCSS("cursor", "pointer");
  const icons = await dialog
    .locator("[data-tool-icon]")
    .evaluateAll((items) =>
      items.map((item) => item.getAttribute("data-tool-icon")),
    );
  expect(icons).toHaveLength(expectedIcons.length);
  expect(icons.filter((icon) => icon === "globe-2")).toHaveLength(
    expectedIcons.filter((icon) => icon === "globe-2").length,
  );
  expect(icons.filter((icon) => icon === "calendar-range")).toHaveLength(
    expectedIcons.filter((icon) => icon === "calendar-range").length,
  );
  expect(new Set(icons).size).toBe(new Set(expectedIcons).size);
});

test("removes search motion when reduced motion is requested", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");
  await page.getByRole("button", { name: "Search tools" }).click();

  await expect(page.getByRole("dialog", { name: "Search tools" })).toHaveCSS(
    "animation-name",
    "none",
  );
});

test("keeps the animated search dialog inside a mobile viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");
  await page.getByRole("button", { name: "Search tools" }).click();

  const box = await page
    .getByRole("dialog", { name: "Search tools" })
    .boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});

test("aligns compact form controls with buttons and keeps labels atomic", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile");

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/en/tools/text-generator");

    const separator = page.getByLabel("Separator");
    const maximumLength = page.getByLabel("Maximum length");
    const lowercase = page.getByRole("checkbox", { name: "Lowercase" });
    await expectSameControlHeight(
      separator,
      maximumLength,
      page.getByRole("button", { name: "Upload", exact: true }),
      page.getByRole("button", { name: "Generate" }),
    );
    await expectVerticallyCentered(
      separator.locator("xpath=ancestor::label[1]").locator("span").first(),
      separator,
    );
    const [checkboxBox, checkboxLabelBox] = await Promise.all([
      lowercase.boundingBox(),
      lowercase.locator("xpath=ancestor::label[1]").boundingBox(),
    ]);
    expect(checkboxBox).not.toBeNull();
    expect(checkboxLabelBox).not.toBeNull();
    expect(checkboxBox!.width).toBe(16);
    expect(checkboxBox!.height).toBe(16);
    expect(checkboxLabelBox!.height).toBe(width === 390 ? 40 : 28);
    const lightCheckboxStyle = await lowercase.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        backgroundColor: style.backgroundColor,
        borderRadius: style.borderRadius,
      };
    });
    expect(lightCheckboxStyle.borderRadius).toBe("4px");
    await page.locator("html").evaluate((element) => {
      element.classList.add("dark");
    });
    const darkCheckboxBackground = await lowercase.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(darkCheckboxBackground).not.toBe(lightCheckboxStyle.backgroundColor);
    await page.locator("html").evaluate((element) => {
      element.classList.remove("dark");
    });
    await lowercase.focus();
    await page.keyboard.press("Space");
    await expect(lowercase).toHaveAttribute("aria-checked", "false");

    await page.goto("/en/tools/unicode-inspector");
    await expectSameControlHeight(
      page.getByLabel("Character, code point, or name"),
      page.getByRole("button", { name: "Lookup", exact: true }),
    );

    await page.goto("/en/tools/base-encoder");
    const operation = page.getByLabel("Operation");
    await expectSameControlHeight(
      operation,
      page.getByRole("button", { name: "Choose file", exact: true }),
      page.getByRole("button", { name: "Encode", exact: true }),
    );
    await expectVerticallyCentered(
      operation.locator("xpath=ancestor::label[1]").locator("span").first(),
      operation,
    );

    await page.goto("/en/tools/text-case-converter");
    const caseGroup = page.getByRole("group", { name: "Case format" });
    const titleCase = caseGroup.getByRole("button", { name: "Title Case" });
    const camelCase = caseGroup.getByRole("button", { name: "camelCase" });
    const caseButtonBox = await titleCase.boundingBox();
    expect(caseButtonBox).not.toBeNull();
    expect(caseButtonBox!.height).toBe(width === 390 ? 40 : 28);
    await expect(titleCase).toHaveAttribute("aria-pressed", "true");
    await camelCase.click();
    await expect(titleCase).toHaveAttribute("aria-pressed", "false");
    await expect(camelCase).toHaveAttribute("aria-pressed", "true");
    expect(
      await caseGroup.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true);

    await page.goto("/en/tools/regex-tester");
    const regexFlags = page.getByRole("group", { name: "Regex flags" });
    const globalFlag = regexFlags.getByRole("button", { name: "g" });
    const regexTemplates = page.getByLabel("Common expressions");
    const runRegex = page.getByRole("button", { name: "Run regex" });
    await expectSameControlHeight(regexTemplates, globalFlag, runRegex);
    const flagBox = await globalFlag.boundingBox();
    expect(flagBox).not.toBeNull();
    expect(flagBox!.width).toBe(width === 390 ? 40 : 28);
    expect(flagBox!.height).toBe(width === 390 ? 40 : 28);
    await expect(globalFlag).toHaveAttribute("aria-pressed", "true");
    await globalFlag.focus();
    await page.keyboard.press("Space");
    await expect(globalFlag).toHaveAttribute("aria-pressed", "false");
    expect(
      await regexFlags
        .locator("xpath=parent::*")
        .evaluate((element) => element.scrollWidth <= element.clientWidth),
    ).toBe(true);
  }
});

test("links representative execution buttons to required inputs", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile");

  await page.goto("/en/tools/json-formatter");
  const format = page.getByRole("button", { name: "Format" });
  await expect(format).toBeDisabled();
  await page.getByRole("textbox", { name: /Input/ }).fill("{}");
  await expect(format).toBeEnabled();

  await page.goto("/en/tools/data-diff");
  const compare = page.getByRole("button", { name: "Compare data" });
  await expect(compare).toBeDisabled();
  await page.getByRole("textbox", { name: "Left input" }).fill("{}");
  await expect(compare).toBeDisabled();
  await page.getByRole("textbox", { name: "Right input" }).fill("{}");
  await expect(compare).toBeEnabled();

  await page.goto("/en/tools/json-schema-mock");
  const schemaRun = page.getByRole("button", { name: "Run" });
  await expect(schemaRun).toBeDisabled();
  await page.getByRole("button", { name: "Example" }).click();
  await expect(schemaRun).toBeEnabled();

  await page.goto("/en/tools/csv-viewer");
  const preview = page.getByRole("button", { name: "Preview" });
  await expect(preview).toBeDisabled();
  await page.getByRole("textbox", { name: /Input/ }).fill("name\nAda\n");
  await expect(preview).toBeEnabled();

  await page.goto("/en/tools/query-transform-lab");
  const queryRun = page.getByRole("button", { name: "Run" });
  await expect(queryRun).toBeEnabled();
  await page.getByRole("textbox", { name: "Input" }).fill("");
  await expect(queryRun).toBeDisabled();

  await page.goto("/en/tools/data-structure-generator");
  const generate = page.getByRole("button", { name: "Generate" });
  await expect(generate).toBeEnabled();
  await page.getByLabel("Root type").fill("");
  await expect(generate).toBeDisabled();
});

test("persists themes and syncs notification colors", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/en");
  const root = page.locator("html");
  const toaster = page.locator("[data-sonner-toaster]");

  await page.getByRole("button", { name: "Theme" }).click();
  const darkItem = page.getByRole("menuitemradio", { name: "Dark" });
  const themeIcon = await darkItem.locator("svg").boundingBox();
  expect(themeIcon).not.toBeNull();
  expect(themeIcon!.width).toBe(16);
  expect(themeIcon!.height).toBe(16);
  await darkItem.click();
  await expect(root).toHaveClass(/dark/);
  await context.setOffline(true);
  await expect(toaster).toHaveAttribute("data-sonner-theme", "dark");
  await context.setOffline(false);

  await page.reload();
  await expect(root).toHaveClass(/dark/);

  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(root).not.toHaveClass(/dark/);
  await context.setOffline(true);
  await expect(toaster).toHaveAttribute("data-sonner-theme", "light");
  await context.setOffline(false);
  await page.reload();
  await expect(root).not.toHaveClass(/dark/);

  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("menuitemradio", { name: "System" }).click();
  await expect(root).toHaveClass(/dark/);
  await page.reload();
  await expect(root).toHaveClass(/dark/);

  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).not.toHaveClass(/dark/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("it-tools-theme")))
    .toBe("system");
});

test("formats, minifies, copies, and downloads JSON locally", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/json-formatter");

  const input = page.getByRole("textbox", { name: /Input/ });
  const output = page.getByRole("textbox", { name: /Output/ });
  await input.fill('{"name":"IT Tools","zero":0}');
  await expect(input.locator(".tok-propertyName").first()).toBeVisible();
  await expect(input.locator(".tok-number")).toHaveText("0");
  await page.getByRole("button", { name: "Format" }).click();
  await expectEditorValue(output, '{\n  "name": "IT Tools",\n  "zero": 0\n}');
  await expect(output).toHaveAttribute("contenteditable", "false");
  await expect(output).toHaveAttribute("aria-readonly", "true");
  await expect(output.locator(".tok-string").first()).toBeVisible();

  await page.getByRole("button", { name: "Minify" }).click();
  await expectEditorValue(output, '{"name":"IT Tools","zero":0}');

  await page.getByRole("button", { name: "Copy" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('{"name":"IT Tools","zero":0}');

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("formatted.json");
});

test("hands a text result to another tool without persisting the payload", async ({
  page,
}) => {
  const marker = "WORKSPACE_HANDOFF_71ac9e";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(`${request.url()} ${request.postData() ?? ""}`);
  });
  await page.goto("/en/tools/json-formatter");
  await page
    .getByRole("textbox", { name: /Input/ })
    .fill(`{"private":"${marker}"}`);
  await page.getByRole("button", { name: "Format" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /Output/ }),
    new RegExp(marker),
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await page.getByRole("button", { name: "YAML Formatter" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/yaml-formatter$/);
  await expectEditorValue(
    page.getByRole("textbox", { name: /Input/ }),
    new RegExp(marker),
  );
  expect(page.url()).not.toContain(marker);
  expect(requests.join("\n")).not.toContain(marker);
  expect(
    await page.evaluate(() => JSON.stringify({ ...window.localStorage })),
  ).not.toContain(marker);

  await page.reload();
  await expect
    .poll(() => getEditorValue(page.getByRole("textbox", { name: /Input/ })))
    .not.toContain(marker);
});

test("generates secrets locally and hands output to a compatible tool", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/secure-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Secure Generator Workbench",
  );

  await page.getByRole("button", { name: "Privacy & data handling" }).click();
  await expect(page.getByText("Secret", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await chooseSelectOption(page, page.getByLabel("Type"), "Passphrase");
  await expect(page.getByLabel("Words")).toHaveFieldValue("6");
  await expect(page.getByText("About 77.5 bits of entropy")).toBeVisible();
  await chooseSelectOption(page, page.getByLabel("Separator"), "Underscore");
  await page.getByRole("button", { name: "Generate securely" }).click();
  const output = page.getByRole("textbox", { name: "Generated values" });
  await expect(output).toHaveFieldValue(/^[a-z-]+(?:_[a-z-]+){5}$/u);
  const generated = await getFieldValue(output);

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await expect(
    workspace.getByRole("button", { name: "Enable drafts" }),
  ).toBeDisabled();
  await workspace.getByRole("tab", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Base Encoder & Decoder" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/base-encoder$/);
  await page
    .getByRole("dialog", { name: "Replace target input?" })
    .getByRole("button", { name: "Replace" })
    .click();
  await expect(page.getByRole("textbox", { name: "Input" })).toHaveFieldValue(
    generated,
  );
  expect(requests.join("\n")).not.toContain(generated);
  expect(
    await page.evaluate(() => JSON.stringify({ ...window.localStorage })),
  ).not.toContain(generated);
});

test("analyzes a generated password locally without persisting it", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/secure-generator");
  await chooseSelectOption(page, page.getByLabel("Type"), "Password");
  await page.getByRole("button", { name: "Generate securely" }).click();
  const generated = await getFieldValue(page.getByLabel("Generated values"));

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await page
    .getByRole("button", { name: "Password Strength Analyzer" })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/password-strength$/);
  await expect(page.getByLabel("Password to analyze")).toHaveFieldValue(
    generated,
  );
  await expect(
    page.getByRole("heading", { name: "Strength score" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Attack scenario estimates" }),
  ).toBeVisible();
  expect(
    await getFieldValue(page.getByLabel("Sanitized analysis report")),
  ).not.toContain(generated);

  const externalized = `${requests.join("\n")} ${await page.evaluate(() =>
    JSON.stringify({ ...window.localStorage }),
  )}`;
  expect(externalized).not.toContain(generated);
});

test("calculates and compares local Hash/HMAC values for text, files, and batches", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/hash-hmac");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Hash & HMAC Workbench",
  );

  await page.getByRole("button", { name: "Privacy & data handling" }).click();
  await expect(page.getByText("Secret", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByLabel("UTF-8 text").fill("abc");
  await page.getByRole("button", { name: "Calculate" }).click();
  const output = page.getByRole("textbox", { name: "Digest result" });
  await expect(output).toHaveFieldValue(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );

  await page
    .getByLabel("Expected digest (optional)")
    .fill("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("Matches expected digest")).toBeVisible();

  await chooseSelectOption(page, page.getByLabel("Algorithm"), "MD5");
  await page.getByLabel("Expected digest (optional)").fill("");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(output).toHaveFieldValue("900150983cd24fb0d6963f7d28e17f72");
  await expect(page.getByText(/only for compatibility checks/)).toBeVisible();

  await chooseSelectOption(page, page.getByLabel("Algorithm"), "CRC-32C");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(output).toHaveFieldValue("364b3fb7");
  await expect(
    page.getByText(/detects accidental corruption only/),
  ).toBeVisible();

  await chooseSelectOption(page, page.getByLabel("Mode"), "HMAC");
  await expect(page.getByLabel("Algorithm")).toHaveText("SHA-256");
  await page.getByLabel("HMAC Key").fill("LOCAL_SECRET_KEY_42");
  await page.getByLabel("Expected digest (optional)").fill("");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(output).toHaveFieldValue(/^[0-9a-f]{64}$/u);

  await chooseSelectOption(page, page.getByLabel("Mode"), "Hash");
  await chooseSelectOption(page, page.getByLabel("Algorithm"), "BLAKE3-256");
  await chooseSelectOption(page, page.getByLabel("Input type"), "File");
  await page.getByLabel("Choose file").setInputFiles({
    name: "checksum.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("PRIVATE_HASH_FILE_9f10"),
  });
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(output).toHaveFieldValue(/^[0-9a-f]{64}$/u);
  await expect(
    page.getByText("Input bytes: 22 · checksum.bin", { exact: true }),
  ).toBeVisible();

  await chooseSelectOption(page, page.getByLabel("Algorithm"), "SHA-256");
  await chooseSelectOption(page, page.getByLabel("Input type"), "File batch");
  await page.getByLabel("Choose batch files").setInputFiles([
    {
      name: "batch-first.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("PRIVATE_BATCH_DUPLICATE_71"),
    },
    {
      name: "batch-copy.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("PRIVATE_BATCH_DUPLICATE_71"),
    },
    {
      name: "batch-other.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("PRIVATE_BATCH_DIFFERENT_71"),
    },
  ]);
  await page.getByRole("button", { name: "Calculate batch" }).click();
  await expect(
    page.getByText("3 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(page.getByText("1 candidate duplicate group")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download manifest" }),
  ).toBeEnabled();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  const externalized = `${requests.join("\n")} ${await page.evaluate(() =>
    JSON.stringify({ ...window.localStorage }),
  )}`;
  expect(externalized).not.toContain("LOCAL_SECRET_KEY_42");
  expect(externalized).not.toContain("PRIVATE_HASH_FILE_9f10");
  expect(externalized).not.toContain("PRIVATE_BATCH_DUPLICATE_71");
  expect(externalized).not.toContain("batch-first.bin");
});

test("generates and verifies SRI metadata locally for text, files, and batches", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/sri-integrity");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SRI Integrity Generator & Verifier",
  );

  const privateText = "PRIVATE_SRI_ASSET_81f2";
  await page.getByLabel("Resource text (UTF-8)").fill(privateText);
  await page.getByLabel("sha256").click();
  await page.getByLabel("sha512").click();
  await page.getByRole("button", { name: "Generate metadata" }).click();
  const output = page.getByLabel("Computed SRI metadata");
  await expect(output).toHaveFieldValue(
    /^sha256-[A-Za-z0-9+/]{43}= sha384-[A-Za-z0-9+/]{64} sha512-[A-Za-z0-9+/]{86}==$/u,
  );
  const generated = await getFieldValue(output);

  await chooseSelectOption(page, page.getByLabel("Mode"), "Verify");
  await page
    .getByRole("textbox", { name: "SRI metadata", exact: true })
    .fill(generated);
  await page.getByRole("button", { name: "Verify metadata" }).click();
  await expect(page.getByText("Strongest metadata matches")).toBeVisible();

  await page.getByLabel("Resource text (UTF-8)").fill(`${privateText}-changed`);
  await page.getByRole("button", { name: "Verify metadata" }).click();
  await expect(
    page.getByText("Strongest metadata does not match"),
  ).toBeVisible();

  await chooseSelectOption(page, page.getByLabel("Mode"), "Generate");
  await chooseSelectOption(page, page.getByLabel("Input type"), "File");
  await page.getByLabel("Choose file").setInputFiles({
    name: "asset.js",
    mimeType: "application/javascript",
    buffer: Buffer.from("PRIVATE_SRI_FILE_4c0a"),
  });
  await page.getByRole("button", { name: "Generate metadata" }).click();
  await expect(output).toHaveFieldValue(/^sha256-[A-Za-z0-9+/]{43}=/u);
  await expect(
    page.getByText("Input bytes: 21 · asset.js", { exact: true }),
  ).toBeVisible();

  await chooseSelectOption(page, page.getByLabel("Input type"), "File batch");
  await page.getByLabel("Choose SRI batch files").setInputFiles([
    {
      name: "batch-app.js",
      mimeType: "application/javascript",
      buffer: Buffer.from("PRIVATE_SRI_BATCH_APP_31"),
    },
    {
      name: "batch-style.css",
      mimeType: "text/css",
      buffer: Buffer.from("PRIVATE_SRI_BATCH_CSS_31"),
    },
    {
      name: "batch-worker.js",
      mimeType: "application/javascript",
      buffer: Buffer.from("PRIVATE_SRI_BATCH_WORKER_31"),
    },
  ]);
  await page.getByRole("button", { name: "Generate batch metadata" }).click();
  await expect(
    page.getByText("3 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download manifest" }),
  ).toBeEnabled();
  await expect(page.getByText(/^sha256-/u)).toHaveCount(3);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  const externalized = `${requests.join("\n")} ${await page.evaluate(() =>
    JSON.stringify({ ...window.localStorage }),
  )}`;
  expect(externalized).not.toContain(privateText);
  expect(externalized).not.toContain("PRIVATE_SRI_FILE_4c0a");
  expect(externalized).not.toContain("PRIVATE_SRI_BATCH_APP_31");
  expect(externalized).not.toContain("batch-app.js");
});

test("round-trips AES-GCM text locally with copy, download, and localization", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "PRIVATE_AES_GCM_7f31_秘密";
  const aad = "tenant:研发";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/aes-gcm");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "AES-GCM Encryption Workbench",
  );
  await chooseSelectOption(
    page,
    page.getByLabel("Generated key length"),
    "AES-256",
  );
  await page.getByRole("button", { name: "Generate new key" }).click();
  const key = page.getByLabel("AES key");
  await expect(key).toHaveFieldValue(/^[A-Za-z0-9_-]{43}$/u);
  await expect(key).toHaveCSS("-webkit-text-security", "disc");
  await expect(page.getByRole("button", { name: "Show key" })).toBeVisible();

  await page.getByLabel("Plaintext to encrypt").fill(marker);
  await chooseSelectOption(
    page,
    page.getByLabel("Additional authenticated data (AAD)"),
    "AAD text",
  );
  await page
    .getByRole("textbox", {
      name: "Additional authenticated data (AAD)",
      exact: true,
    })
    .fill(aad);
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  await expect(
    page.getByText("Encryption and authentication completed"),
  ).toBeVisible();

  const packageOutput = page.getByLabel("Canonical JSON package");
  const envelope = await getFieldValue(packageOutput);
  expect(JSON.parse(envelope)).toMatchObject({
    format: "it-tools-aes-gcm",
    version: 1,
    algorithm: "AES-GCM",
    keyLength: 256,
    tagLength: 128,
  });
  await page.getByRole("button", { name: "Copy JSON package" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(envelope);

  for (const [button, fileName] of [
    ["Download JSON package", "aes-gcm-envelope.json"],
    ["Download ciphertext", "aes-gcm-ciphertext.bin"],
    ["Download report", "aes-gcm-report.json"],
  ] as const) {
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: button }).click();
    expect((await downloadPromise).suggestedFilename()).toBe(fileName);
  }

  await chooseSelectOption(page, page.getByLabel("Operation"), "Decrypt");
  await page.getByLabel("AES-GCM JSON package").fill(envelope);
  await page.getByRole("button", { name: "Authenticate and decrypt" }).click();
  await expect(
    page.getByText("Authentication valid; decryption completed"),
  ).toBeVisible();
  await expect(page.getByLabel("Result")).toHaveFieldValue(marker);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(marker);
  const plaintextDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download plaintext" }).click();
  expect((await plaintextDownload).suggestedFilename()).toBe(
    "aes-gcm-plaintext.txt",
  );

  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  expect(`${requests.join("\n")} ${persisted}`).not.toContain(marker);
  expect(`${requests.join("\n")} ${persisted}`).not.toContain(aad);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/aes-gcm$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "AES-GCM 加解密工作台",
  );
  await expect(page.getByLabel("操作", { exact: true })).toHaveText("加密");
  await expect(page.getByRole("button", { name: "生成新密钥" })).toBeVisible();
  await expect(
    page.getByText(/所有密码学操作仅在当前浏览器 Worker 中完成/u),
  ).toBeVisible();
});

test("converts number representations locally with copy, download, localization, and mobile layout", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const inputs = ["FF", "AA", "CC", "80", "NaN", "00000001", "XYZ"];
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/number-base-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Number Base & Representation",
  );
  await expect(
    page.getByText(/Integer bases are explicit and limited to 4096 bits/u),
  ).toBeVisible();

  await page.getByLabel("Input base").fill("16");
  await page.getByLabel("Output bases").fill("2, 10, 36");
  const input = page.getByLabel("Input value");
  await input.fill(inputs[0]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.getByRole("textbox", { name: "Base 2" })).toHaveFieldValue(
    "11111111",
  );
  await expect(page.getByRole("textbox", { name: "Base 36" })).toHaveFieldValue(
    "73",
  );
  await page.getByRole("button", { name: "Copy Base 36" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("73");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Base 36: 73");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "number-base-converter-report.txt",
  );

  await chooseSelectOption(
    page,
    page.getByLabel("Conversion mode"),
    "Two's complement",
  );
  await chooseSelectOption(page, page.getByLabel("Bit width"), "8");
  await page.getByLabel("Input value").fill(inputs[0]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Unsigned decimal" }),
  ).toHaveFieldValue("255");
  await expect(
    page.getByRole("textbox", { name: "Signed decimal", exact: true }),
  ).toHaveFieldValue("-1");

  await chooseSelectOption(page, page.getByLabel("Conversion mode"), "Bitwise");
  await page.getByLabel("Left operand").fill(inputs[1]);
  await page.getByLabel("Right operand").fill(inputs[2]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Hexadecimal" }),
  ).toHaveFieldValue("88");
  await chooseSelectOption(
    page,
    page.getByLabel("Operation"),
    "Arithmetic right shift",
  );
  await page.getByLabel("Left operand").fill(inputs[3]);
  await page.getByLabel("Shift amount").fill("1");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Hexadecimal" }),
  ).toHaveFieldValue("C0");
  await expect(
    page.getByRole("textbox", { name: "Signed decimal", exact: true }),
  ).toHaveFieldValue("-64");

  await chooseSelectOption(
    page,
    page.getByLabel("Conversion mode"),
    "IEEE-754",
  );
  await page.getByLabel("Represented value").fill(inputs[4]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Classification" }),
  ).toHaveFieldValue("nan");
  await expect(
    page.getByRole("textbox", { name: "Hexadecimal" }),
  ).toHaveFieldValue("7FF8000000000000");
  await chooseSelectOption(
    page,
    page.getByLabel("Direction"),
    "Decode bit pattern",
  );
  await chooseSelectOption(
    page,
    page.getByLabel("Floating-point format"),
    "binary32",
  );
  const bits = page.getByLabel("Hexadecimal bit pattern");
  await bits.fill(inputs[5]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Classification" }),
  ).toHaveFieldValue("subnormal");
  await bits.fill(inputs[6]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByText(/must contain exactly 8 hexadecimal digits/u),
  ).toBeVisible();

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(() =>
    JSON.stringify({ ...localStorage }),
  );
  for (const value of [inputs[5], inputs[6]]) {
    expect(persisted).not.toContain(value);
  }

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/number-base-converter$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "数字进制与表示",
  );
  await expect(page.getByLabel("转换模式")).toHaveText("整数进制");
  await expect(
    page.getByRole("button", { name: "转换", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/固定位宽运算会按所选位宽截断/u)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test("restores number converter drafts, presets, history, and text handoffs", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(30_000);
  await page.goto("/en/tools/number-base-converter");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await workspace.getByRole("button", { name: "Enable drafts" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Input value").fill("42");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.getByLabel("Input value")).toHaveFieldValue("42");

  await chooseSelectOption(page, page.getByLabel("Conversion mode"), "Bitwise");
  await page.getByLabel("Input base").fill("16");
  await chooseSelectOption(page, page.getByLabel("Bit width"), "8");
  await chooseSelectOption(page, page.getByLabel("Operation"), "XOR");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByPlaceholder("Preset name").fill("hex xor 8");
  await workspace
    .getByRole("button", { name: "Save or update current settings" })
    .click();
  await expect(workspace.getByText("hex xor 8")).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();

  await chooseSelectOption(
    page,
    page.getByLabel("Conversion mode"),
    "Integer bases",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByRole("button", { name: "Apply preset" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect(page.getByLabel("Conversion mode")).toContainText("Bitwise");
  await expect(page.getByLabel("Bit width")).toContainText("8");
  await expect(page.getByLabel("Operation")).toContainText("XOR");

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await history.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Left operand").fill("AA");
  await page.getByLabel("Right operand").fill("CC");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Hexadecimal" }),
  ).toHaveFieldValue("66");

  await page.getByLabel("Left operand").fill("FF");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  await confirmation.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Left operand")).toHaveFieldValue("AA");
  await expect(page.getByLabel("Right operand")).toHaveFieldValue("CC");
  await expect(
    page.getByRole("textbox", { name: "Hexadecimal" }),
  ).toHaveFieldValue("66");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await workspace
    .getByRole("button", { name: "Base Encoder & Decoder" })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/base-encoder$/u);
  await page
    .getByRole("dialog", { name: "Replace target input?" })
    .getByRole("button", { name: "Replace" })
    .click();
  await expect(page.getByRole("textbox", { name: "Input" })).toHaveFieldValue(
    /Mode: bitwise[\s\S]*Hexadecimal: 66/u,
  );
});

test("converts units locally with copy, download, localization, and mobile layout", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "12345.6789012";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/unit-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Unit Converter",
  );
  await expect(
    page.getByText(/Results use up to 12 significant digits/u),
  ).toBeVisible();

  const input = page.getByLabel("Input value");
  await input.fill(marker);
  await page.getByRole("button", { name: "Convert", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Converted value" }),
  ).toHaveFieldValue("40504.1958701");

  await page.getByRole("button", { name: "Copy converted value" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("40504.1958701");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Output: 40504.1958701 ft");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "unit-converter-report.txt",
  );

  const scenarios = [
    ["Area", "1", "10.7639104167"],
    ["Mass", "1", "2.20462262185"],
    ["Temperature", "100", "212"],
    ["Speed", "100", "62.1371192237"],
    ["Pressure", "100", "14.503773773"],
    ["Energy", "1", "3600"],
    ["Data capacity", "1", "0.953674316406"],
  ] as const;
  for (const [category, value, expected] of scenarios) {
    await chooseSelectOption(page, page.getByLabel("Unit category"), category);
    await input.fill(value);
    await page.getByRole("button", { name: "Convert", exact: true }).click();
    await expect(
      page.getByRole("textbox", { name: "Converted value" }),
    ).toHaveFieldValue(expected);
  }

  await input.fill("NaN");
  await page.getByRole("button", { name: "Convert", exact: true }).click();
  await expect(page.getByText("Enter a finite decimal value.")).toBeVisible();

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  expect(`${requests.join("\n")} ${persisted}`).not.toContain(marker);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/unit-converter$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("单位换算");
  await expect(page.getByLabel("单位类别")).toHaveText("长度");
  await expect(page.getByLabel("源单位")).toContainText("米 (m)");
  await expect(
    page.getByRole("button", { name: "转换", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/SI 与 IEC 容量前缀严格区分/u)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test("restores unit converter drafts, presets, history, and text handoffs", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(30_000);
  await page.goto("/en/tools/unit-converter");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await workspace.getByRole("button", { name: "Enable drafts" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Input value").fill("100");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.getByLabel("Input value")).toHaveFieldValue("100");

  await chooseSelectOption(
    page,
    page.getByLabel("Unit category"),
    "Temperature",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByPlaceholder("Preset name").fill("celsius to fahrenheit");
  await workspace
    .getByRole("button", { name: "Save or update current settings" })
    .click();
  await expect(workspace.getByText("celsius to fahrenheit")).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();

  await chooseSelectOption(page, page.getByLabel("Unit category"), "Length");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByRole("button", { name: "Apply preset" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect(page.getByLabel("Unit category")).toContainText("Temperature");
  await expect(page.getByLabel("From unit")).toContainText("Celsius (°C)");
  await expect(page.getByLabel("To unit")).toContainText("Fahrenheit (°F)");

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await history.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Convert", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Converted value" }),
  ).toHaveFieldValue("212");

  await page.getByLabel("Input value").fill("0");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  await confirmation.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Input value")).toHaveFieldValue("100");
  await expect(
    page.getByRole("textbox", { name: "Converted value" }),
  ).toHaveFieldValue("212");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTarget(workspace, "Number Base & Representation");
  await expect(page).toHaveURL(/\/en\/tools\/number-base-converter$/u);
  await expect(page.getByLabel("Input value")).toHaveFieldValue(
    /Category: temperature[\s\S]*Output: 212 °F/u,
  );
});

test("calculates math locally with copy, download, localization, and mobile layout", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "12345.6789012";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/math-calculator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Math Calculator",
  );
  await expect(page.getByText(/up to 12 significant digits/u)).toBeVisible();

  await page.getByLabel("Percentage").fill("25");
  await page.getByLabel("Value").fill(marker);
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveFieldValue(
    "3086.4197253",
  );

  await page.getByRole("button", { name: "Copy result" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("3086.4197253");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Value: 12345.6789012\nResult: 3086.4197253");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "math-calculator-report.txt",
  );

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "Ratio",
  );
  await page.getByLabel("Left ratio term").fill("12");
  await page.getByLabel("Right ratio term").fill("18");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Simplified ratio" }),
  ).toHaveFieldValue("2:3");

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "Average",
  );
  await page
    .getByLabel("Value list")
    .fill("10000000000000000, 1\n-10000000000000000");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Count" })).toHaveFieldValue(
    "3",
  );
  await expect(page.getByRole("textbox", { name: "Sum" })).toHaveFieldValue(
    "1",
  );
  await expect(page.getByRole("textbox", { name: "Mean" })).toHaveFieldValue(
    "0.333333333333",
  );

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "Combinatorics",
  );
  await page.getByRole("textbox", { name: "n", exact: true }).fill("100");
  await page.getByRole("textbox", { name: "r", exact: true }).fill("3");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveFieldValue(
    "161700",
  );
  await page.getByRole("textbox", { name: "r", exact: true }).fill("101");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByText("The selected count cannot exceed the total count."),
  ).toBeVisible();

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  expect(`${requests.join("\n")} ${persisted}`).not.toContain(marker);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/math-calculator$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "数学计算器",
  );
  await expect(page.getByLabel("计算类别")).toContainText("百分比");
  await expect(page.getByLabel("计算方式")).toContainText("求某数的百分比");
  await expect(
    page.getByRole("button", { name: "计算", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/排列组合使用精确整数/u)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test("restores math calculator drafts, presets, history, and text handoffs", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(30_000);
  await page.goto("/en/tools/math-calculator");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await workspace.getByRole("button", { name: "Enable drafts" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Percentage").fill("25");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.getByLabel("Percentage")).toHaveFieldValue("25");

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "Combinatorics",
  );
  await chooseSelectOption(page, page.getByLabel("Operation"), "Factorial");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByPlaceholder("Preset name").fill("exact factorial");
  await workspace
    .getByRole("button", { name: "Save or update current settings" })
    .click();
  await expect(workspace.getByText("exact factorial")).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "Percentage",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByRole("button", { name: "Apply preset" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect(page.getByLabel("Calculation category")).toContainText(
    "Combinatorics",
  );
  await expect(page.getByLabel("Operation")).toContainText("Factorial");

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await history.getByRole("button", { name: "Close" }).click();
  await page.getByRole("textbox", { name: "n", exact: true }).fill("10");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveFieldValue(
    "3628800",
  );

  await page.getByRole("textbox", { name: "n", exact: true }).fill("5");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  await confirmation.getByRole("button", { name: "Restore" }).click();
  await expect(
    page.getByRole("textbox", { name: "n", exact: true }),
  ).toHaveFieldValue("10");
  await expect(page.getByRole("textbox", { name: "Result" })).toHaveFieldValue(
    "3628800",
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTarget(workspace, "Number Base & Representation");
  await expect(page).toHaveURL(/\/en\/tools\/number-base-converter$/u);
  await expect(page.getByLabel("Input value")).toHaveFieldValue(
    /Mode: combinatorics[\s\S]*Operation: factorial[\s\S]*Result: 3628800/u,
  );
});

test("calculates network values locally with copy, download, localization, and mobile layout", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "12345.6789012";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/network-calculator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Network Calculator",
  );
  await expect(page.getByText(/exact SI\/IEC conversions/u)).toBeVisible();

  await page.getByLabel("Data size").fill(marker);
  await page.getByRole("textbox", { name: "Duration", exact: true }).fill("8");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Required bandwidth (Gbit/s)" }),
  ).toHaveFieldValue(marker);

  await page.getByRole("button", { name: "Copy result" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(`Bandwidth: ${marker} Gbit/s`);
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain(
      `Data size: ${marker} GB\nDuration: 8 s\nBandwidth: ${marker} Gbit/s`,
    );
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "network-calculator-report.txt",
  );

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "Download time",
  );
  await page.getByLabel("Data size").fill("1");
  await page
    .getByRole("textbox", { name: "Bandwidth", exact: true })
    .fill("100");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Download duration (s)" }),
  ).toHaveFieldValue("85.89934592");

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "Storage capacity",
  );
  await page
    .getByRole("textbox", { name: "Bandwidth", exact: true })
    .fill("25");
  await page.getByRole("textbox", { name: "Duration", exact: true }).fill("24");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Storage capacity (GB)" }),
  ).toHaveFieldValue("270");

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "SLA availability",
  );
  await page.getByLabel("Availability percentage").fill("99.99");
  await page.getByRole("textbox", { name: "Period", exact: true }).fill("30");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Required uptime (min)" }),
  ).toHaveFieldValue("43195.68");
  await expect(
    page.getByRole("textbox", { name: "Allowed downtime (min)" }),
  ).toHaveFieldValue("4.32");
  await page.getByLabel("Availability percentage").fill("100.01");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByText("Enter a value within the supported range."),
  ).toBeVisible();

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  expect(`${requests.join("\n")} ${persisted}`).not.toContain(marker);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/network-calculator$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "网络计算器",
  );
  await expect(page.getByLabel("计算类别")).toContainText("所需带宽");
  await expect(
    page.getByRole("button", { name: "计算", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/精确 SI\/IEC 换算/u)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test("restores network calculator drafts, presets, history, and text handoffs", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(30_000);
  await page.goto("/en/tools/network-calculator");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await workspace.getByRole("button", { name: "Enable drafts" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Data size").fill("1");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.getByLabel("Data size")).toHaveFieldValue("1");

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "SLA availability",
  );
  await chooseSelectOption(page, page.getByLabel("Period unit"), "Week (week)");
  await chooseSelectOption(page, page.getByLabel("Duration unit"), "Hour (h)");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByPlaceholder("Preset name").fill("weekly SLA");
  await workspace
    .getByRole("button", { name: "Save or update current settings" })
    .click();
  await expect(workspace.getByText("weekly SLA")).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation category"),
    "Required bandwidth",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByRole("button", { name: "Apply preset" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect(page.getByLabel("Calculation category")).toContainText(
    "SLA availability",
  );
  await expect(page.getByLabel("Period unit")).toContainText("Week (week)");
  await expect(page.getByLabel("Duration unit")).toContainText("Hour (h)");

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await history.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Availability percentage").fill("99.9");
  await page.getByRole("textbox", { name: "Period", exact: true }).fill("1");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Allowed downtime (h)" }),
  ).toHaveFieldValue("0.168");

  await page.getByLabel("Availability percentage").fill("99");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  await confirmation.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Availability percentage")).toHaveFieldValue(
    "99.9",
  );
  await expect(
    page.getByRole("textbox", { name: "Allowed downtime (h)" }),
  ).toHaveFieldValue("0.168");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTarget(workspace, "Number Base & Representation");
  await expect(page).toHaveURL(/\/en\/tools\/number-base-converter$/u);
  await expect(page.getByLabel("Input value")).toHaveFieldValue(
    /Mode: sla[\s\S]*Availability: 99.9%[\s\S]*Allowed downtime: 0.168 h/u,
  );
});

test("converts Unix permissions locally with copy, download, localization, and mobile layout", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "4755";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/unix-permissions");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Unix Permissions & chmod",
  );
  await expect(
    page.getByText(/Expressions require an explicit/u),
  ).toBeVisible();

  await page.getByLabel("Permission mode").fill(marker);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Four-digit octal" }),
  ).toHaveFieldValue(marker);
  await expect(
    page.getByRole("textbox", { name: "Symbolic permissions" }),
  ).toHaveFieldValue("rwsr-xr-x");
  await expect(
    page.getByRole("textbox", { name: "chmod command" }),
  ).toHaveFieldValue(`chmod ${marker}`);

  await page.getByRole("button", { name: "Copy Symbolic permissions" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("rwsr-xr-x");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain(`Input: ${marker}\nOctal: ${marker}`);
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "unix-permissions-report.txt",
  );

  await chooseSelectOption(
    page,
    page.getByLabel("Operation mode"),
    "Apply chmod expression",
  );
  await page.getByLabel("Base permission mode").fill("0644");
  await page.getByLabel("chmod expression").fill("u+x,g+w,o-r");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Four-digit octal" }),
  ).toHaveFieldValue("0760");
  await expect(
    page.getByRole("textbox", { name: "Symbolic permissions" }),
  ).toHaveFieldValue("rwxrw----");
  await page.getByLabel("chmod expression").fill("g=u");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByText(/Use an explicit u, g, o, or a target/u),
  ).toBeVisible();

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  expect(`${requests.join("\n")} ${persisted}`).not.toContain(marker);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/unix-permissions$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Unix 权限与 chmod",
  );
  await expect(page.getByLabel("操作模式")).toContainText("转换权限模式");
  await expect(
    page.getByRole("button", { name: "计算", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/表达式必须显式指定/u)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test("restores Unix permission drafts, presets, history, and text handoffs", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(30_000);
  await page.goto("/en/tools/unix-permissions");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await workspace.getByRole("button", { name: "Enable drafts" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Permission mode").fill("0755");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.getByLabel("Permission mode")).toHaveFieldValue("0755");

  await chooseSelectOption(
    page,
    page.getByLabel("Operation mode"),
    "Apply chmod expression",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByPlaceholder("Preset name").fill("apply mode");
  await workspace
    .getByRole("button", { name: "Save or update current settings" })
    .click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await chooseSelectOption(
    page,
    page.getByLabel("Operation mode"),
    "Convert permission mode",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByRole("button", { name: "Apply preset" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect(page.getByLabel("Operation mode")).toContainText(
    "Apply chmod expression",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await history.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Base permission mode").fill("0644");
  await page.getByLabel("chmod expression").fill("u+x");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Four-digit octal" }),
  ).toHaveFieldValue("0744");

  await page.getByLabel("Base permission mode").fill("0600");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  await confirmation.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Base permission mode")).toHaveFieldValue(
    "0644",
  );
  await expect(
    page.getByRole("textbox", { name: "Four-digit octal" }),
  ).toHaveFieldValue("0744");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTarget(workspace, "Number Base & Representation");
  await expect(page).toHaveURL(/\/en\/tools\/number-base-converter$/u);
  await expect(page.getByLabel("Input value")).toHaveFieldValue(
    /Mode: apply[\s\S]*Base: 0644[\s\S]*Expression: u\+x[\s\S]*Octal: 0744/u,
  );
});

test("evaluates SemVer locally with copy, download, localization, and mobile layout", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "private-semver-7c93";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/semver");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SemVer Compare & Range",
  );
  await expect(
    page.getByText(/Prereleases only match explicit/u),
  ).toBeVisible();

  await page.getByLabel("Left version").fill(`1.0.0+${marker}`);
  await page.getByLabel("Right version").fill("1.0.0+right");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(
    page.getByRole("textbox", { name: "Precedence relationship" }),
  ).toHaveFieldValue(`1.0.0+${marker} = 1.0.0+right`);
  await expect(
    page.getByRole("textbox", { name: "Comparison value" }),
  ).toHaveFieldValue("0");

  await page.getByRole("button", { name: "Copy Comparison value" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("0");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain(`Left: 1.0.0+${marker}\nRight: 1.0.0+right`);
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe("semver-report.txt");

  await chooseSelectOption(
    page,
    page.getByLabel("Operation mode"),
    "Test version range",
  );
  await page.getByLabel("Version to test").fill("2.1.0-beta.2");
  await page
    .getByLabel("Version range")
    .fill("^1.0.0 || >=2.1.0-beta.1 <2.2.0");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(
    page.getByRole("textbox", { name: "Satisfies range" }),
  ).toHaveFieldValue("Yes");
  await expect(
    page.getByRole("textbox", { name: "Matched alternative" }),
  ).toHaveFieldValue("2");

  await page.getByLabel("Version range").fill(">=2.1.0 <3.0.0");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(
    page.getByRole("textbox", { name: "Satisfies range" }),
  ).toHaveFieldValue("No");
  await expect(
    page.getByRole("textbox", { name: "Matched alternative" }),
  ).toHaveFieldValue("None");
  await page.getByLabel("Version to test").fill("v2.1.0");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.locator("p[role='alert']")).toContainText(
    "Enter a strict SemVer 2.0 version",
  );

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  expect(`${requests.join("\n")} ${persisted}`).not.toContain(marker);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/semver$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SemVer 比较与范围",
  );
  await expect(page.getByLabel("操作模式")).toContainText("比较版本");
  await expect(page.getByRole("button", { name: "运行" })).toBeVisible();
  await expect(page.getByText(/预发布版本仅匹配/u)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test("restores SemVer drafts, presets, history, and text handoffs", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(30_000);
  await page.goto("/en/tools/semver");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await workspace.getByRole("button", { name: "Enable drafts" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Left version").fill("3.2.1");
  await page.getByLabel("Right version").fill("4.0.0");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.getByLabel("Left version")).toHaveFieldValue("3.2.1");
  await expect(page.getByLabel("Right version")).toHaveFieldValue("");

  await chooseSelectOption(
    page,
    page.getByLabel("Operation mode"),
    "Test version range",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByPlaceholder("Preset name").fill("range mode");
  await workspace
    .getByRole("button", { name: "Save or update current settings" })
    .click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await chooseSelectOption(
    page,
    page.getByLabel("Operation mode"),
    "Compare versions",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByRole("button", { name: "Apply preset" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect(page.getByLabel("Operation mode")).toContainText(
    "Test version range",
  );
  await expect(page.getByLabel("Version to test")).toHaveFieldValue("");

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await history.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Version to test").fill("3.2.1");
  await page.getByLabel("Version range").fill("^3.0.0");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(
    page.getByRole("textbox", { name: "Satisfies range" }),
  ).toHaveFieldValue("Yes");

  await page.getByLabel("Version to test").fill("4.0.0");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  await confirmation.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Version to test")).toHaveFieldValue("3.2.1");
  await expect(page.getByLabel("Version range")).toHaveFieldValue("^3.0.0");
  await expect(
    page.getByRole("textbox", { name: "Satisfies range" }),
  ).toHaveFieldValue("Yes");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTarget(workspace, "Number Base & Representation");
  await expect(page).toHaveURL(/\/en\/tools\/number-base-converter$/u);
  await expect(page.getByLabel("Input value")).toHaveFieldValue(
    /Mode: range[\s\S]*Version: 3.2.1[\s\S]*Range: \^3.0.0[\s\S]*Satisfies: yes[\s\S]*Matched alternative: 1/u,
  );
});

test("previews Cron locally with generation, copy, download, localization, and mobile layout", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/cron");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Cron Expression & Preview",
  );
  await chooseTimeZone(page, "IANA time zone", "UTC");
  await page
    .getByRole("textbox", { name: "Cron expression" })
    .fill("*/15 * * * *");
  await page.getByLabel("Reference instant").fill("2026-01-01T00:15:00Z");
  await page.getByLabel("Preview count").fill("2");
  await page.getByRole("button", { name: "Parse and preview" }).click();
  await expect(
    page.getByRole("textbox", { name: "Normalized expression" }),
  ).toHaveFieldValue("*/15 * * * *");
  await expect(
    page.getByText("2026-01-01T00:30:00.000Z").first(),
  ).toBeVisible();
  await expect(
    page.getByText("2026-01-01T00:45:00.000Z").first(),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Copy Execution 1", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("2026-01-01T00:30:00.000Z");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Expression: */15 * * * *\nTime zone: UTC");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe("cron-report.txt");

  await chooseSelectOption(
    page,
    page.getByLabel("Input mode"),
    "Five-field builder",
  );
  await page.getByLabel("Minute").fill("0");
  await page.getByLabel("Hour").fill("9");
  await page.getByLabel("Day of week").fill("MON-FRI");
  await page.getByRole("button", { name: "Generate and preview" }).click();
  await expect(
    page.getByRole("textbox", { name: "Normalized expression" }),
  ).toHaveFieldValue("0 9 * * MON-FRI");

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/cron$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Cron 表达式与预览",
  );
  await expect(page.getByRole("button", { name: "解析并预览" })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test("restores Cron drafts, presets, history, and text handoffs", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  test.setTimeout(30_000);
  await page.goto("/en/tools/cron");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await workspace.getByRole("button", { name: "Enable drafts" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await page
    .getByRole("textbox", { name: "Cron expression" })
    .fill("0 12 * * MON");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Cron expression" }),
  ).toHaveFieldValue("0 12 * * MON");

  await chooseSelectOption(
    page,
    page.getByLabel("Input mode"),
    "Five-field builder",
  );
  await page.getByLabel("Preview count").fill("3");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByPlaceholder("Preset name").fill("cron builder");
  await workspace
    .getByRole("button", { name: "Save or update current settings" })
    .click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await chooseSelectOption(
    page,
    page.getByLabel("Input mode"),
    "Full expression",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByRole("button", { name: "Apply preset" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect(page.getByLabel("Input mode")).toContainText(
    "Five-field builder",
  );
  await expect(page.getByLabel("Preview count")).toHaveFieldValue("3");
  await expect(page.getByLabel("Minute")).toHaveFieldValue("*");

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await history.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Minute").fill("15");
  await page.getByLabel("Reference instant").fill("2026-01-01T00:00:00Z");
  await page.getByRole("button", { name: "Generate and preview" }).click();
  await expect(
    page.getByRole("textbox", { name: "Normalized expression" }),
  ).toHaveFieldValue("15 * * * *");

  await page.getByLabel("Minute").fill("30");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  await confirmation.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Minute")).toHaveFieldValue("15");
  await expect(
    page.getByRole("textbox", { name: "Normalized expression" }),
  ).toHaveFieldValue("15 * * * *");
  await page.getByLabel("Reference instant").fill("2026-01-01T00:00:01Z");
  await page.getByRole("button", { name: "Generate and preview" }).click();

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTarget(workspace, "Number Base & Representation");
  await expect(page).toHaveURL(/\/en\/tools\/number-base-converter$/u);
  await expect(page.getByLabel("Input value")).toHaveFieldValue(
    /Expression: 15 \* \* \* \*[\s\S]*Time zone:[\s\S]*Execution 1 ISO 8601:/u,
  );
});

test("converts Unix time locally with copy, download, localization, and explicit formats", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const inputs = [
    "1704067200.123",
    "-1704067200123",
    "2024-01-01T08:30:00+08:00",
    "Sun, 06 Nov 1994 08:49:37 GMT",
    "2024-01-01T00:00:00",
  ];
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/unix-time-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Unix Time Converter",
  );
  await expect(
    page.getByText(
      /never guesses Unix units or uses the browser's local time zone/u,
    ),
  ).toBeVisible();

  const input = page.getByLabel("Time value");
  await input.fill(inputs[0]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Unix seconds" }),
  ).toHaveFieldValue("1704067200.123");
  await expect(
    page.getByRole("textbox", { name: "Unix milliseconds" }),
  ).toHaveFieldValue("1704067200123");
  await expect(
    page.getByRole("textbox", { name: "ISO 8601 (UTC)" }),
  ).toHaveFieldValue("2024-01-01T00:00:00.123Z");
  await expect(
    page.getByRole("textbox", { name: "HTTP-date" }),
  ).toHaveFieldValue("Mon, 01 Jan 2024 00:00:00 GMT");
  await expect(page.getByRole("status")).toContainText(
    "milliseconds are omitted",
  );

  await page.getByRole("button", { name: "Copy Unix seconds" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("1704067200.123");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("ISO 8601 (UTC): 2024-01-01T00:00:00.123Z");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "unix-time-report.txt",
  );

  await chooseSelectOption(page, page.getByLabel("Unix unit"), "Milliseconds");
  await input.fill(inputs[1]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Unix seconds" }),
  ).toHaveFieldValue("-1704067200.123");
  await expect(
    page.getByRole("textbox", { name: "ISO 8601 (UTC)" }),
  ).toHaveFieldValue("1916-01-01T23:59:59.877Z");

  await chooseSelectOption(
    page,
    page.getByLabel("Input format"),
    "Date and time",
  );
  await input.fill(inputs[2]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Unix seconds" }),
  ).toHaveFieldValue("1704069000");
  await expect(
    page.getByRole("textbox", { name: "ISO 8601 (UTC)" }),
  ).toHaveFieldValue("2024-01-01T00:30:00.000Z");
  await expect(page.locator("dd").filter({ hasText: "RFC 3339" })).toHaveText(
    "RFC 3339",
  );

  await input.fill(inputs[3]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Unix seconds" }),
  ).toHaveFieldValue("784111777");
  await expect(
    page.getByRole("textbox", { name: "HTTP-date" }),
  ).toHaveFieldValue(inputs[3]);
  await expect(page.locator("dd").filter({ hasText: "HTTP-date" })).toHaveText(
    "HTTP-date",
  );

  await input.fill(inputs[4]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByText(
      "Enter a strict RFC 3339 date-time with an explicit offset or an IMF-fixdate HTTP date.",
      { exact: true },
    ),
  ).toBeVisible();

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  for (const value of inputs) {
    expect(`${requests.join("\n")} ${persisted}`).not.toContain(value);
  }

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/unix-time-converter$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Unix 时间转换",
  );
  await expect(page.getByLabel("输入格式")).toHaveText("Unix 时间戳");
  await expect(
    page.getByRole("button", { name: "转换", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/不会猜测 Unix 单位/u)).toBeVisible();
});

test("converts IANA time zones locally with DST, copy, download, and localization", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const inputs = [
    "2024-01-01T08:30:00.007",
    "2024-11-03T01:30",
    "2024-03-10T02:30",
    "2023-02-29T12:00",
  ];
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/time-zone-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Time Zone Converter",
  );
  await expect(
    page.getByText(
      /Repeated or nonexistent local times are never adjusted silently/u,
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove UTC" })).toBeVisible();

  await chooseTimeZone(page, "Source time zone", "Asia/Shanghai");
  await chooseTimeZone(page, "Target time zones", "America/New_York");
  const input = page.getByLabel("Local date and time");
  await input.fill(inputs[0]);
  await page.getByRole("button", { name: "Convert" }).click();

  await expect(
    page.getByRole("textbox", { name: "Absolute instant (ISO 8601)" }),
  ).toHaveFieldValue("2024-01-01T00:30:00.007Z");
  await expect(
    page.getByRole("textbox", { name: "Epoch milliseconds" }),
  ).toHaveFieldValue("1704069000007");
  const newYork = page.getByRole("article").filter({
    hasText: "Targets: America/New_York",
  });
  await expect(
    newYork.getByRole("textbox", { name: "Local time" }),
  ).toHaveFieldValue("2023-12-31T19:30:00.007");
  await expect(
    newYork.getByRole("textbox", { name: "UTC offset" }),
  ).toHaveFieldValue("-05:00");
  await expect(
    newYork.getByRole("textbox", { name: "Offset date-time" }),
  ).toHaveFieldValue("2023-12-31T19:30:00.007-05:00");

  await newYork.getByRole("button", { name: "Copy Offset date-time" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("2023-12-31T19:30:00.007-05:00");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Target: America/New_York | 2023-12-31T19:30:00.007-05:00");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "time-zone-conversion-report.txt",
  );

  await chooseTimeZone(page, "Source time zone", "America/New_York");
  await input.fill(inputs[1]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.getByText("Repeated local time")).toBeVisible();
  const candidates = page.getByRole("textbox", {
    name: "Absolute instant (ISO 8601)",
  });
  await expect(candidates).toHaveCount(2);
  await expect(candidates.nth(0)).toHaveFieldValue("2024-11-03T05:30:00.000Z");
  await expect(candidates.nth(1)).toHaveFieldValue("2024-11-03T06:30:00.000Z");
  await page.getByRole("button", { name: "Use later candidate" }).click();
  await expect(page.getByRole("status")).toContainText(
    "explicitly resolved to the later instant",
  );
  await expect(
    page.getByRole("textbox", { name: "Absolute instant (ISO 8601)" }),
  ).toHaveFieldValue("2024-11-03T06:30:00.000Z");

  await input.fill(inputs[2]);
  await chooseSelectOption(
    page,
    page.getByLabel("Repeated-time policy"),
    "Reject and show candidates",
  );
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Local time does not exist",
  );
  await expect(page.getByRole("status")).toContainText(
    "was not shifted automatically",
  );

  await input.fill(inputs[3]);
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "Enter a valid local date-time",
  );
  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  for (const value of inputs) {
    expect(`${requests.join("\n")} ${persisted}`).not.toContain(value);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/time-zone-converter$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("时区转换");
  await expect(page.getByLabel("来源时区")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "转换", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/不会被静默调整/u)).toBeVisible();
});

test("calculates date differences and ages locally with copy, download, and localization", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const inputs = [
    "2023-01-31",
    "2023-02-28",
    "2000-02-29",
    "2001-02-28",
    "2023-02-29",
  ];
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/date-difference");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Date Difference & Age",
  );
  await expect(
    page.getByText(/Calendar spans constrain month ends/u),
  ).toBeVisible();

  const start = page.getByLabel("Start date");
  const end = page.getByLabel("End date");
  await start.fill(inputs[0]);
  await end.fill(inputs[1]);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("Forward")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Signed total days" }),
  ).toHaveFieldValue("28");
  await expect(
    page.getByRole("textbox", { name: "Absolute total days" }),
  ).toHaveFieldValue("28");
  await expect(
    page.getByRole("textbox", { name: "Calendar span" }),
  ).toHaveFieldValue("0 years, 1 months, 0 days");

  await page.getByRole("button", { name: "Copy Absolute total days" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("28");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Calendar span: 0 years, 1 months, 0 days");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "date-difference-report.txt",
  );

  await start.fill(inputs[1]);
  await end.fill(inputs[0]);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("Reverse")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Signed total days" }),
  ).toHaveFieldValue("-28");
  await expect(
    page.getByRole("textbox", { name: "Absolute total days" }),
  ).toHaveFieldValue("28");

  await chooseSelectOption(page, page.getByLabel("Calculation type"), "Age");
  await page.getByLabel("Birth date").fill(inputs[2]);
  await page.getByLabel("As-of date").fill(inputs[3]);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Complete age" }),
  ).toHaveFieldValue("1 years, 0 months, 0 days");
  await expect(
    page.getByRole("textbox", { name: "Total days" }),
  ).toHaveFieldValue("365");

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/date-difference$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "日期差与年龄计算",
  );
  await chooseSelectOption(page, page.getByLabel("计算类型"), "日期差");
  await page.getByLabel("开始日期").fill(inputs[4]);
  await page.getByLabel("结束日期").fill("2024-01-01");
  await page.getByRole("button", { name: "计算", exact: true }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "开始日期无效。请使用 YYYY-MM-DD",
  );
  await expect(
    page.getByText(/闰日生日在非闰年按 2 月 28 日计算/u),
  ).toBeVisible();

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  for (const value of inputs) {
    expect(`${requests.join("\n")} ${persisted}`).not.toContain(value);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("counts and shifts business days locally with custom calendars and localization", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const inputs = [
    "2024-07-01",
    "2024-07-07",
    "2024-07-03",
    "2024-07-05",
    "2024-07-08",
    "2023-02-29",
  ];
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/business-day");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Business Day Calculator",
  );
  await expect(
    page.getByText(/Range counts include both endpoints/u),
  ).toBeVisible();

  const start = page.getByLabel("Start date");
  const end = page.getByLabel("End date");
  await start.fill(inputs[0]);
  await end.fill(inputs[1]);
  await page.getByLabel("Sunday").click();
  await page.getByLabel("Wednesday").click();
  await page
    .getByLabel("Holidays")
    .fill(`${inputs[2]}\n${inputs[3]}\n${inputs[3]}`);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("Forward", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Business days" }),
  ).toHaveFieldValue("4");
  await expect(
    page.getByRole("textbox", { name: "Calendar days (inclusive)" }),
  ).toHaveFieldValue("7");
  await expect(
    page.getByRole("textbox", { name: "Weekend days" }),
  ).toHaveFieldValue("2");
  await expect(
    page.getByRole("textbox", { name: "Holiday days" }),
  ).toHaveFieldValue("1");

  await page.getByRole("button", { name: "Copy Business days" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("4");
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Boundary: inclusive");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "business-day-report.txt",
  );

  await start.fill(inputs[1]);
  await end.fill(inputs[0]);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("Reverse", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Business days" }),
  ).toHaveFieldValue("4");

  await start.fill(inputs[2]);
  await end.fill(inputs[2]);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("No movement", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Business days" }),
  ).toHaveFieldValue("0");
  await expect(
    page.getByRole("textbox", { name: "Weekend days" }),
  ).toHaveFieldValue("1");

  await chooseSelectOption(
    page,
    page.getByLabel("Calculation type"),
    "Date shift",
  );
  await page.getByLabel("Wednesday").click();
  await page.getByLabel("Sunday").click();
  const shiftStart = page.getByLabel("Start date");
  const amount = page.getByLabel("Business days to shift");
  await shiftStart.fill(inputs[3]);
  await amount.fill("2");
  await page.getByLabel("Holidays").fill(inputs[4]);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Result date" }),
  ).toHaveFieldValue("2024-07-10");
  await expect(
    page.getByRole("textbox", { name: "Calendar days traversed" }),
  ).toHaveFieldValue("5");
  await expect(
    page.getByRole("textbox", { name: "Skipped weekend days" }),
  ).toHaveFieldValue("2");
  await expect(
    page.getByRole("textbox", { name: "Skipped holiday days" }),
  ).toHaveFieldValue("1");

  await shiftStart.fill(inputs[4]);
  await amount.fill("-1");
  await page.getByLabel("Holidays").fill("");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("Reverse", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Result date" }),
  ).toHaveFieldValue(inputs[3]);

  await amount.fill("0");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("No movement", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Result date" }),
  ).toHaveFieldValue(inputs[4]);
  await expect(
    page.getByRole("textbox", { name: "Calendar days traversed" }),
  ).toHaveFieldValue("0");

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/business-day$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "工作日计算",
  );
  await chooseSelectOption(page, page.getByLabel("计算类型"), "区间统计");
  await page.getByLabel("开始日期").fill(inputs[0]);
  await page.getByLabel("结束日期").fill(inputs[1]);
  await page.getByLabel("节假日").fill(inputs[5]);
  await page.getByRole("button", { name: "计算", exact: true }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "节假日无效。请每行输入一个 YYYY-MM-DD",
  );

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  for (const value of inputs) {
    expect(`${requests.join("\n")} ${persisted}`).not.toContain(value);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("tracks a countdown locally across zero with DST, copy, download, and localization", async ({
  page,
  context,
}) => {
  test.setTimeout(30_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const inputs = [
    "2024-11-03T01:30:00",
    "2024-03-10T02:30:00",
    "2023-02-29T10:00:00",
  ];
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en");
  await page.getByRole("button", { name: "Search tools" }).click();
  await page.getByRole("combobox").fill("countdown");
  await page.getByRole("option", { name: /Countdown/u }).click();
  await expect(page).toHaveURL(/\/en\/tools\/countdown$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Countdown");
  await expect(page.getByText(/A day is fixed at 24 hours/u)).toBeVisible();
  await chooseTimeZone(page, "Target time zone", "UTC");

  const target = new Date(Date.now() + 3_500).toISOString().slice(0, -1);
  const targetInput = page.getByLabel("Target local date and time");
  await targetInput.fill(target);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Until target", { exact: true })).toBeVisible();
  const firstDifference = Number(
    await getFieldValue(
      page.getByRole("textbox", { name: "Signed difference milliseconds" }),
    ),
  );
  await expect
    .poll(
      async () =>
        Number(
          await getFieldValue(
            page.getByRole("textbox", {
              name: "Signed difference milliseconds",
            }),
          ),
        ),
      { timeout: 4_000 },
    )
    .toBeLessThan(firstDifference);
  await expect(page.getByText("Since target", { exact: true })).toBeVisible({
    timeout: 8_000,
  });

  const absoluteDifference = await getFieldValue(
    page.getByRole("textbox", { name: "Absolute difference milliseconds" }),
  );
  await page
    .getByRole("button", {
      name: "Copy Absolute difference milliseconds",
    })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(absoluteDifference);
  await page.getByRole("button", { name: "Copy full report" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Status: resolved");
  const reportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await reportDownload).suggestedFilename()).toBe(
    "countdown-report.txt",
  );

  await chooseTimeZone(page, "Target time zone", "America/New_York");
  await targetInput.fill(inputs[0]);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(
    page.getByText("Repeated target local time", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/2024-11-03T01:30:00.*-04:00/u)).toBeVisible();
  await expect(page.getByText(/2024-11-03T01:30:00.*-05:00/u)).toBeVisible();
  await page.getByRole("button", { name: "Use later candidate" }).click();
  await expect(
    page.getByText(
      "The repeated time was explicitly resolved to the later instant.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Target offset date-time" }),
  ).toHaveFieldValue(/^2024-11-03T01:30:00.*-05:00$/u);

  await targetInput.fill(inputs[1]);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(
    page.getByText("Target local time does not exist", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/countdown$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("倒计时");
  await page.getByLabel("目标当地日期时间").fill(inputs[2]);
  await page.getByRole("button", { name: "开始", exact: true }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "目标当地日期时间无效",
  );

  expect(
    requests.filter((request) => /^(?:POST|PUT|PATCH) /u.test(request)),
  ).toEqual([]);
  const persisted = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  for (const value of [...inputs, target]) {
    expect(`${requests.join("\n")} ${persisted}`).not.toContain(value);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("imports, verifies, and provisions local TOTP and HOTP configurations", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/otp-workbench");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "OTP Workbench",
  );

  await page.getByRole("button", { name: "Privacy & data handling" }).click();
  await expect(page.getByText("Secret", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  const totpUri =
    "otpauth://totp/Example%3Aalice%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example&algorithm=SHA1&digits=6&period=30";
  await page.getByLabel("Base32 secret or otpauth URI").fill(totpUri);
  await page.getByRole("button", { name: "Import" }).click();
  const output = page.getByLabel("Current code");
  await expect(output).toHaveText(/^\d{6}$/u);
  const code = (await output.textContent())!;
  await page.getByLabel("Code to verify").fill(code);
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByText(/Code matches/u)).toBeVisible();
  await page.getByRole("button", { name: "Show setup QR code" }).click();
  await expect(
    page.getByAltText("QR code containing the OTP setup"),
  ).toBeVisible();

  const hotpUri =
    "otpauth://hotp/Example%3Aalice?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Example&counter=0";
  await page.getByLabel("Base32 secret or otpauth URI").fill(hotpUri);
  await page.getByRole("button", { name: "Import" }).click();
  await expect(page.getByLabel("Counter")).toHaveFieldValue("0");
  await expect(output).toHaveText("755224");
  await page.getByLabel("Code to verify").fill("755224");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByText(/Matched counter: 0/u)).toBeVisible();
  await page.getByRole("button", { name: "Use next counter" }).click();
  await expect(page.getByLabel("Counter")).toHaveFieldValue("1");
  await expect(output).toHaveText("287082");

  const externalized = `${requests.join("\n")} ${await page.evaluate(() =>
    JSON.stringify({ ...window.localStorage }),
  )}`;
  expect(externalized).not.toContain("JBSWY3DPEHPK3PXP");
  expect(externalized).not.toContain("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
});

test("generates and reimports an EC key pair locally @cross-browser", async ({
  page,
}) => {
  await page.goto("/en/tools/key-pair-workbench");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Key Pair Workbench",
  );
  await page.getByRole("button", { name: "Generate key pair" }).click();
  const thumbprint = await page.getByText(/^[A-Za-z0-9_-]{43}$/u).textContent();
  const privateJwk = page.getByLabel("Private key JWK");
  await expect(privateJwk).toHaveCount(0);
  await page.getByRole("button", { name: "Reveal private key" }).click();
  const privateText = await getFieldValue(privateJwk);
  expect(privateText).toContain('"d"');

  await chooseSelectOption(
    page,
    page.getByLabel("Operation"),
    "Import and inspect",
  );
  await page.getByLabel("JWK or PEM key").fill(privateText);
  await page.getByRole("button", { name: "Import and inspect" }).click();
  await expect(page.getByText(thumbprint!, { exact: true })).toBeVisible();
});

test("signs and verifies detached ECDSA and RSA signatures locally @cross-browser", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(`${request.url()} ${request.postData() ?? ""}`),
  );
  const scenarios = [
    {
      option: "ECDSA",
      webCrypto: { name: "ECDSA", namedCurve: "P-256" },
      usages: ["sign", "verify"] as KeyUsage[],
    },
    {
      option: "RSA-PSS",
      webCrypto: {
        name: "RSA-PSS",
        hash: "SHA-256",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
      },
      usages: ["sign", "verify"] as KeyUsage[],
    },
    {
      option: "RSA PKCS#1 v1.5 (compatibility)",
      webCrypto: {
        name: "RSASSA-PKCS1-v1_5",
        hash: "SHA-256",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
      },
      usages: ["sign", "verify"] as KeyUsage[],
    },
  ] as const;

  for (const [index, scenario] of scenarios.entries()) {
    await page.goto("/en/tools/digital-signature");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Digital Signature Workbench",
    );
    const keys = await page.evaluate(
      async ({ algorithm, usages }) => {
        const pair = (await crypto.subtle.generateKey(
          algorithm,
          true,
          usages,
        )) as CryptoKeyPair;
        return {
          privateJwk: JSON.stringify(
            await crypto.subtle.exportKey("jwk", pair.privateKey),
          ),
          publicJwk: JSON.stringify(
            await crypto.subtle.exportKey("jwk", pair.publicKey),
          ),
        };
      },
      { algorithm: scenario.webCrypto, usages: scenario.usages },
    );
    if (scenario.option !== "ECDSA") {
      await chooseSelectOption(
        page,
        page.getByLabel("Signature algorithm"),
        scenario.option,
      );
    }
    const marker = `PRIVATE_SIGNATURE_MESSAGE_${index}_7e91`;
    await page.getByLabel("Message to sign").fill(marker);
    await page.getByLabel("Private JWK or PKCS#8 PEM").fill(keys.privateJwk);
    await page.getByRole("button", { name: "Generate signature" }).click();
    const output = page.getByLabel("Detached signature");
    await expect(output).toHaveFieldValue(/^[A-Za-z0-9+/]+=*$/u);
    const signature = await getFieldValue(output);

    await chooseSelectOption(page, page.getByLabel("Operation"), "Verify");
    await page.getByLabel("Public JWK or SPKI PEM").fill(keys.publicJwk);
    await expect(page.getByLabel("Detached signature")).toHaveFieldValue(
      signature,
    );
    await page.getByRole("button", { name: "Verify signature" }).click();
    await expect(page.getByText("Signature valid")).toBeVisible();

    await page.getByLabel("Message to verify").fill(`${marker}-changed`);
    await page.getByRole("button", { name: "Verify signature" }).click();
    await expect(page.getByText("Signature invalid")).toBeVisible();

    const persisted = await page.evaluate(
      () =>
        `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
    );
    expect(`${requests.join("\n")} ${persisted}`).not.toContain(marker);
    expect(`${requests.join("\n")} ${persisted}`).not.toContain(
      keys.privateJwk,
    );
  }
});

test("verifies a detached signature with an X.509 certificate locally @cross-browser", async ({
  page,
}) => {
  const marker = "CERTIFICATE_SIGNATURE_MESSAGE_91c7";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(`${request.url()} ${request.postData() ?? ""}`),
  );

  await page.goto("/en/tools/self-signed-certificate-generator");
  await page.getByLabel("Common name (CN)").fill("signature.example.test");
  await page.getByLabel("SAN value 1").fill("signature.example.test");
  await page.getByRole("button", { name: "Generate certificate" }).click();
  const certificate = await getFieldValue(page.getByLabel("Certificate PEM"));
  await page
    .getByRole("button", { name: "Reveal private-key exports" })
    .click();
  const privateKey = await getFieldValue(
    page.getByLabel("Private key PKCS#8 PEM"),
  );

  await page.goto("/en/tools/digital-signature");
  await page.getByLabel("Message to sign").fill(marker);
  await page.getByLabel("Private JWK or PKCS#8 PEM").fill(privateKey);
  await page.getByRole("button", { name: "Generate signature" }).click();
  const signature = await getFieldValue(page.getByLabel("Detached signature"));

  await chooseSelectOption(page, page.getByLabel("Operation"), "Verify");
  await chooseSelectOption(
    page,
    page.getByLabel("Verification key source"),
    "X.509 certificate",
  );
  await page
    .getByRole("textbox", { name: "X.509 certificate", exact: true })
    .fill(certificate);
  await expect(page.getByLabel("Detached signature")).toHaveFieldValue(
    signature,
  );
  await page.getByRole("button", { name: "Verify signature" }).click();
  await expect(page.getByText("Signature valid")).toBeVisible();
  await expect(page.getByText("CN=signature.example.test")).toBeVisible();
  await expect(page.getByText("TRUST_NOT_EVALUATED")).toBeVisible();

  await page.getByLabel("Message to verify").fill(`${marker}-changed`);
  await page.getByRole("button", { name: "Verify signature" }).click();
  await expect(page.getByText("Signature invalid")).toBeVisible();
  expect(requests.join("\n")).not.toContain(marker);
  expect(requests.join("\n")).not.toContain("BEGIN PRIVATE KEY");
  expect(requests.join("\n")).not.toContain("BEGIN CERTIFICATE");
});

test("inspects an X.509 certificate locally @cross-browser", async ({
  page,
}) => {
  await page.goto("/en/tools/certificate-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "X.509 Certificate Inspector",
  );
  await page
    .getByRole("textbox", { name: "X.509 certificate" })
    .fill(sampleCertificatePem);
  await page.getByRole("button", { name: "Inspect certificate" }).click();

  await expect(
    page
      .getByText("CN=example.test, O=Example, O=Second", { exact: true })
      .first(),
  ).toBeVisible();
  await expect(page.getByText(/DNS: example\.test/u)).toBeVisible();
  await expect(page.getByText(/06:c9:6a:9c:e6:b0/u)).toBeVisible();
  await expect(page.getByText("TRUST_NOT_EVALUATED")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download JSON" }),
  ).toBeEnabled();
});

test("identifies and converts a PEM certificate locally @cross-browser", async ({
  page,
}) => {
  await page.goto("/en/tools/pem-der-converter");
  const input = page.getByLabel("PEM object");
  const inspectButton = page.getByRole("button", {
    name: "Inspect and convert",
  });
  await expect(async () => {
    await input.fill(sampleCertificatePem);
    await inspectButton.click();
    await expect(
      page.getByRole("heading", { name: "Envelope summary" }),
    ).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await expect(
    page.getByText("X.509 certificate", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("CERTIFICATE", { exact: true })).toBeVisible();
  await expect(page.getByText(/1\.2\.840\.113549\.1\.1\.11/u)).toBeVisible();
  await expect(page.getByLabel("Normalized PEM")).toHaveFieldValue(
    /-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----/u,
  );
  await expect(
    page.getByRole("link", { name: "Open detailed inspector" }),
  ).toHaveAttribute("href", "/en/tools/certificate-inspector");
});

test("inspects and verifies a PKCS#10 CSR locally @cross-browser", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(`${request.url()} ${request.postData() ?? ""}`),
  );
  await page.goto("/en/tools/csr-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PKCS#10 CSR Inspector",
  );
  await page.getByRole("textbox", { name: "PKCS#10 CSR" }).fill(sampleCsrPem);
  await page.getByRole("button", { name: "Inspect CSR" }).click();

  await expect(
    page
      .getByText("CN=csr.example.test, O=Example, O=Second", { exact: true })
      .first(),
  ).toBeVisible();
  await expect(page.getByText("DNS: csr.example.test")).toBeVisible();
  await expect(page.getByText("Valid", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("CA_POLICY_NOT_EVALUATED")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download JSON" }),
  ).toBeEnabled();
  expect(requests.join("\n")).not.toContain("BEGIN CERTIFICATE REQUEST");
});

test("generates, protects, and hands off a PKCS#10 CSR locally @cross-browser", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(`${request.url()} ${request.postData() ?? ""}`),
  );
  await page.goto("/en/tools/csr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PKCS#10 CSR Generator",
  );
  await page.getByLabel("Common name (CN)").fill("generated.example.test");
  await page.getByLabel("SAN value 1").fill("generated.example.test");
  await page.getByRole("button", { name: "Generate CSR" }).click();

  const csr = page.getByLabel("CSR PEM");
  await expect(csr).toHaveFieldValue(/BEGIN CERTIFICATE REQUEST/u);
  await expect(page.getByText("ECDSA · SHA-256")).toBeVisible();
  await expect(page.getByText("DNS: generated.example.test")).toBeVisible();
  await expect(page.getByLabel("Private key PKCS#8 PEM")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Reveal private-key exports" })
    .click();
  await expect(page.getByLabel("Private key PKCS#8 PEM")).toHaveFieldValue(
    /BEGIN PRIVATE KEY/u,
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await expect(
    workspace.getByRole("button", { name: "Enable drafts" }),
  ).toBeDisabled();
  await workspace.getByRole("tab", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "PKCS#10 CSR Inspector" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/csr-inspector$/u);
  await expect(
    page.getByRole("textbox", { name: "PKCS#10 CSR", exact: true }),
  ).toHaveFieldValue(/BEGIN CERTIFICATE REQUEST/u);
  await page.getByRole("button", { name: "Inspect CSR" }).click();
  await expect(page.getByText("Valid", { exact: true }).first()).toBeVisible();
  expect(requests.join("\n")).not.toContain("BEGIN PRIVATE KEY");
});

test("generates, protects, and inspects a self-signed certificate locally @cross-browser", async ({
  page,
}) => {
  const marker = "private-self-signed-marker-7d3a";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(`${request.url()} ${request.postData() ?? ""}`),
  );
  await page.goto("/en/tools/self-signed-certificate-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Self-Signed Certificate Generator",
  );
  await page.getByLabel("Common name (CN)").fill("local.example.test");
  await page.getByLabel("Organization (O)").fill(marker);
  await page.getByLabel("SAN value 1").fill("local.example.test");
  await page.getByRole("button", { name: "Generate certificate" }).click();

  const certificate = page.getByLabel("Certificate PEM");
  await expect(certificate).toHaveFieldValue(/BEGIN CERTIFICATE/u);
  await expect(page.getByText("EC P-256").first()).toBeVisible();
  await expect(page.getByText("DNS: local.example.test")).toBeVisible();
  await expect(page.getByLabel("Private key PKCS#8 PEM")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Reveal private-key exports" })
    .click();
  await expect(page.getByLabel("Private key PKCS#8 PEM")).toHaveFieldValue(
    /BEGIN PRIVATE KEY/u,
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await expect(
    workspace.getByRole("button", { name: "Enable drafts" }),
  ).toBeDisabled();
  await workspace.getByRole("tab", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "X.509 Certificate Inspector" })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/certificate-inspector$/u);
  await expect(
    page.getByRole("textbox", { name: "X.509 certificate" }),
  ).toHaveFieldValue(/BEGIN CERTIFICATE/u);
  await page.getByRole("button", { name: "Inspect certificate" }).click();
  await expect(page.getByText("SELF_SIGNED")).toBeVisible();
  expect(requests.join("\n")).not.toContain(marker);
  expect(requests.join("\n")).not.toContain("BEGIN PRIVATE KEY");
});

test("never registers private key input as a draft, history item, or handoff", async ({
  page,
}) => {
  const marker = "PRIVATE_KEY_INPUT_81c4f0";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(`${request.url()} ${request.postData() ?? ""}`),
  );
  await page.goto("/en/tools/key-pair-workbench");
  await chooseSelectOption(
    page,
    page.getByLabel("Operation"),
    "Import and inspect",
  );
  await page.getByLabel("JWK or PEM key").fill(marker);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Draft");
  await expect(
    workspace.getByRole("button", { name: "Enable drafts" }),
  ).toBeDisabled();
  await chooseWorkspaceTab(workspace, "Presets");
  await expect(
    workspace.getByText("This tool declares no safe preset fields."),
  ).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();

  const stored = await page.evaluate(async () => {
    const values = [
      JSON.stringify({ ...localStorage }),
      JSON.stringify({ ...sessionStorage }),
    ];
    if (indexedDB.databases) {
      for (const item of await indexedDB.databases()) {
        if (!item.name) continue;
        values.push(
          await new Promise<string>((resolve) => {
            const request = indexedDB.open(item.name!);
            request.onerror = () => resolve("");
            request.onsuccess = () => {
              const database = request.result;
              const names = [...database.objectStoreNames];
              if (names.length === 0) {
                database.close();
                resolve("");
                return;
              }
              const transaction = database.transaction(names, "readonly");
              const records: unknown[] = [];
              for (const name of names) {
                const read = transaction.objectStore(name).getAll();
                read.onsuccess = () => records.push(read.result);
              }
              transaction.oncomplete = () => {
                database.close();
                resolve(JSON.stringify(records));
              };
              transaction.onerror = () => {
                database.close();
                resolve("");
              };
            };
          }),
        );
      }
    }
    return values.join("\n");
  });
  expect(`${requests.join("\n")}\n${stored}`).not.toContain(marker);
});

test("restores opted-in drafts across tabs and keeps secret drafts session-only", async ({
  page,
  context,
}) => {
  test.setTimeout(45_000);
  const marker = "WORKSPACE_DRAFT_83bd2f";
  await page.goto("/en/tools/json-formatter");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(
    page.getByRole("dialog", { name: "Continuous workspace" }),
    "Draft",
  );
  await page.getByRole("button", { name: "Enable drafts" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  const input = page.getByRole("textbox", { name: /Input/ });
  await input.fill(marker);
  await page.waitForTimeout(900);

  const other = await context.newPage();
  await other.goto("/en/tools/json-formatter");
  const otherInput = other.getByRole("textbox", { name: /Input/ });
  await expectEditorValue(otherInput, new RegExp(marker));
  await input.fill(`${marker}-updated`);
  await page.waitForTimeout(900);
  await expectEditorValue(otherInput, new RegExp(marker));
  await other.reload();
  await expectEditorValue(otherInput, new RegExp(`${marker}-updated`));
  await other
    .getByRole("button", { name: "Open continuous workspace" })
    .click();
  await chooseWorkspaceTab(
    other.getByRole("dialog", { name: "Continuous workspace" }),
    "Draft",
  );
  await other.getByRole("button", { name: "Delete draft" }).click();
  await other.close();

  await page.goto("/en/tools/jose-inspector");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(
    page.getByRole("dialog", { name: "Continuous workspace" }),
    "Draft",
  );
  await page.getByRole("button", { name: "Enable drafts" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Confirm local draft storage",
  });
  await confirmation.getByRole("button", { name: "Enable" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await page
    .getByRole("textbox", { name: "JWT / JWS / JWE", exact: true })
    .fill(`${marker}-secret`);
  await page.waitForTimeout(800);
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "JWT / JWS / JWE", exact: true }),
  ).not.toHaveFieldValue(new RegExp(marker));
  expect(
    await page.evaluate(() => JSON.stringify({ ...window.localStorage })),
  ).not.toContain(`${marker}-secret`);
});

test("converts, processes, and analyzes text locally in real time", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  await page.goto("/en/tools/text-case-converter");
  await openToolHistory(page);
  await page
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page.getByRole("button", { name: "Close" }).click();
  await page
    .getByRole("textbox", { name: "Input" })
    .fill("HTTPServer user_id 2FA");
  await page.getByRole("button", { name: "snake_case" }).click();
  const caseOutput = page.getByRole("textbox", { name: "snake_case" });
  await expect(caseOutput).toHaveFieldValue("http_server_user_id_2_fa");
  await page.getByRole("button", { name: "Copy" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("http_server_user_id_2_fa");
  const caseDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await caseDownload).suggestedFilename()).toBe("converted-text.txt");
  await openToolHistory(page);
  await expect(
    page
      .getByRole("dialog", { name: "Execution history" })
      .getByText("Convert"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("textbox", { name: "Input" }).fill("changed");
  await openToolHistory(page);
  await page
    .getByRole("dialog", { name: "Execution history" })
    .getByRole("button", { name: "Restore" })
    .click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByRole("textbox", { name: "Input" })).toHaveFieldValue(
    "HTTPServer user_id 2FA",
  );

  await page.goto("/en/tools/line-processor");
  await page
    .getByRole("textbox", { name: "Input" })
    .fill("line10\nline2\nline1\n");
  await expect(
    page.getByRole("textbox", { name: "Sort lines" }),
  ).toHaveFieldValue("line1\nline2\nline10\n");
  await chooseSelectOption(page, page.getByLabel("Operation"), "Filter lines");
  await page.getByLabel("Filter text").fill("line2");
  await expect(
    page.getByRole("textbox", { name: "Filter lines" }),
  ).toHaveFieldValue("line2\n");

  await page.goto("/en/tools/text-statistics");
  await page.getByLabel("Upload text file").setInputFiles({
    name: "sample.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("e\u0301 😀\n你好 hello"),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “Input”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(page.getByText("UTF-8 bytes").locator("..")).toContainText(
    String(Buffer.byteLength("e\u0301 😀\n你好 hello")),
  );
  await expect(
    page.getByText("Character frequency (excluding whitespace)"),
  ).toBeVisible();
});

test("runs regex, text diff, merge conflict, and code formatting workers", async ({
  page,
}) => {
  await page.goto("/en/tools/regex-tester");
  await page.getByRole("button", { name: "g", exact: true }).click();
  await page.getByRole("button", { name: "g", exact: true }).click();
  await page.getByLabel("Test text").fill("ada@example.com");
  await page.getByRole("button", { name: "Run regex" }).click();
  await expect(page.getByLabel("Replacement preview")).toHaveFieldValue(
    "ada at example.com",
  );
  await expect(page.getByText(/user="ada"/)).toBeVisible();

  await page.goto("/en/tools/text-diff");
  await chooseSelectOption(page, page.getByLabel("Granularity"), "Lines");
  await page.getByLabel("Original").fill("one\ntwo\n");
  await page.getByLabel("Changed").fill("one\nthree\n");
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByLabel("Diff result")).toContainText("three");
  await expect(page.getByRole("button", { name: "Copy patch" })).toBeEnabled();

  await page.goto("/en/tools/merge-conflict-resolver");
  await page.getByRole("button", { name: "Parse conflicts" }).click();
  await expect(page.getByText("1 conflict blocks")).toBeVisible();
  await page.getByRole("button", { name: "Incoming", exact: true }).click();
  await page.getByRole("button", { name: "Generate & validate" }).click();
  await expect(page.getByLabel("Resolved result")).toHaveFieldValue(
    /Hello, \$\{name\}!/,
  );
  await expect(page.getByText("Conflict-free")).toBeVisible();

  await page.goto("/en/tools/code-formatter");
  await chooseSelectOption(
    page,
    page.getByLabel("Language", { exact: true }),
    "JavaScript / JSX",
  );
  const formatterInput = page.getByRole("textbox", { name: /Input/ });
  await formatterInput.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText('const message="hello"');
  await page.getByRole("button", { name: "Format" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Formatted output" }),
    /const message = "hello";/,
  );
  await page.getByRole("button", { name: "Minify" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Minified output" }),
    'const message="hello"',
  );
});

test("generates text and inspects Unicode entirely in the browser", async ({
  page,
}) => {
  await page.goto("/en/tools/text-generator");
  await page.getByRole("button", { name: "Generate" }).click();
  await expect(page.getByLabel("Generated output")).toHaveFieldValue(
    "privacy-first-it-tools",
  );
  await page.getByRole("button", { name: "Editor snippet" }).click();
  await chooseSelectOption(page, page.getByLabel("Target"), "JetBrains");
  await page.getByRole("button", { name: "Generate" }).click();
  await expect(page.getByLabel("Generated output")).toHaveFieldValue(/\$P1\$/);

  await page.goto("/en/tools/unicode-inspector");
  await page.getByRole("button", { name: "Lookup", exact: true }).click();
  await expect(page.getByText(/LATIN CAPITAL LETTER A/)).toBeVisible();
  await page.getByRole("button", { name: "Invisible characters" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByLabel("Visible escaped text")).toHaveFieldValue(
    /U\+202E/,
  );
  await page.getByRole("button", { name: "Encoding detection" }).click();
  await page.getByLabel("Upload file to detect").setInputFiles({
    name: "utf8.txt",
    mimeType: "text/plain",
    buffer: Buffer.from([0xef, 0xbb, 0xbf, 0x41]),
  });
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByText(/BOM: UTF-8/)).toBeVisible();
});

test("encodes bytes, URLs, and escaped text through the shared worker", async ({
  page,
}) => {
  await page.goto("/en/tools/base-encoder");
  await page.getByRole("button", { name: "Base64", exact: true }).click();
  const baseInput = page.getByRole("textbox", { name: "Input", exact: true });
  await replaceEditorValue(page, baseInput, "Hello 世界");
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "SGVsbG8g5LiW55WM",
  );
  await chooseSelectOption(page, page.getByLabel("Operation"), "Decode");
  await replaceEditorValue(page, baseInput, "SGVsbG8g5LiW55WM");
  await page.getByRole("button", { name: "Decode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "Hello 世界",
  );
  await page.getByRole("button", { name: "Base32" }).click();
  await chooseSelectOption(page, page.getByLabel("Operation"), "Encode");
  await replaceEditorValue(page, baseInput, "foobar");
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "MZXW6YTBOI======",
  );
  await page.getByRole("button", { name: "Base58" }).click();
  await replaceEditorValue(page, baseInput, "Hello World");
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "JxF12TrwUP45BMd",
  );

  await page.goto("/en/tools/mail-encoding");
  await page
    .getByRole("button", { name: "Quoted-printable", exact: true })
    .click();
  const mailInput = page.getByRole("textbox", { name: "Input", exact: true });
  await replaceEditorValue(page, mailInput, "Hello 世界");
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "Hello =E4=B8=96=E7=95=8C",
  );
  await page.getByRole("button", { name: "MIME Header" }).click();
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "=?UTF-8?Q?Hello_=E4=B8=96=E7=95=8C?=",
  );

  await page.goto("/en/tools/url-encoder");
  await page
    .getByRole("button", { name: "URL encode/decode", exact: true })
    .click();
  await replaceEditorValue(page, page.getByLabel("Input"), "a b/你好");
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "a%20b%2F%E4%BD%A0%E5%A5%BD",
  );
  await page.getByRole("button", { name: "Query string" }).click();
  await replaceEditorValue(
    page,
    page.getByLabel("URL or query string"),
    "https://example.test/?tag=a&tag=b+two",
  );
  await page.getByRole("button", { name: "Parse" }).click();
  await expect(page.getByLabel("Value 2")).toHaveFieldValue("b two");

  await page.goto("/en/tools/text-escape");
  await page.getByRole("button", { name: "HTML Entity", exact: true }).click();
  await replaceEditorValue(page, page.getByLabel("Input"), "<Hello & 世界>");
  await page.getByRole("button", { name: "Escape", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "&lt;Hello &amp; 世界&gt;",
  );
  await page.getByRole("button", { name: "Unicode Escape" }).click();
  await replaceEditorValue(page, page.getByLabel("Input"), "😀");
  await page.getByRole("button", { name: "Escape", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "\\u{1F600}",
  );

  await page.goto("/en/tools/punycode-converter");
  await replaceEditorValue(
    page,
    page.getByLabel("Domain or label"),
    "bücher.example",
  );
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "xn--bcher-kva.example",
  );

  await page.goto("/en/tools/jose-inspector");
  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await expect(page.getByText("Structure passed")).toBeVisible();
  await expect(page.getByText("JWT Claims")).toBeVisible();
  await expect(
    page.getByText(/verification runs only with a key you explicitly provide/i),
  ).toBeVisible();
});

test("verifies a compact JWS only with an explicitly supplied local key @cross-browser", async ({
  page,
}) => {
  const token =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
  const jwk = JSON.stringify({
    kty: "oct",
    k: Buffer.from("your-256-bit-secret").toString("base64url"),
    alg: "HS256",
    use: "sig",
    key_ops: ["verify"],
  });

  await page.goto("/en/tools/jose-inspector");
  const joseInput = page.getByRole("textbox", {
    name: "JWT / JWS / JWE",
    exact: true,
  });
  await joseInput.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(token);
  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await expect(page.getByText("Structure passed")).toBeVisible();
  await expect(
    page.getByText("Cryptographic verification summary"),
  ).not.toBeVisible();
  await page
    .getByRole("textbox", { name: "Verification key", exact: true })
    .fill(jwk);
  await page.getByRole("button", { name: "Verify signatures" }).click();
  await expect(
    page.getByText(/1 valid · 0 invalid · 0 unresolved/i),
  ).toBeVisible();
  await expect(page.getByText(/^valid · oct/u)).toBeVisible();

  const tampered = token.replace("eyJzdWIiOiIx", "eyJzdWIiOiIy");
  await joseInput.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(tampered);
  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await page.getByRole("button", { name: "Verify signatures" }).click();
  await expect(
    page.getByText(/0 valid · 1 invalid · 0 unresolved/i),
  ).toBeVisible();
});

test("generates and self-verifies symmetric and asymmetric JWS values @cross-browser", async ({
  page,
}) => {
  const hmacJwk = JSON.stringify({
    kty: "oct",
    k: Buffer.alloc(32, 7).toString("base64url"),
    alg: "HS256",
    use: "sig",
    key_ops: ["sign"],
  });
  const pair = (await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const ecJwk = JSON.stringify(
    await crypto.subtle.exportKey("jwk", pair.privateKey),
  );

  await page.goto("/en/tools/jose-inspector");
  await chooseSelectOption(
    page,
    page.getByLabel("JOSE operation"),
    "Generate JWS",
  );
  await page
    .getByLabel("Signing payload text")
    .fill('{"sub":"e2e","scope":"read"}');
  await page
    .getByRole("textbox", { name: "Signing key", exact: true })
    .fill(hmacJwk);
  await page.getByRole("button", { name: "Generate and self-verify" }).click();
  await expect(
    page.getByText(/1 valid · 0 invalid · 0 unresolved/i),
  ).toBeVisible();
  const compact = await getFieldValue(
    page.getByRole("textbox", { name: "JWT / JWS / JWE", exact: true }),
  );
  expect(compact.split(".")).toHaveLength(3);
  await expect(page.getByRole("button", { name: "Copy JWS" })).toBeEnabled();

  await chooseSelectOption(
    page,
    page.getByLabel("JOSE operation"),
    "Generate JWS",
  );
  await chooseSelectOption(
    page,
    page.getByLabel("JWS signing algorithm"),
    "ES256",
  );
  await chooseSelectOption(
    page,
    page.getByLabel("JWS serialization"),
    "Flattened JSON",
  );
  await page
    .getByRole("textbox", { name: "Signing key", exact: true })
    .fill(ecJwk);
  await page.getByRole("button", { name: "Generate and self-verify" }).click();
  await expect(
    page.getByText(/1 valid · 0 invalid · 0 unresolved/i),
  ).toBeVisible();
  const flattened = JSON.parse(
    await getFieldValue(
      page.getByRole("textbox", { name: "JWT / JWS / JWE", exact: true }),
    ),
  ) as Record<string, string>;
  expect(flattened).toEqual(
    expect.objectContaining({
      protected: expect.any(String),
      payload: expect.any(String),
      signature: expect.any(String),
    }),
  );
});

test("converts Protobuf with multiple local schemas and inspects raw wire data", async ({
  page,
}) => {
  await page.goto("/en/tools/binary-serialization");
  await page.getByLabel("Choose Protobuf schema files").setInputFiles([
    {
      name: "common.proto",
      mimeType: "text/plain",
      buffer: Buffer.from(
        'syntax="proto3"; package demo; message Meta { string source = 1; }',
      ),
    },
    {
      name: "item.proto",
      mimeType: "text/plain",
      buffer: Buffer.from(
        'syntax="proto3"; package demo; import "common.proto"; message Item { int64 id = 1; Meta meta = 2; }',
      ),
    },
  ]);
  await chooseSelectOption(
    page,
    page.getByLabel("Root schema file"),
    "item.proto",
  );
  await page.getByLabel("Protobuf message type").fill("demo.Item");
  await page
    .getByLabel("Extended JSON input")
    .fill('{"id":"42","meta":{"source":"e2e"}}');
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Serialization output")).not.toHaveFieldValue(
    "",
  );

  await chooseSelectOption(page, page.getByLabel("Operation"), "Wire Inspect");
  await page.getByLabel("HEX input").fill("082a12050a03653265");
  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await expect(page.getByLabel("Serialization output")).toHaveFieldValue(
    /"fieldNumber": 1/,
  );
});

test("decodes MessagePack and CBOR locally @cross-browser", async ({
  page,
}) => {
  await page.goto("/en/tools/binary-serialization");
  await page.getByRole("button", { name: "MessagePack" }).click();
  await chooseSelectOption(page, page.getByLabel("Operation"), "Binary → JSON");
  await page.getByLabel("HEX input").fill("81a16101");
  await page.getByRole("button", { name: "Decode", exact: true }).click();
  await expect(page.getByLabel("Serialization output")).toHaveFieldValue(
    /"a": 1/,
  );

  await page.getByRole("button", { name: "CBOR" }).click();
  await page.getByLabel("HEX input").fill("a1616101");
  await page.getByRole("button", { name: "Decode", exact: true }).click();
  await expect(page.getByLabel("Serialization output")).toHaveFieldValue(
    /"a": 1/,
  );
});

test("round-trips Gzip and Brotli locally @cross-browser", async ({ page }) => {
  await page.goto("/en/tools/compression");
  const marker = "compression-cross-browser-世界";

  for (const format of ["Gzip", "Brotli"] as const) {
    await page.getByRole("button", { name: format, exact: true }).click();
    await chooseSelectOption(page, page.getByLabel("Operation"), "Compress");
    await chooseSelectOption(page, page.getByLabel("Input mode"), "Text");
    await page.getByLabel("Text to compress").fill(marker);
    await page.getByRole("button", { name: "Compress", exact: true }).click();
    await expect(page.getByLabel("Compression output")).not.toHaveFieldValue(
      "",
    );
    await page.getByRole("button", { name: "Base64" }).click();
    const compressed = await getFieldValue(
      page.getByLabel("Compression output"),
    );

    await chooseSelectOption(page, page.getByLabel("Operation"), "Decompress");
    await chooseSelectOption(page, page.getByLabel("Input mode"), "Base64");
    await page.getByLabel("BASE64 compressed input").fill(compressed);
    await page.getByRole("button", { name: "Decompress", exact: true }).click();
    await expect(page.getByLabel("Compression output")).toHaveFieldValue(
      marker,
    );
  }
});

test("keeps secret JOSE history in the current session only", async ({
  page,
}) => {
  await page.goto("/en/tools/jose-inspector");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Current session only")).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm history access" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await openToolHistory(page);
  await expect(
    page
      .getByRole("dialog", { name: "Execution history" })
      .getByText("Analyze", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.reload();
  await openToolHistory(page);
  await expect(page.getByText("No restorable executions yet.")).toBeVisible();
});

test("restores a Base encoding operation from opt-in local history", async ({
  page,
}) => {
  await page.goto("/en/tools/base-encoder");
  await openToolHistory(page);
  await page
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page.getByRole("button", { name: "Close" }).click();

  const input = page.getByRole("textbox", { name: "Input", exact: true });
  await input.fill("base-history-marker");
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).not.toHaveFieldValue(
    "",
  );

  await page.reload();
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Encode", { exact: true })).toBeVisible();
  await history.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Replace the current workspace?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(input).toHaveFieldValue("base-history-marker");
});

test("restores a binary serialization workspace from opt-in local history", async ({
  page,
}) => {
  await page.goto("/en/tools/binary-serialization");
  await openToolHistory(page);
  await page
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "MessagePack" }).click();
  const input = page.getByLabel("Extended JSON input");
  await input.fill('{"marker":"serialization-history"}');
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Serialization output")).not.toHaveFieldValue(
    "",
  );

  await page.reload();
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Encode", { exact: true })).toBeVisible();
  await history.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.getByLabel("Extended JSON input")).toHaveFieldValue(
    '{"marker":"serialization-history"}',
  );
  await expect(
    page.getByRole("button", { name: "MessagePack" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("restores a compression workspace from opt-in local history", async ({
  page,
}) => {
  await page.goto("/en/tools/compression");
  await openToolHistory(page);
  await page
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Brotli" }).click();
  await page.getByLabel("Text to compress").fill("compression-history-marker");
  await page.getByRole("button", { name: "Compress", exact: true }).click();
  await expect(page.getByLabel("Compression output")).not.toHaveFieldValue("");

  await page.reload();
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Compress", { exact: true })).toBeVisible();
  await history.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(history).not.toBeVisible();
  await expect(page.getByLabel("Text to compress")).toHaveFieldValue(
    "compression-history-marker",
  );
  await expect(page.getByRole("button", { name: "Brotli" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel("Compression output")).not.toHaveFieldValue("");
});

test("restores a mail encoding operation from opt-in local history", async ({
  page,
}) => {
  await page.goto("/en/tools/mail-encoding");
  await openToolHistory(page);
  await page
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page.getByRole("button", { name: "Close" }).click();

  const input = page.getByRole("textbox", { name: "Input", exact: true });
  await input.fill("mail-history-marker 世界");
  await page.getByRole("button", { name: "MIME Header" }).click();
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    /=\?UTF-8\?Q\?/,
  );

  await page.reload();
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Encode", { exact: true })).toBeVisible();
  await history.getByRole("button", { name: "Restore", exact: true }).click();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(input).toHaveFieldValue("mail-history-marker 世界");
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    /=\?UTF-8\?Q\?/,
  );
});

test("previews GFM and converts Markdown and HTML without fetching media", async ({
  page,
}) => {
  const mediaRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("private-preview-marker")) {
      mediaRequests.push(request.url());
    }
  });
  await page.goto("/en/tools/markdown-workbench");
  const markdown = page.getByRole("textbox", {
    name: /Markdown · example.md/,
  });
  await markdown.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(
    "# Private\n\n## Table\n\n| Name | Done |\n| --- | --- |\n| Ada | yes |\n\n- [x] local\n\n![secret](https://example.com/private-preview-marker.png)",
  );

  const preview = page.getByRole("region", { name: "Rendered" });
  await expect(preview).toContainText("Private");
  await expect(preview.getByRole("table")).toBeVisible();
  await expect(preview).toContainText("private-preview-marker.png");
  expect(mediaRequests).toEqual([]);

  await page.getByRole("tab", { name: "Outline" }).click();
  await expect(page.getByRole("button", { name: "Table" })).toBeVisible();
  await page.getByRole("tab", { name: "Convert" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /HTML · example.html/ }),
    /<table>/,
  );

  await page.getByRole("tab", { name: "HTML → Markdown" }).click();
  const html = page.getByRole("textbox", { name: /HTML · example.html/ });
  await html.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(
    "<h1>Hello</h1><p><strong>Local</strong> conversion</p>",
  );
  await page.getByRole("button", { name: "Convert to Markdown" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Markdown" }),
    "# Hello\n\n**Local** conversion\n",
  );

  await page.goto("/zh/tools/markdown-workbench");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Markdown 工作台",
  );
});

test("sorts and repairs JSON through the local worker", async ({ page }) => {
  await page.goto("/en/tools/json-formatter");

  const input = page.getByRole("textbox", { name: /Input/ });
  const output = page.getByRole("textbox", { name: /Output/ });
  await input.fill('{"z":1,"nested":{"b":2,"a":1}}');
  await page.getByRole("button", { name: "Sort keys" }).click();
  await expectEditorValue(
    output,
    '{\n  "nested": {\n    "a": 1,\n    "b": 2\n  },\n  "z": 1\n}',
  );
  await chooseEditorPanelIfVisible(page, "Input");
  await expectEditorValue(input, '{"z":1,"nested":{"b":2,"a":1}}');

  await input.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("{name:'IT Tools', active:true,}");
  await expectEditorValue(input, "{name:'IT Tools', active:true,}");
  await page.getByRole("button", { name: "Repair" }).click();
  await expectEditorValue(
    output,
    '{\n  "name": "IT Tools",\n  "active": true\n}',
  );
  await chooseEditorPanelIfVisible(page, "Input");
  await expectEditorValue(input, "{name:'IT Tools', active:true,}");

  await chooseEditorPanelIfVisible(page, "Output");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("formatted.json");
});

test("explores and queries JSON through the local worker", async ({ page }) => {
  await page.goto("/en/tools/json-formatter");

  const input = page.getByRole("textbox", { name: /Input/ });
  await input.fill(
    '{"items":[{"name":"Ada"},{"name":"Lin"}],"nested":{"enabled":true}}',
  );
  await chooseEditorPanelIfVisible(page, "Output");
  await page.getByRole("button", { name: "Tree" }).click();
  const nested = page.getByRole("button", { name: 'Expand "nested"' });
  await expect(nested).toBeVisible();
  await nested.click();
  await expect(
    page.locator('div[aria-label="Tree"]').getByText('"enabled"'),
  ).toBeVisible();
  await chooseEditorPanelIfVisible(page, "Input");
  await expectEditorValue(
    input,
    '{"items":[{"name":"Ada"},{"name":"Lin"}],"nested":{"enabled":true}}',
  );

  const query = page.getByLabel("JSONPath expression");
  await query.fill("$.items[*].name");
  await query.press("Enter");
  await page.getByRole("button", { name: "Text", exact: true }).click();
  const output = page.getByRole("textbox", { name: /Output/ });
  await expectEditorValue(output, '[\n  "Ada",\n  "Lin"\n]');
  await page.getByRole("button", { name: "Tree" }).click();
  await expect(
    page.locator('div[aria-label="Tree"]').getByText("[2 items]").first(),
  ).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("query-result.json");

  await page.getByRole("button", { name: "Text", exact: true }).click();
  await expectEditorValue(output, '[\n  "Ada",\n  "Lin"\n]');

  await query.fill("$.missing");
  await query.press("Enter");
  await expectEditorValue(output, "[]");
});

test("validates JSON Schema and generates reproducible mock data locally", async ({
  page,
}) => {
  await page.goto("/en/tools/json-schema-mock");
  await page.getByRole("button", { name: "Example" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.getByText("Data matches the schema")).toBeVisible();

  await page.getByRole("button", { name: "Generate mock" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Output" }),
    /"name"/,
  );
});

test("runs JMESPath in the expression lab", async ({ page }) => {
  await page.goto("/en/tools/query-transform-lab");
  await page.getByRole("button", { name: "JMESPATH" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Output" }),
    /\[\n  "Ada",\n  "Lin"\n\]/,
  );
});

test("generates data models in the browser worker", async ({ page }) => {
  await page.goto("/en/tools/data-structure-generator");
  await page.getByRole("button", { name: "Generate" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /Model code/ }),
    /export interface Root/,
  );
  await chooseSelectOption(page, page.getByLabel("Target language"), "Rust");
  await page.getByRole("button", { name: "Generate" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /Model code/ }),
    /pub struct Root/,
  );
});

test("uses the full table workspace for JSON to SQL conversion", async ({
  page,
}) => {
  await page.goto("/en/tools/csv-viewer");
  await page.getByRole("button", { name: "Full table workspace" }).click();
  await chooseSelectOption(page, page.getByLabel("Input format"), "JSON");
  await page.getByRole("textbox").first().fill('[{"name":"Ada","age":36}]');
  await page.getByRole("button", { name: "Parse" }).click();
  await expect(page.getByRole("cell", { name: "Ada" })).toBeVisible();
  await chooseSelectOption(page, page.getByLabel("Export"), "SQL INSERT");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.getByText(/INSERT INTO/)).toBeVisible();
});

test("@cross-browser runs jq, XSLT, and XLSX locally", async ({ page }) => {
  const inputUploads: string[] = [];
  page.on("request", (request) => {
    if (
      ["POST", "PUT", "PATCH"].includes(request.method()) &&
      request.postData()
    )
      inputUploads.push(request.url());
  });
  await page.goto("/en/tools/query-transform-lab");
  await page.getByRole("button", { name: "jq" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expectEditorValue(page.getByRole("textbox", { name: "Output" }), "6");

  await page.getByRole("button", { name: "XSLT" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Output" }),
    /<names><item>Ada<\/item><\/names>/,
  );

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("People");
  sheet.addRows([
    ["name", "active"],
    ["Ada", true],
  ]);
  const bytes = Buffer.from(await workbook.xlsx.writeBuffer());
  await page.goto("/en/tools/csv-viewer");
  await page.getByRole("button", { name: "Full table workspace" }).click();
  await chooseSelectOption(
    page,
    page.getByLabel("Input format"),
    "Excel (.xlsx)",
  );
  await page.locator('input[type="file"]').first().setInputFiles({
    name: "people.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: bytes,
  });
  await page.getByRole("button", { name: "Parse" }).click();
  await expect(page.getByRole("cell", { name: "Ada" })).toBeVisible();
  expect(inputUploads).toEqual([]);
});

test("compares cross-format data and applies JSON Patch locally", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/data-diff");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Data Diff & Patch",
  );

  await page.getByRole("button", { name: "Example" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Left input" }),
    /"enabled": false/,
  );
  await expectEditorValue(
    page.getByRole("textbox", { name: "Right input" }),
    /enabled: true/,
  );
  await page.getByRole("button", { name: "Compare data" }).click();
  await expect(page.getByText("/app/enabled")).toBeVisible();
  await expect(page.getByText("/app/features/2")).toBeVisible();

  await page.getByRole("button", { name: /JSON Patch/ }).click();
  const patchOutput = page.getByRole("textbox", { name: "JSON Patch" });
  await expectEditorValue(patchOutput, /"path": "\/app\/enabled"/);
  await page.getByRole("button", { name: "Copy" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('"path": "/app/enabled"');
  const patchDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await patchDownloadPromise).suggestedFilename()).toBe(
    "data.patch.json",
  );

  await page.getByRole("button", { name: "Apply patch mode" }).click();
  await chooseSelectOption(
    page,
    page.locator("#data-diff-base-format"),
    "YAML",
  );
  await page
    .getByRole("textbox", { name: "Base document" })
    .fill("app:\n  enabled: false\n");
  await page
    .getByRole("textbox", { name: "JSON Patch" })
    .fill('[{"op":"replace","path":"/app/enabled","value":true}]');
  await page.getByRole("button", { name: "Apply patch", exact: true }).click();
  const result = page.getByRole("textbox", { name: "Result" });
  await expectEditorValue(result, "app:\n  enabled: true\n");
  await expect(result).toHaveAttribute("data-language", "yaml");

  const resultDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await resultDownloadPromise).suggestedFilename()).toBe(
    "patched.yaml",
  );
});

test("converts YAML to JSON locally", async ({ page }) => {
  await page.goto("/en/tools/yaml-formatter");

  await page.getByLabel(/Input/).fill("name: IT Tools\nenabled: true\n");
  await page.getByRole("button", { name: "Convert JSON" }).click();

  await expectEditorValue(
    page.getByRole("textbox", { name: /Output/ }),
    '{\n  "name": "IT Tools",\n  "enabled": true\n}',
  );
});

test("converts JSON to XML using an explicit root", async ({ page }) => {
  await page.goto("/en/tools/json-formatter");

  await page.getByLabel(/Input/).fill('{"person":{"@_id":"7","name":"Ada"}}');
  await chooseSelectOption(page, page.getByLabel("Target format"), "XML");
  await page.getByRole("button", { name: "Convert XML" }).click();

  const output = page.getByRole("textbox", { name: /Output/ });
  await expectEditorValue(output, /<person id="7">/);
  await expect(output).toHaveAttribute("data-language", "xml");
  await expect(output.locator(".tok-typeName").first()).toBeVisible();
});

test("formats Properties and converts it to INI locally", async ({ page }) => {
  await page.goto("/en/tools/properties-formatter");

  const target = page.getByLabel("Target format");
  await target.click();
  await expect(page.getByRole("option")).toHaveCount(5);
  await page.keyboard.press("Escape");
  await page
    .getByLabel(/Input/)
    .fill("# keep this\napp.name: demo\napp.enabled = true\n");
  await page.getByRole("button", { name: "Format" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /Output/ }),
    "# keep this\napp.name = demo\napp.enabled = true\n",
  );

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("formatted.properties");

  await chooseSelectOption(page, target, "INI");
  await page.getByRole("button", { name: "Convert INI" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /Output/ }),
    "[app]\nname = demo\nenabled = true\n",
  );
});

test("loads an INI example and converts it to JSON", async ({ page }) => {
  await page.goto("/en/tools/ini-formatter");

  const input = page.getByLabel(/Input/);
  await input.fill("old=value");
  await page.getByRole("button", { name: "Example" }).click();
  await expectEditorValue(input, /Example application configuration/);
  await expectEditorValue(input, /\[app\]/);

  await page.getByRole("button", { name: "Convert JSON" }).click();
  const output = page.getByRole("textbox", { name: /Output/ });
  await expectEditorValue(output, /"name": "IT Tools"/);
  await expectEditorValue(output, /"port": "3000"/);
});

test("cleans CSV and exports every matching row through the worker", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/csv-viewer");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "CSV Viewer & Converter",
  );
  await page.getByRole("button", { name: "Example" }).click();
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByRole("table")).toBeVisible();

  const deduplicate = page.getByRole("checkbox", {
    name: "Remove duplicate rows",
  });
  await deduplicate.click();
  await expect(deduplicate).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("2 / 3 rows")).toBeVisible();
  await page.getByRole("textbox", { name: "Filter" }).fill("core");
  await expect(page.getByText("1 / 3 rows")).toBeVisible();

  await page.getByRole("button", { name: "Export JSON" }).click();
  const output = page.getByRole("textbox", { name: "Output" });
  await expectEditorValue(output, /"name": "Lin"/);
  await expectEditorValue(output, /"code": "002"/);

  await page.getByRole("button", { name: "Copy" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('"name": "Lin"');

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("formatted.json");
});

test("previews headerless TSV and exports Markdown", async ({ page }) => {
  await page.goto("/en/tools/tsv-viewer");

  const hasHeader = page.getByRole("checkbox", {
    name: "First row is header",
  });
  await hasHeader.click();
  await expect(hasHeader).toHaveAttribute("aria-checked", "false");
  await page
    .getByRole("textbox", { name: /Input/ })
    .fill("Ada\tTools\nLin\tCore\n");
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByRole("button", { name: "Column 1" })).toBeVisible();

  await chooseSelectOption(page, page.getByLabel("Export format"), "Markdown");
  await page.getByRole("button", { name: "Export Markdown" }).click();
  const output = page.getByRole("textbox", { name: "Output" });
  await expectEditorValue(output, /\| Column 1 \| Column 2 \|/);
  await expectEditorValue(output, /\| Ada \| Tools \|/);
});

test("converts JSON arrays to CSV through the data worker", async ({
  page,
}) => {
  await page.goto("/en/tools/json-formatter");

  await page
    .getByRole("textbox", { name: /Input/ })
    .fill('[{"name":"Ada","code":"001"},{"name":"Lin","enabled":true}]');
  await chooseSelectOption(page, page.getByLabel("Target format"), "CSV");
  await page.getByRole("button", { name: "Convert CSV" }).click();

  const output = page.getByRole("textbox", { name: /Output/ });
  await expectEditorValue(output, "name,code,enabled\nAda,001,\nLin,,true\n");
  await expect(output).toHaveAttribute("data-language", "csv");
});

test("opens navigation in the mobile layout", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile");
  await page.goto("/en");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: /Data & conversion/ }).click();

  await expect(
    page.getByRole("link", { name: "JSON Formatter" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "JSON Formatter" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/);
});

test("collapses, persists, and keyboard-navigates the desktop sidebar", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile");
  await page.goto("/en/tools/json-formatter");

  const sidebar = page.getByTestId("desktop-sidebar");
  await expect(sidebar).toHaveAttribute("data-collapsed", "false");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");
  await expect(sidebar).toHaveCSS("width", "52px");

  await page.reload();
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toBeVisible();

  const jsonLink = sidebar.getByRole("link", {
    name: "JSON Formatter",
    exact: true,
  });
  await jsonLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/);
});

test("analyzes HTTP headers and keeps secret values out of reports", async ({
  page,
}) => {
  await page.goto("/en/tools/http-header-analyzer");
  await page
    .getByLabel("HTTP field section")
    .fill(
      [
        "HTTP/1.1 200 OK",
        "Authorization: Bearer browser-secret",
        "Set-Cookie: session=browser-secret; Path=/; SameSite=None",
      ].join("\n"),
    );
  await page
    .getByLabel("Request URL (optional)")
    .fill("https://app.example.test/");
  await page.getByRole("button", { name: "Analyze" }).click();

  await expect(page.getByText("[hidden]")).toHaveCount(2);
  await expect(page.getByText("SAMESITE_NONE_WITHOUT_SECURE")).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download redacted report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("http-header-analysis.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).not.toContain(
    "browser-secret",
  );

  await page
    .getByRole("button", { name: "Reveal sensitive value" })
    .first()
    .click();
  await expect(
    page.locator("span").getByText("Bearer browser-secret", { exact: true }),
  ).toBeVisible();
});

test("inspects dotenv files locally with hidden values and redacted exports", async ({
  page,
}) => {
  await page.goto("/en/tools/env-inspector");
  await page.getByLabel("Upload .env file").setInputFiles({
    name: ".env",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "PUBLIC_NAME=browser-visible\nAPI_TOKEN=browser-secret",
      "utf8",
    ),
  });
  await expect(page.getByLabel("dotenv input")).toHaveFieldValue(
    "PUBLIC_NAME=browser-visible\nAPI_TOKEN=browser-secret",
  );
  await page.getByRole("button", { name: "Inspect" }).click();

  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Inspection results" }),
  });
  await expect(results.getByText("[hidden]")).toHaveCount(2);
  await expect(results.getByText("DOTENV_SENSITIVE_VALUE")).toBeVisible();
  await expect(results.getByText("possibly sensitive")).toBeVisible();
  await expect(results.getByText("browser-visible")).toHaveCount(0);
  await expect(results.getByText("browser-secret")).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download redacted report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("env-inspection.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  expect(report).toContain("PUBLIC_NAME=[REDACTED]");
  expect(report).toContain("API_TOKEN=[REDACTED]");
  expect(report).not.toContain("browser-visible");
  expect(report).not.toContain("browser-secret");

  await page
    .getByRole("button", { name: "Reveal variable value" })
    .first()
    .click();
  await expect(results.getByText("browser-visible")).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/env-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    ".env 检查器",
  );
});

test("inspects database connection strings locally with redacted exports and zero persistence", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const sentinels = [
    "BROWSER_DB_USER_7e91",
    "BROWSER_DB_PASSWORD_7e91",
    "browser-db-host-7e91.example",
    "BROWSER_DB_NAME_7e91",
  ];
  const source = `postgresql://${sentinels[0]}:${sentinels[1]}@${sentinels[2]}:5432/${sentinels[3]}?sslmode=disable`;
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en");
  await page.getByRole("button", { name: "Search tools" }).click();
  await page.getByRole("combobox").fill("database connection string");
  await page
    .getByRole("option", { name: /Database Connection Inspector/u })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/database-connection-inspector$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Database Connection Inspector",
  );

  await page.getByLabel("Database connection string").fill(source);
  await page.getByRole("button", { name: "Inspect" }).click();
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Inspection results" }),
  });
  await expect(results.getByText("[hidden]")).toHaveCount(7);
  await expect(results.getByText("CONNECTION_EMBEDDED_PASSWORD")).toBeVisible();
  await expect(results.getByText("CONNECTION_TLS_DISABLED")).toBeVisible();
  for (const sentinel of sentinels) {
    await expect(results.getByText(sentinel, { exact: true })).toHaveCount(0);
  }

  await page
    .getByRole("button", { name: "Reveal component value" })
    .nth(3)
    .click();
  await expect(results.getByText(sentinels[2], { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Copy redacted report" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("password=[REDACTED]");
  for (const sentinel of sentinels) expect(copied).not.toContain(sentinel);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download redacted report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe(
    "database-connection-inspection.txt",
  );
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  for (const sentinel of sentinels) expect(report).not.toContain(sentinel);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/database-connection-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "数据库连接串检查器",
  );

  const stored = await page.evaluate(async () => {
    const values = [
      JSON.stringify({ ...localStorage }),
      JSON.stringify({ ...sessionStorage }),
    ];
    if (indexedDB.databases) {
      for (const item of await indexedDB.databases()) {
        if (!item.name) continue;
        values.push(
          await new Promise<string>((resolve) => {
            const request = indexedDB.open(item.name!);
            request.onerror = () => resolve("");
            request.onsuccess = () => {
              const database = request.result;
              const names = [...database.objectStoreNames];
              if (names.length === 0) {
                database.close();
                resolve("");
                return;
              }
              const transaction = database.transaction(names, "readonly");
              const records: unknown[] = [];
              for (const name of names) {
                const read = transaction.objectStore(name).getAll();
                read.onsuccess = () => records.push(read.result);
              }
              transaction.oncomplete = () => {
                database.close();
                resolve(JSON.stringify(records));
              };
              transaction.onerror = () => {
                database.close();
                resolve("");
              };
            };
          }),
        );
      }
    }
    return values.join("\n");
  });
  const externalized = `${requests.join("\n")}\n${stored}`;
  for (const sentinel of sentinels) {
    expect(externalized).not.toContain(sentinel);
  }
});

test("generates dialect SQL DDL locally with copy, download, and zero persistence", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const sentinels = ["BROWSER_DDL_TABLE_7e91", "BROWSER_DDL_COLUMN_7e91"];
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en");
  await page.getByRole("button", { name: "Search tools" }).click();
  await page.getByRole("combobox").fill("SQL DDL");
  await page.getByRole("option", { name: /SQL DDL Generator/u }).click();
  await expect(page).toHaveURL(/\/en\/tools\/sql-ddl-generator$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SQL DDL Generator",
  );

  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByLabel("Table name").fill(sentinels[0]);
  await page.getByLabel("Column name 1").fill(sentinels[1]);
  await page.getByRole("button", { name: "Generate DDL" }).click();
  const output = page.getByRole("textbox", { name: "Generated SQL DDL" });
  await expect(output).toContainText(`CREATE TABLE "${sentinels[0]}"`);
  await expect(output).toContainText(
    `PRIMARY KEY ("${sentinels[1]}", "order_id")`,
  );

  await page.getByRole("button", { name: "Copy SQL" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`CREATE TABLE "${sentinels[0]}"`);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SQL" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("database-table-ddl.sql");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toBe(copied);

  await page.getByLabel("Database dialect").click();
  await page.getByRole("option", { name: "SQL Server" }).click();
  await page.getByRole("button", { name: "Generate DDL" }).click();
  await expect(output).toContainText(`CREATE TABLE [${sentinels[0]}]`);
  await expect(output).toContainText("[total] DECIMAL(18, 2) NOT NULL");

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/sql-ddl-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SQL DDL 生成器",
  );

  const stored = await page.evaluate(async () => {
    const values = [
      JSON.stringify({ ...localStorage }),
      JSON.stringify({ ...sessionStorage }),
    ];
    if (indexedDB.databases) {
      for (const item of await indexedDB.databases()) {
        if (!item.name) continue;
        values.push(
          await new Promise<string>((resolve) => {
            const request = indexedDB.open(item.name!);
            request.onerror = () => resolve("");
            request.onsuccess = () => {
              const database = request.result;
              const names = [...database.objectStoreNames];
              if (names.length === 0) {
                database.close();
                resolve("");
                return;
              }
              const transaction = database.transaction(names, "readonly");
              const records: unknown[] = [];
              for (const name of names) {
                const read = transaction.objectStore(name).getAll();
                read.onsuccess = () => records.push(read.result);
              }
              transaction.oncomplete = () => {
                database.close();
                resolve(JSON.stringify(records));
              };
              transaction.onerror = () => {
                database.close();
                resolve("");
              };
            };
          }),
        );
      }
    }
    return values.join("\n");
  });
  const externalized = `${requests.join("\n")}\n${stored}`;
  for (const sentinel of sentinels) {
    expect(externalized).not.toContain(sentinel);
  }
});

test("generates dialect-aware SQL INSERT locally with copy, download, and zero persistence", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "BROWSER_DATA_TO_SQL_PRIVATE_7e91";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/data-to-sql");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Data to SQL Generator",
  );
  await page.getByLabel("Table name").fill("events");
  await page
    .getByRole("textbox", { name: "CSV, TSV, or JSON data" })
    .fill(`name,active,score\n${marker},true,98.5\nLin,false,91\n`);
  await page.getByLabel("Text value mode").click();
  await page
    .getByRole("option", {
      name: "Strict null, boolean, and number recognition",
    })
    .click();
  await page.getByLabel("Rows per INSERT").fill("1");
  await page.getByRole("button", { name: "Generate SQL" }).click();

  const output = page.getByRole("textbox", { name: "Generated SQL INSERT" });
  await expect(output).toContainText(`('${marker}', TRUE, 98.5)`);
  await expect(page.getByText("2 INSERT", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Copy SQL" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`('${marker}', TRUE, 98.5)`);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SQL" }).click();
  expect((await downloadEvent).suggestedFilename()).toBe("data-inserts.sql");

  await page.getByLabel("Database dialect").click();
  await page.getByRole("option", { name: "SQL Server" }).click();
  await page.getByRole("button", { name: "Generate SQL" }).click();
  await expect(output).toContainText("INSERT INTO [events]");
  await expect(output).toContainText(`(N'${marker}', 1, 98.5)`);

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByPlaceholder("Preset name").fill("sql server batches");
  await workspace
    .getByRole("button", { name: "Save or update current settings" })
    .click();
  await expect(workspace.getByText("sql server batches")).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Rows per INSERT").fill("100");
  await page.getByLabel("Database dialect").click();
  await page.getByRole("option", { name: "PostgreSQL" }).click();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await chooseWorkspaceTab(workspace, "Presets");
  await workspace.getByRole("button", { name: "Apply preset" }).click();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect(page.getByLabel("Rows per INSERT")).toHaveFieldValue("1");
  await expect(page.getByLabel("Database dialect")).toContainText("SQL Server");
  await expect(page.getByLabel("Table name")).toHaveFieldValue("events");
  await expect(
    page.getByRole("textbox", { name: "CSV, TSV, or JSON data" }),
  ).toContainText(marker);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/data-to-sql");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Data→SQL 生成器",
  );

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("resizes private images locally with fixed-name JPEG export and zero persistence", async ({
  page,
}, testInfo) => {
  const marker = "BROWSER_PRIVATE_IMAGE_NAME_7e91";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/image-resizer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Image Resizer",
  );
  await page.getByLabel("Choose image").setInputFiles({
    name: `${marker}.png`,
    mimeType: "image/png",
    buffer: await createTransparentPng(page),
  });
  await page.getByLabel("Target width").fill("4");
  await page.getByLabel("Target height").fill("2");
  await page.getByLabel("Resize mode").click();
  await page.getByRole("option", { name: "Stretch to exact size" }).click();
  await page.getByLabel("Output format").click();
  await page.getByRole("option", { name: "JPEG" }).click();
  await page.getByLabel("Lossy quality").fill("90");
  await page.getByRole("button", { name: "Resize image" }).click();

  await expect(page.getByText("4 × 2", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Resized result" })).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download resized image" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("resized-image.jpg");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect([...output.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  if (testInfo.project.name === "chromium") {
    const decoded = await page.evaluate(
      async (bytes) => {
        const blob = new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        const pixel = [...context.getImageData(0, 0, 1, 1).data];
        bitmap.close();
        return { width: canvas.width, height: canvas.height, pixel };
      },
      [...output],
    );
    expect(decoded).toMatchObject({ width: 4, height: 2 });
    expect(decoded.pixel.slice(0, 3).every((value) => value >= 245)).toBe(true);
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("resized-image.jpg", { exact: true }),
  ).toBeVisible();
  await expect(workspace.getByText(/Current app memory only/)).toBeVisible();
  await expect(
    workspace.getByRole("button", { name: "Image Compressor" }),
  ).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/image-resizer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "图片缩放器",
  );

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("compresses private images locally while preserving dimensions, format, and zero persistence", async ({
  page,
}, testInfo) => {
  const marker = "BROWSER_PRIVATE_COMPRESS_NAME_4a2d";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/image-compressor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Image Compressor",
  );
  await page.getByLabel("Choose image").setInputFiles({
    name: `${marker}.jpg`,
    mimeType: "image/jpeg",
    buffer: await createJpeg(page),
  });
  await page.getByLabel("JPEG / WebP quality").fill("35");
  await page.getByRole("button", { name: "Compress image" }).click();

  await expect(page.getByText("8 × 6", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Input: .* bytes$/)).toBeVisible();
  await expect(page.getByText(/^Output: .* bytes$/)).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Compressed result" }),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download compressed image" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("compressed-image.jpg");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect([...output.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  if (testInfo.project.name === "chromium") {
    const decoded = await page.evaluate(
      async (bytes) => {
        const bitmap = await createImageBitmap(
          new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }),
        );
        const dimensions = { width: bitmap.width, height: bitmap.height };
        bitmap.close();
        return dimensions;
      },
      [...output],
    );
    expect(decoded).toEqual({ width: 8, height: 6 });
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/image-compressor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "图片压缩器",
  );

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("converts private image formats locally with fixed dimensions, white JPEG compositing, and zero persistence", async ({
  page,
}) => {
  const marker = "BROWSER_PRIVATE_CONVERT_NAME_82cf";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/image-format-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Image Format Converter",
  );
  await page.getByLabel("Choose image").setInputFiles({
    name: `${marker}.png`,
    mimeType: "image/png",
    buffer: await createTransparentPng(page),
  });
  await page.getByLabel("Output format").click();
  await page.getByRole("option", { name: "JPEG" }).click();
  await page.getByLabel("JPEG / WebP quality").fill("90");
  await page.getByRole("button", { name: "Convert image" }).click();

  await expect(page.getByText("1 × 1", { exact: true })).toBeVisible();
  await expect(page.getByText("image/png → image/jpeg")).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download converted image" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("converted-image.jpg");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect([...output.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  const decoded = await page.evaluate(
    async (bytes) => {
      const bitmap = await createImageBitmap(
        new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }),
      );
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      const pixel = [...context.getImageData(0, 0, 1, 1).data];
      bitmap.close();
      return { width: canvas.width, height: canvas.height, pixel };
    },
    [...output],
  );
  expect(decoded).toMatchObject({ width: 1, height: 1 });
  expect(decoded.pixel.slice(0, 3).every((value) => value >= 245)).toBe(true);

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/image-format-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "图片格式转换器",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("crops and rotates private images locally with fixed output and zero persistence", async ({
  page,
}) => {
  const marker = "BROWSER_PRIVATE_CROP_NAME_b142";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/image-crop-rotate");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Image Crop & Rotate",
  );
  await page.getByLabel("Choose image").setInputFiles({
    name: `${marker}.jpg`,
    mimeType: "image/jpeg",
    buffer: await createJpeg(page),
  });
  await page.getByLabel("Crop X").fill("1");
  await page.getByLabel("Crop Y").fill("1");
  await page.getByLabel("Crop width").fill("4");
  await page.getByLabel("Crop height").fill("3");
  await page.getByLabel("Clockwise rotation").click();
  await page.getByRole("option", { name: "90°" }).click();
  await page.getByLabel("Output format").click();
  await page.getByRole("option", { name: "PNG" }).click();
  await page.getByRole("button", { name: "Crop and rotate" }).click();

  await expect(page.getByText("3 × 4", { exact: true })).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download cropped image" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("cropped-image.png");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect([...output.subarray(0, 8)]).toEqual([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const dimensions = await page.evaluate(
    async (bytes) => {
      const bitmap = await createImageBitmap(
        new Blob([new Uint8Array(bytes)], { type: "image/png" }),
      );
      const value = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return value;
    },
    [...output],
  );
  expect(dimensions).toEqual({ width: 3, height: 4 });

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/image-crop-rotate");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "图片裁剪与旋转",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("merges private PDFs locally in user order with fixed output and zero persistence", async ({
  page,
}) => {
  const marker = "BROWSER_PRIVATE_PDF_NAME_4c91";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  async function createPdf(pageSizes: Array<[number, number]>) {
    const document = await PDFDocument.create();
    for (const size of pageSizes) document.addPage(size);
    return Buffer.from(await document.save());
  }

  await page.goto("/en/tools/pdf-merger");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF Merger",
  );
  await page.getByLabel("Add PDFs").setInputFiles([
    {
      name: `${marker}-first.pdf`,
      mimeType: "application/pdf",
      buffer: await createPdf([
        [200, 300],
        [201, 301],
      ]),
    },
    {
      name: `${marker}-second.pdf`,
      mimeType: "application/pdf",
      buffer: await createPdf([[400, 500]]),
    },
  ]);
  await page
    .getByRole("button", { name: `Move up: ${marker}-second.pdf` })
    .click();
  await page.getByRole("button", { name: "Merge PDFs" }).click();

  await expect(page.getByText("3 pages")).toBeVisible();
  await expect(page.getByText("merged.pdf", { exact: true })).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download merged PDF" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("merged.pdf");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((pdfPage) => pdfPage.getSize())).toEqual([
    { width: 400, height: 500 },
    { width: 200, height: 300 },
    { width: 201, height: 301 },
  ]);

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/pdf-merger");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF 合并器",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("extracts private PDF ranges locally in declared order with zero persistence", async ({
  page,
}) => {
  const marker = "BROWSER_PRIVATE_PDF_EXTRACT_8e23";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  const source = await PDFDocument.create();
  for (let index = 1; index <= 5; index += 1)
    source.addPage([100 + index, 200 + index]);

  await page.goto("/en/tools/pdf-page-extractor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF Page Extractor",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: `${marker}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByLabel("Pages and ranges").fill("5-3,1,1");
  await page.getByRole("button", { name: "Extract pages" }).click();

  await expect(page.getByText("5, 4, 3, 1, 1")).toBeVisible();
  await expect(
    page.getByText("extracted-pages.pdf", { exact: true }),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download extracted PDF" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("extracted-pages.pdf");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((pdfPage) => pdfPage.getSize())).toEqual([
    { width: 105, height: 205 },
    { width: 104, height: 204 },
    { width: 103, height: 203 },
    { width: 101, height: 201 },
    { width: 101, height: 201 },
  ]);

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/pdf-page-extractor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF 页面提取器",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("organizes private PDF pages locally with rotation and zero persistence", async ({
  page,
}) => {
  const marker = "BROWSER_PRIVATE_PDF_ORGANIZE_5a17";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  const source = await PDFDocument.create();
  source.addPage([101, 201]);
  source.addPage([102, 202]).setRotation(degrees(90));
  source.addPage([103, 203]);

  await page.goto("/en/tools/pdf-page-organizer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF Page Organizer",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: `${marker}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByLabel("Page instructions").fill("3@90,1-2@180,1");
  await page.getByRole("button", { name: "Organize pages" }).click();

  await expect(page.getByText(/Output 3.*source 2.*final 270/)).toBeVisible();
  await expect(
    page.getByText("organized-pages.pdf", { exact: true }),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download organized PDF" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("organized-pages.pdf");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks));
  expect(output.getPages().map((pdfPage) => pdfPage.getSize())).toEqual([
    { width: 103, height: 203 },
    { width: 101, height: 201 },
    { width: 102, height: 202 },
    { width: 101, height: 201 },
  ]);
  expect(
    output.getPages().map((pdfPage) => pdfPage.getRotation().angle),
  ).toEqual([90, 180, 270, 0]);

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/pdf-page-organizer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF 页面整理器",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("generates a deterministic Gitignore locally with opt-in persistence", async ({
  page,
}) => {
  const marker = "BROWSER_PRIVATE_GITIGNORE_6b42";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await page.goto("/en/tools/gitignore-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Gitignore Generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByLabel("Custom patterns").fill(`.env\n${marker}/\ndist/`);
  await page.getByRole("button", { name: "Generate .gitignore" }).click();
  const output = page.getByTestId("gitignore-output");
  await expect(output).toContainText("# node");
  await expect(output).toContainText(`${marker}/`);
  await expect(output).toContainText("!.vscode/settings.json");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .gitignore" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("gitignore");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toContain(`${marker}/\n`);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/gitignore-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Gitignore 生成器",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(() => `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`)}`;
  expect(externalized).not.toContain(marker);
});

test("validates Conventional Commits locally with opt-in persistence", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_COMMIT_4f82";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/conventional-commit-validator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Conventional Commit Validator",
  );
  await page
    .getByLabel("Conventional Commit message")
    .fill(
      `feat(parser)!: add ${marker}\n\nBREAKING CHANGE: parser contract changed`,
    );
  await page.getByRole("button", { name: "Validate commit message" }).click();
  const result = page.getByTestId("conventional-commit-result");
  await expect(result).toContainText("Valid");
  await expect(result).toContainText("feat");
  await expect(result).toContainText("parser");
  await page.getByRole("button", { name: "Copy JSON" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied)).toMatchObject({
    schemaVersion: 1,
    valid: true,
    parsed: { type: "feat", scope: "parser", breaking: true },
  });
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("conventional-commit-report.json");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toBe(copied);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/conventional-commit-validator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Conventional Commit 校验器",
  );
});

test("builds self-validated commit messages locally with safe presets", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_COMMIT_BUILDER_7c31";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/commit-message-builder");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Commit Message Builder",
  );
  await page.getByLabel("Scope (optional)").fill("parser");
  await page.getByLabel("Short description").fill(`add ${marker}`);
  await page.getByLabel("Body (optional)").fill("Keep generation local.");
  await page.getByRole("checkbox", { name: "Breaking change" }).click();
  await page
    .getByLabel("Breaking change description")
    .fill("remove the legacy format");
  await page.getByRole("button", { name: "Add footer" }).click();
  await page.getByLabel("Token 1").fill("Refs");
  await page.getByLabel("Value 1").fill("#42");
  await page.getByRole("button", { name: "Build commit message" }).click();
  const result = page.getByTestId("commit-message-result");
  await expect(result).toContainText(`feat(parser)!: add ${marker}`);
  await expect(result).toContainText(
    "BREAKING CHANGE: remove the legacy format",
  );
  await expect(result).toContainText("Refs: #42");
  await page.getByRole("button", { name: "Copy message" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(marker);
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download message" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("commit-message.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toBe(copied);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/commit-message-builder");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Commit Message 生成器",
  );
});

test("builds review-only Git commands without repository access", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_GIT_COMMAND_8d20";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/git-command-builder");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Git Command Builder",
  );
  await page.getByRole("combobox", { name: "Workflow" }).click();
  await page.getByRole("option", { name: "Stage and commit" }).click();
  await page
    .getByLabel("Conventional Commit message")
    .fill(`feat(git): add ${marker}`);
  await page
    .getByLabel("Pathspecs (one per line)")
    .fill(`src/${marker}'s file.ts\ndocs/local guide.md`);
  await page.getByRole("button", { name: "Build Git commands" }).click();
  const result = page.getByTestId("git-command-result");
  await expect(result).toContainText("git add --");
  await expect(result).toContainText(":(literal)");
  await expect(result).toContainText("git commit --message");
  const script = await result.locator("pre").innerText();
  expect(script).toContain(marker);
  expect(script).not.toMatch(/git reset|git clean|--force|https?:\/\//u);
  await page.getByRole("button", { name: "Copy commands" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(marker);
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download script" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("git-commands.sh");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toBe(copied);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/git-command-builder");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Git 命令生成器",
  );
});

test("generates deterministic EditorConfig locally with safe presets", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await page.goto("/en/tools/editorconfig-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "EditorConfig Generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate .editorconfig" }).click();
  const output = page.getByTestId("editorconfig-output");
  await expect(output).toContainText("root = true");
  await expect(output).toContainText("[*.go]");
  await expect(output).toContainText("indent_size = 4");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .editorconfig" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("editorconfig");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toContain("[*.{yml,yaml}]");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Presets");
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toBeVisible();
  await workspace.getByRole("tab", { name: "Continue", exact: true }).click();
  await expect(
    workspace.getByText("Send text result", { exact: true }),
  ).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/editorconfig-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "EditorConfig 生成器",
  );
  expect(requests.every((request) => !request.startsWith("POST "))).toBe(true);
});

test("generates deterministic Prettier JSON and ESM locally", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await page.goto("/en/tools/prettier-config-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Prettier Config Generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate Prettier config" }).click();
  const output = page.getByTestId("prettier-config-output");
  await expect(output).toContainText("export default config");
  await expect(output).toContainText("*.jsonc");
  await expect(
    page.getByText("prettier.config.mjs", { exact: true }),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await downloadEvent).suggestedFilename()).toBe("prettier.config.mjs");
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/prettier-config-generator");
  expect(requests.every((request) => !request.startsWith("POST "))).toBe(true);
});

test("generates a deterministic ESLint Flat Config locally", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await page.goto("/en/tools/eslint-config-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "ESLint Config Generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate ESLint config" }).click();
  const output = page.getByTestId("eslint-config-output");
  await expect(output).toContainText("tseslint.configs.strict");
  await expect(output).toContainText('react.configs.flat["jsx-runtime"]');
  await expect(output).toContainText("coverage/**");
  await expect(
    page.getByText("Required development packages").locator(".."),
  ).toContainText("typescript-eslint");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await downloadEvent).suggestedFilename()).toBe("eslint.config.mjs");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await chooseWorkspaceTab(workspace, "Presets");
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toBeVisible();
  await workspace.getByRole("tab", { name: "Continue", exact: true }).click();
  await expect(
    workspace.getByText("Send text result", { exact: true }),
  ).toBeVisible();
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/eslint-config-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "ESLint 配置生成器",
  );
  expect(requests.every((request) => !request.startsWith("POST "))).toBe(true);
});

test("inspects private PDF metadata locally without persistence", async ({
  page,
}) => {
  const marker = "BROWSER_PRIVATE_PDF_METADATA_7d21";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([200, 300]);
  source.setTitle(marker);
  source.setAuthor("Local Author");
  source.setCreationDate(new Date("2024-01-02T03:04:05.000Z"));
  await page.goto("/en/tools/pdf-metadata-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF Metadata Inspector",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: `${marker}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByRole("button", { name: "Inspect metadata" }).click();
  const report = page.getByTestId("pdf-metadata-report");
  await expect(report).toContainText(marker);
  await expect(report).toContainText("Local Author");
  await expect(report).toContainText("Catalog XMP: not found");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("pdf-metadata-report.json");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(JSON.parse(Buffer.concat(chunks).toString("utf8"))).toMatchObject({
    title: marker,
    author: "Local Author",
    creationDate: "2024-01-02T03:04:05.000Z",
    hasXmpMetadata: false,
  });
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/pdf-metadata-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF 元数据检查器",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("removes private PDF metadata locally without persistence", async ({
  page,
}) => {
  const marker = "BROWSER_PRIVATE_PDF_REMOVE_54b7";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([200, 300]);
  source.setTitle(marker);
  source.setAuthor("Private Local Author");
  const xmp = source.context.stream(
    new TextEncoder().encode(`<x:xmpmeta>${marker}</x:xmpmeta>`),
    { Type: "Metadata", Subtype: "XML" },
  );
  source.catalog.set(PDFName.of("Metadata"), source.context.register(xmp));
  await page.goto("/en/tools/pdf-metadata-remover");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF Metadata Remover",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: `${marker}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByRole("button", { name: "Remove metadata" }).click();
  const result = page.getByTestId("pdf-metadata-remove-result");
  await expect(result).toContainText("Info removed");
  await expect(result).toContainText("XMP removed");
  await expect(result).toContainText("metadata-cleared.pdf");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download cleared PDF" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("metadata-cleared.pdf");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  const cleared = await PDFDocument.load(output, { updateMetadata: false });
  expect(cleared.getTitle()).toBeUndefined();
  expect(cleared.getAuthor()).toBeUndefined();
  expect(cleared.catalog.has(PDFName.of("Metadata"))).toBe(false);
  expect(output.toString("latin1")).not.toContain(marker);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/pdf-metadata-remover");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF 元数据清除器",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("adds a private text watermark to every PDF page locally", async ({
  page,
}) => {
  const marker = "PRIVATE WATERMARK 6A91";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([300, 400]);
  source.addPage([600, 300]);
  await page.goto("/en/tools/pdf-text-watermark");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF Text Watermark",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "private-source.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByLabel("Watermark text").fill(marker);
  await chooseSelectOption(page, page.getByLabel("Font size"), "72 pt");
  await chooseSelectOption(page, page.getByLabel("Opacity"), "30%");
  await page.getByLabel("Color (six-digit HEX)").fill("#112233");
  await chooseSelectOption(page, page.getByLabel("Rotation"), "45°");
  await page.getByRole("button", { name: "Add text watermark" }).click();
  const result = page.getByTestId("pdf-text-watermark-result");
  await expect(result).toContainText("2 pages");
  await expect(result).toContainText("watermarked.pdf");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download watermarked PDF" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("watermarked.pdf");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = await PDFDocument.load(Buffer.concat(chunks), {
    updateMetadata: false,
  });
  expect(output.getPageCount()).toBe(2);
  const encodedMarker = Buffer.from(marker, "ascii")
    .toString("hex")
    .toUpperCase();
  for (let index = 0; index < output.getPageCount(); index += 1) {
    const outputPage = output.getPage(index);
    const content = decodedPdfPageContents(output, index);
    expect(content).toContain(encodedMarker);
    expect(content).toContain("0.06666666666666667 0.13333333333333333 0.2 rg");
    expect(content).toContain("0.7071067811865476 0.7071067811865475");
    const states = outputPage.node
      .Resources()
      ?.lookup(PDFName.of("ExtGState"), PDFDict);
    const stateName = states?.keys()[0];
    const state =
      stateName && states ? states.lookup(stateName, PDFDict) : null;
    expect(state?.lookup(PDFName.of("ca"), PDFNumber).asNumber()).toBeCloseTo(
      0.3,
    );
  }
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/pdf-text-watermark");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PDF 文字水印",
  );
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("scans secrets locally without exposing matched values", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_SECRET_72e9";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/secret-scanner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Secret Scanner",
  );
  await page
    .getByLabel("Text to scan")
    .fill(
      `Authorization: Bearer ${marker}\nCLIENT_SECRET=another-private-value`,
    );
  await page.getByRole("button", { name: "Scan for secrets" }).click();
  const result = page.getByTestId("secret-scan-result");
  await expect(result).toContainText("2");
  await expect(result).toContainText("Bearer token");
  await expect(result).toContainText("Sensitive assignment");
  await expect(result).not.toContainText(marker);
  await page.getByRole("button", { name: "Copy JSON report" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).not.toContain(marker);
  expect(JSON.parse(copied)).toMatchObject({
    schemaVersion: 1,
    scanKind: "secret",
    findingCount: 2,
  });
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("secret-scan-report.json");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const downloaded = Buffer.concat(chunks).toString("utf8");
  expect(downloaded).not.toContain(marker);
  expect(JSON.parse(downloaded).findings).toHaveLength(2);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/secret-scanner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Secret 扫描器",
  );
});

test("scans personal data candidates locally without exposing matched values", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_PERSON_63d2";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/personal-data-scanner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Personal Data Scanner",
  );
  await page
    .getByLabel("Text to scan")
    .fill(
      `${marker}@example.com\n4111 1111 1111 1111\n+44 (20) 7946 0958\n192.0.2.42`,
    );
  await page
    .getByRole("button", { name: "Scan personal data candidates" })
    .click();
  const result = page.getByTestId("personal-data-scan-result");
  await expect(result).toContainText("Email candidate");
  await expect(result).toContainText("Payment card candidate");
  await expect(result).toContainText("International phone candidate");
  await expect(result).toContainText("IPv4 candidate");
  await expect(result).not.toContainText(marker);
  await page.getByRole("button", { name: "Copy JSON report" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).not.toContain(marker);
  expect(JSON.parse(copied)).toMatchObject({
    schemaVersion: 1,
    scanKind: "personal-data",
    findingCount: 4,
  });
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("personal-data-scan-report.json");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const downloaded = Buffer.concat(chunks).toString("utf8");
  expect(downloaded).not.toContain(marker);
  expect(JSON.parse(downloaded).findings).toHaveLength(4);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/personal-data-scanner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "个人数据扫描器",
  );
});

test("redacts sensitive text locally without persistence or a reversible map", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_REDACT_49f3";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/text-redactor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Text Redactor",
  );
  await page
    .getByLabel("Source text")
    .fill(
      `prefix\nAuthorization: Bearer ${marker}\nowner@example.com\n192.0.2.42\nsuffix`,
    );
  await page.getByRole("button", { name: "Redact text" }).click();
  const result = page.getByTestId("text-redactor-result");
  const output = result.getByLabel("Redacted text");
  await expect(output).toHaveFieldValue(
    "prefix\nAuthorization: Bearer [REDACTED_BEARER_TOKEN]\n[REDACTED_EMAIL]\n[REDACTED_IPV4]\nsuffix",
  );
  await expect(result).not.toContainText(marker);
  await page.getByRole("button", { name: "Copy redacted text" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("[REDACTED_BEARER_TOKEN]");
  expect(copied).not.toContain(marker);
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download redacted text" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("redacted.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const downloaded = Buffer.concat(chunks).toString("utf8");
  expect(downloaded).toBe(copied);
  expect(downloaded).not.toContain(marker);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/text-redactor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "文本脱敏器",
  );
});

test("sanitizes and previews SVG locally without persistence", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_SVG_8d31";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/svg-sanitizer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SVG Sanitizer & Viewer",
  );
  await page.getByLabel("SVG source")
    .fill(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <script>${marker}</script>
  <!-- ${marker} -->
  <rect width="32" height="32" onload="${marker}" fill="url(https://example.test/${marker})" />
  <text x="4" y="18">Safe label</text>
</svg>`);
  await page.getByRole("button", { name: "Sanitize SVG" }).click();

  const result = page.getByTestId("svg-sanitizer-result");
  await expect(result).toContainText("Disallowed content was removed");
  await expect(result.getByLabel("Sanitized SVG")).toContainText("Safe label");
  await expect(result).not.toContainText(marker);
  await expect(result.getByRole("img", { name: "Safe preview" })).toBeVisible();

  await page.getByRole("button", { name: "Copy SVG" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Safe label");
  expect(copied).not.toContain(marker);
  expect(copied).not.toContain("script");
  expect(copied).not.toContain("example.test");

  const svgDownloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SVG" }).click();
  const svgDownload = await svgDownloadEvent;
  expect(svgDownload.suggestedFilename()).toBe("sanitized.svg");
  const svgStream = await svgDownload.createReadStream();
  const svgChunks: Buffer[] = [];
  for await (const chunk of svgStream) svgChunks.push(Buffer.from(chunk));
  expect(Buffer.concat(svgChunks).toString("utf8")).toBe(copied);

  const reportDownloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  const reportDownload = await reportDownloadEvent;
  expect(reportDownload.suggestedFilename()).toBe(
    "svg-sanitization-report.json",
  );
  const reportStream = await reportDownload.createReadStream();
  const reportChunks: Buffer[] = [];
  for await (const chunk of reportStream) reportChunks.push(Buffer.from(chunk));
  const report = Buffer.concat(reportChunks).toString("utf8");
  expect(report).toContain("ELEMENT_REMOVED");
  expect(report).not.toContain(marker);

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(workspace).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/svg-sanitizer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SVG 净化与查看器",
  );
});

test("formats and minifies only sanitized SVG without persistence", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_SVG_FORMAT_5b19";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/svg-formatter-minifier");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SVG Formatter & Minifier",
  );
  await page.getByLabel("SVG source")
    .fill(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">
  <script>${marker}</script>
  <g><rect width="16" height="16" onclick="${marker}" /></g>
  <text x="1" y="8"> A &amp; B </text>
</svg>`);
  await page.getByRole("button", { name: "Process SVG" }).click();
  const result = page.getByTestId("svg-formatter-result");
  const output = result.getByLabel("Output SVG");
  await expect(result).toContainText("Disallowed content was removed");
  await expect(result).not.toContainText(marker);
  expect(await output.textContent()).toContain(" A &amp; B ");
  expect(await output.textContent()).toContain("\n  <g>");

  await page.getByRole("button", { name: "Copy SVG" }).click();
  const copiedPretty = await page.evaluate(() =>
    navigator.clipboard.readText(),
  );
  expect(copiedPretty).toContain("\n  <g>");
  expect(copiedPretty).not.toContain(marker);
  const prettyDownloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SVG" }).click();
  expect((await prettyDownloadEvent).suggestedFilename()).toBe("formatted.svg");

  await page.getByRole("button", { name: "Minified" }).click();
  await page.getByRole("button", { name: "Process SVG" }).click();
  const minified = await result.getByLabel("Output SVG").textContent();
  expect(minified).not.toContain("\n  <g>");
  expect(minified).toContain('<text x="1" y="8"> A &amp; B </text>');
  const minifiedDownloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SVG" }).click();
  expect((await minifiedDownloadEvent).suggestedFilename()).toBe(
    "minified.svg",
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(workspace).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/svg-formatter-minifier");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SVG 格式化与压缩",
  );
});

test("converts only sanitized SVG to Data URI and PNG without persistence", async ({
  page,
  context,
}) => {
  const marker = "BROWSER_PRIVATE_SVG_CONVERT_1f92";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/svg-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SVG Converter",
  );
  await page.getByLabel("SVG source")
    .fill(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">
  <script>${marker}</script>
  <rect width="16" height="16" onclick="${marker}" fill="#2563eb" />
</svg>`);
  await page.getByRole("button", { name: "Convert SVG" }).click();
  const result = page.getByTestId("svg-converter-result");
  await expect(result).toContainText("Disallowed content was removed");
  await expect(result).not.toContainText(marker);
  await page.getByRole("button", { name: "Copy Data URI" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^data:image\/svg\+xml;base64,/u);
  const decoded = Buffer.from(copied.split(",")[1]!, "base64").toString("utf8");
  expect(decoded).toContain("<rect");
  expect(decoded).not.toContain(marker);
  const dataDownloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download result" }).click();
  expect((await dataDownloadEvent).suggestedFilename()).toBe(
    "svg-data-uri.txt",
  );

  await page.getByRole("button", { name: "PNG" }).click();
  await page.getByLabel("PNG width").fill("320");
  await page.getByLabel("PNG height").fill("240");
  await page.getByRole("button", { name: "Convert SVG" }).click();
  await expect(result).toContainText("320 × 240", { timeout: 15_000 });
  await expect(
    result.getByRole("img", { name: "Result preview" }),
  ).toBeVisible();
  const pngDownloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download result" }).click();
  const pngDownload = await pngDownloadEvent;
  expect(pngDownload.suggestedFilename()).toBe("converted-svg.png");
  const pngStream = await pngDownload.createReadStream();
  const pngChunks: Buffer[] = [];
  for await (const chunk of pngStream) pngChunks.push(Buffer.from(chunk));
  const dimensions = await page.evaluate(async (bytes) => {
    const bitmap = await createImageBitmap(
      new Blob([new Uint8Array(bytes)], { type: "image/png" }),
    );
    const value = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return value;
  }, Buffer.concat(pngChunks).toJSON().data);
  expect(dimensions).toEqual({ width: 320, height: 240 });

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(workspace).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/svg-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "SVG 转换器",
  );
});

test("generates a private favicon package locally with valid ICO, PNG, and zero persistence", async ({
  page,
}, testInfo) => {
  const marker = "BROWSER_PRIVATE_FAVICON_NAME_8f31";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/favicon-package-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Favicon Package Generator",
  );
  await page.getByLabel("Choose image").setInputFiles({
    name: `${marker}.jpg`,
    mimeType: "image/jpeg",
    buffer: await createJpeg(page),
  });
  await page.getByRole("button", { name: "Generate favicon package" }).click();

  await expect(page.getByText("favicon.ico")).toBeVisible();
  await expect(page.getByText("favicon-16x16.png")).toBeVisible();
  await expect(page.getByText("favicon-32x32.png")).toBeVisible();
  await expect(page.getByText("apple-touch-icon.png")).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Favicon package" }),
  ).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download favicon ZIP" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("favicon-package.zip");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const files = unzipSync(Buffer.concat(chunks));
  expect(Object.keys(files)).toEqual([
    "favicon.ico",
    "favicon-16x16.png",
    "favicon-32x32.png",
    "apple-touch-icon.png",
  ]);
  expect([...files["favicon.ico"]!.subarray(0, 6)]).toEqual([0, 0, 1, 0, 3, 0]);
  expect([...files["apple-touch-icon.png"]!.subarray(0, 8)]).toEqual([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  if (testInfo.project.name === "chromium") {
    const decoded = await page.evaluate(
      async (bytes) => {
        const bitmap = await createImageBitmap(
          new Blob([new Uint8Array(bytes)], { type: "image/png" }),
        );
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        const cornerAlpha = context.getImageData(0, 0, 1, 1).data[3];
        const centerAlpha = context.getImageData(90, 90, 1, 1).data[3];
        bitmap.close();
        return {
          width: canvas.width,
          height: canvas.height,
          cornerAlpha,
          centerAlpha,
        };
      },
      [...files["apple-touch-icon.png"]!],
    );
    expect(decoded).toEqual({
      width: 180,
      height: 180,
      cornerAlpha: 0,
      centerAlpha: 255,
    });
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/favicon-package-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Favicon 图标包生成器",
  );

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("generates private PWA any and maskable icon packages with safe-zone pixels and zero persistence", async ({
  page,
}, testInfo) => {
  const marker = "BROWSER_PRIVATE_PWA_ICON_NAME_2b8c";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/pwa-icon-package-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PWA Icon Package Generator",
  );
  await page.getByLabel("Choose image").setInputFiles({
    name: `${marker}.jpg`,
    mimeType: "image/jpeg",
    buffer: await createJpeg(page),
  });
  await page.getByLabel("Maskable background color").fill("#336699");
  await page.getByRole("button", { name: "Generate PWA icon package" }).click();

  await expect(page.getByText("icon-192.png")).toBeVisible();
  await expect(page.getByText("icon-512.png")).toBeVisible();
  await expect(page.getByText("icon-maskable-512.png")).toBeVisible();
  await expect(page.getByText(/410px.*289px/u)).toBeVisible();
  await expect(page.getByTestId("maskable-safe-zone")).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PWA icon ZIP" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("pwa-icon-package.zip");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const files = unzipSync(Buffer.concat(chunks));
  expect(Object.keys(files)).toEqual([
    "icon-192.png",
    "icon-512.png",
    "icon-maskable-512.png",
  ]);
  for (const bytes of Object.values(files)) {
    expect([...bytes.subarray(0, 8)]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
  }
  if (testInfo.project.name === "chromium") {
    const decoded = await page.evaluate(
      async ({ anyBytes, maskableBytes }) => {
        async function inspect(bytes: number[]) {
          const bitmap = await createImageBitmap(
            new Blob([new Uint8Array(bytes)], { type: "image/png" }),
          );
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const context = canvas.getContext("2d")!;
          context.drawImage(bitmap, 0, 0);
          const corner = [...context.getImageData(0, 0, 1, 1).data];
          const center = [
            ...context.getImageData(
              Math.floor(bitmap.width / 2),
              Math.floor(bitmap.height / 2),
              1,
              1,
            ).data,
          ];
          bitmap.close();
          return { width: canvas.width, height: canvas.height, corner, center };
        }
        return {
          any: await inspect(anyBytes),
          maskable: await inspect(maskableBytes),
        };
      },
      {
        anyBytes: [...files["icon-192.png"]!],
        maskableBytes: [...files["icon-maskable-512.png"]!],
      },
    );
    expect(decoded.any).toMatchObject({ width: 192, height: 192 });
    expect(decoded.any.corner[3]).toBe(0);
    expect(decoded.any.center[3]).toBe(255);
    expect(decoded.maskable).toMatchObject({ width: 512, height: 512 });
    expect(decoded.maskable.corner).toEqual([51, 102, 153, 255]);
    expect(decoded.maskable.center).not.toEqual([51, 102, 153, 255]);
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/pwa-icon-package-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "PWA 图标包生成器",
  );

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
});

test("analyzes Dockerfiles locally with hidden arguments and redacted exports", async ({
  page,
}) => {
  await page.goto("/en/tools/dockerfile-analyzer");
  await page.getByLabel("Upload Dockerfile").setInputFiles({
    name: "Dockerfile",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "FROM alpine:latest\nENV API_TOKEN=browser-secret\nUSER root",
      "utf8",
    ),
  });
  await expect(page.getByLabel("Dockerfile input")).toHaveFieldValue(
    "FROM alpine:latest\nENV API_TOKEN=browser-secret\nUSER root",
  );
  await page.getByRole("button", { name: "Analyze" }).click();

  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Analysis results" }),
  });
  await expect(results.getByText("[hidden]")).toHaveCount(3);
  await expect(results.getByText("DOCKERFILE_LATEST_BASE_IMAGE")).toBeVisible();
  await expect(
    results.getByText("DOCKERFILE_SECRET_IN_ARG_OR_ENV"),
  ).toBeVisible();
  await expect(results.getByText("DOCKERFILE_ROOT_USER")).toBeVisible();
  await expect(results.getByText("browser-secret")).toHaveCount(0);
  await expect(results.getByText("alpine:latest")).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download redacted report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("dockerfile-analysis.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  expect(report).toContain("FROM=[REDACTED]");
  expect(report).toContain("ENV=[REDACTED]");
  expect(report).not.toContain("alpine:latest");
  expect(report).not.toContain("browser-secret");

  await page
    .getByRole("button", { name: "Reveal instruction argument" })
    .first()
    .click();
  await expect(
    results.getByText("alpine:latest", { exact: true }),
  ).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/dockerfile-analyzer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Dockerfile 分析器",
  );
});

test("analyzes Docker Compose locally with hidden values and redacted exports", async ({
  page,
}) => {
  await page.goto("/en/tools/docker-compose-analyzer");
  const compose = [
    "services:",
    "  web:",
    "    image: nginx:latest",
    "    ports:",
    "      - 8080:80",
    "    environment:",
    "      API_TOKEN: browser-secret",
  ].join("\n");
  await page.getByLabel("Upload Compose file").setInputFiles({
    name: "compose.yaml",
    mimeType: "application/yaml",
    buffer: Buffer.from(compose, "utf8"),
  });
  await expect(page.getByLabel("Docker Compose YAML input")).toHaveFieldValue(
    compose,
  );
  await page.getByRole("button", { name: "Analyze" }).click();

  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Analysis results" }),
  });
  await expect(results.getByText("[hidden]").first()).toBeVisible();
  await expect(results.getByText("COMPOSE_LATEST_IMAGE")).toBeVisible();
  await expect(
    results.getByText("COMPOSE_SENSITIVE_ENVIRONMENT"),
  ).toBeVisible();
  await expect(results.getByText("COMPOSE_UNQUOTED_PORT")).toBeVisible();
  await expect(results.getByText("browser-secret")).toHaveCount(0);
  await expect(results.getByText("nginx:latest")).toHaveCount(0);
  await expect(results.getByText("8080:80")).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download redacted report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("docker-compose-analysis.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  expect(report).toContain("$.services.web.image=[REDACTED]");
  expect(report).not.toContain("nginx:latest");
  expect(report).not.toContain("browser-secret");
  expect(report).not.toContain("8080:80");

  await page
    .getByRole("button", { name: "Reveal field value" })
    .filter({ visible: true })
    .first()
    .click();
  await expect(
    results.getByText("nginx:latest", { exact: true }),
  ).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/docker-compose-analyzer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Docker Compose 分析器",
  );
});

test("analyzes Kubernetes manifests locally with hidden values and redacted exports", async ({
  page,
}) => {
  await page.goto("/en/tools/kubernetes-manifest-analyzer");
  const manifest = [
    "apiVersion: v1",
    "kind: Pod",
    "metadata:",
    "  name: web",
    "spec:",
    "  containers:",
    "    - name: web",
    "      image: nginx:latest",
    "      securityContext:",
    "        privileged: true",
    "      env:",
    "        - name: API_TOKEN",
    "          value: browser-secret",
  ].join("\n");
  await page.getByLabel("Upload Kubernetes file").setInputFiles({
    name: "manifest.yaml",
    mimeType: "application/yaml",
    buffer: Buffer.from(manifest, "utf8"),
  });
  await expect(page.getByLabel("Kubernetes YAML input")).toHaveFieldValue(
    manifest,
  );
  await page.getByRole("button", { name: "Analyze" }).click();

  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Analysis results" }),
  });
  await expect(results.getByText("[hidden]").first()).toBeVisible();
  await expect(results.getByText("K8S_LATEST_IMAGE")).toBeVisible();
  await expect(results.getByText("K8S_PRIVILEGED_CONTAINER")).toBeVisible();
  await expect(results.getByText("K8S_SENSITIVE_ENV_VALUE")).toBeVisible();
  await expect(results.getByText("browser-secret")).toHaveCount(0);
  await expect(results.getByText("nginx:latest")).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download redacted report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("kubernetes-manifest-analysis.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  expect(report).toContain("$[1].spec.containers.0.image=[REDACTED]");
  expect(report).not.toContain("nginx:latest");
  expect(report).not.toContain("browser-secret");

  await results
    .locator("li")
    .filter({ hasText: "$[1].spec.containers.0.image" })
    .getByRole("button", { name: "Reveal field value" })
    .click();
  await expect(
    results.getByText("nginx:latest", { exact: true }),
  ).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/kubernetes-manifest-analyzer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Kubernetes 清单分析器",
  );
});

test("inspects IP addresses locally with history and text workspace output", async ({
  page,
}) => {
  await page.goto("/en/tools/ip-address-inspector");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(
    history.getByText("Stored locally in this browser"),
  ).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm history access" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await page.getByRole("button", { name: "Close" }).click();

  const input = page.getByRole("textbox", { name: "IP address" });
  await input.fill("::ffff:192.0.2.128");
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect(page.getByText("::ffff:c000:280")).toBeVisible();
  await expect(page.getByText("IPv4-mapped IPv6")).toBeVisible();
  await expect(
    page.getByText("0x00000000000000000000ffffc0000280"),
  ).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download full report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("ip-address-inspection.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  expect(report).toContain("Canonical: ::ffff:c000:280");
  expect(report).toContain("Category: IPv4-mapped IPv6");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await input.fill("192.0.2.1");
  await openToolHistory(page);
  await expect(
    history.getByText("Inspect address", { exact: true }),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(input).toHaveFieldValue("::ffff:192.0.2.128");
  await expect(page.getByText("::ffff:c000:280")).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/ip-address-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "IP 地址检查器",
  );
});

test("calculates CIDR subnets locally with history and text workspace output", async ({
  page,
}) => {
  await page.goto("/en/tools/cidr-subnet-calculator");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(
    history.getByText("Stored locally in this browser"),
  ).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm history access" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await page.getByRole("button", { name: "Close" }).click();

  const input = page.getByRole("textbox", { name: "CIDR network" });
  await input.fill("192.0.2.10/31");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("192.0.2.10/31")).toBeVisible();
  await expect(page.getByText("255.255.255.254")).toBeVisible();
  await expect(page.getByText("192.0.2.11").first()).toBeVisible();
  await expect(
    page.getByRole("main").getByText("2", { exact: true }).first(),
  ).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download full report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("cidr-subnet-calculation.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  expect(report).toContain("Canonical CIDR: 192.0.2.10/31");
  expect(report).toContain("Usable host count: 2");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await input.fill("2001:db8::1/64");
  await openToolHistory(page);
  await expect(
    history.getByText("Calculate subnet", { exact: true }),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(input).toHaveFieldValue("192.0.2.10/31");
  await expect(page.getByText("192.0.2.10/31")).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/cidr-subnet-calculator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "CIDR 与子网计算器",
  );
});

test("converts IP ranges locally with both modes, history, and text output", async ({
  page,
}) => {
  await page.goto("/en/tools/ip-range-converter");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(
    history.getByText("Stored locally in this browser"),
  ).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm history access" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("textbox", { name: "First address" }).fill("192.0.2.5");
  await page.getByRole("textbox", { name: "Last address" }).fill("192.0.2.14");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.getByText("192.0.2.5/32")).toBeVisible();
  await expect(page.getByText("192.0.2.8/30")).toBeVisible();
  await expect(page.getByText("192.0.2.14/32")).toBeVisible();
  await expect(
    page.getByRole("main").getByText("10", { exact: true }),
  ).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download full report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("ip-range-conversion.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  expect(report).toContain("Mode: Range to CIDRs");
  expect(report).toContain("CIDR count: 5");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "CIDR → address range" }).click();
  const cidr = page.getByRole("textbox", { name: "CIDR network" });
  await cidr.fill("2001:db8::abcd/64");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.getByText("2001:db8::/64")).toBeVisible();
  await expect(page.getByText("2001:db8::ffff:ffff:ffff:ffff")).toBeVisible();

  await openToolHistory(page);
  await expect(
    history.getByText("Convert CIDR to range", { exact: true }),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).first().click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(cidr).toHaveFieldValue("2001:db8::abcd/64");

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/ip-range-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "IP 地址范围转换器",
  );
});

test("matches CIDR membership and compares overlapping networks locally", async ({
  page,
}) => {
  await page.goto("/en/tools/cidr-matcher");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(
    history.getByText("Stored locally in this browser"),
  ).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm history access" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await page.getByRole("button", { name: "Close" }).click();

  await page
    .getByRole("textbox", { name: "Target CIDR" })
    .fill("192.0.2.129/24");
  await page
    .getByRole("textbox", { name: "IP addresses (one per line)" })
    .fill("192.0.2.0\n192.0.2.255\n192.0.3.1\n2001:db8::1");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.getByText("192.0.2.0/24")).toBeVisible();
  await expect(page.getByText("Match", { exact: true })).toHaveCount(2);
  await expect(page.getByText("No match", { exact: true })).toHaveCount(2);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download full report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("cidr-matcher-report.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const report = Buffer.concat(chunks).toString("utf8");
  expect(report).toContain("Target CIDR: 192.0.2.0/24");
  expect(report).toContain("Matches: 2");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Network relationship" }).click();
  await page.getByRole("button", { name: "IPv4 sample" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.getByText("Partially overlaps")).toBeVisible();

  await openToolHistory(page);
  await expect(
    history.getByText("Compare networks", { exact: true }),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).last().click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Target CIDR" }),
  ).toHaveFieldValue("192.0.2.129/24");

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/cidr-matcher");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "CIDR 匹配器",
  );
});

test("generates escaped meta tags with safe preview, history, and workspace output", async ({
  page,
}) => {
  const remoteImageRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("example.com/social-card.png"))
      remoteImageRequests.push(request.url());
  });
  await page.goto("/en/tools/meta-tag-generator");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  const enableConfirmation = page.getByRole("button", {
    name: "Enable",
    exact: true,
  });
  if (await enableConfirmation.isVisible()) await enableConfirmation.click();
  await page.getByRole("button", { name: "Close" }).click();

  await page
    .getByRole("textbox", { name: "Page title" })
    .fill(`Local & "safe" metadata`);
  await page
    .getByRole("textbox", { name: "Page description (optional)" })
    .fill("Generate metadata without remote requests.");
  await page
    .getByRole("textbox", { name: "Canonical URL (optional)" })
    .fill("https://example.com/docs");
  await page
    .getByRole("textbox", { name: "Share image URL (optional)" })
    .fill("https://example.com/social-card.png");
  await page.getByRole("button", { name: "Generate tags" }).click();

  await expect(
    page.getByText("<title>Local &amp; &quot;safe&quot; metadata</title>", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByText("Safe remote-image placeholder")).toBeVisible();
  await expect(page.locator('img[src*="example.com"]')).toHaveCount(0);
  expect(remoteImageRequests).toEqual([]);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download HTML" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("meta-tags.html");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const html = Buffer.concat(chunks).toString("utf8");
  expect(html).toContain(
    "<title>Local &amp; &quot;safe&quot; metadata</title>",
  );
  expect(html).toContain(
    '<meta property="og:image" content="https://example.com/social-card.png">',
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByRole("textbox", { name: "Page title" }).fill("Changed");
  await openToolHistory(page);
  await expect(history.getByText("Generate", { exact: true })).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Page title" }),
  ).toHaveFieldValue(`Local & "safe" metadata`);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/meta-tag-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Meta 标签生成器",
  );
});

test("generates a Web App Manifest locally with history and fixed download", async ({
  page,
}) => {
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== "http://127.0.0.1:3000")
      externalRequests.push(request.url());
  });
  await page.goto("/en/tools/web-app-manifest-generator");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  const enableConfirmation = page.getByRole("button", {
    name: "Enable",
    exact: true,
  });
  if (await enableConfirmation.isVisible()) await enableConfirmation.click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate manifest" }).click();
  const output = page.getByTestId("manifest-output");
  await expect(output).toContainText('"name": "Local Developer Tools"');
  await expect(output).toContainText('"purpose": "maskable"');
  await expect(page.getByText("Icon declarations: 3")).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download manifest" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("manifest.webmanifest");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(JSON.parse(Buffer.concat(chunks).toString("utf8"))).toMatchObject({
    id: "/tools/",
    start_url: "/tools/?source=installed",
    scope: "/tools/",
  });

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Application name").fill("Changed");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Application name")).toHaveFieldValue(
    "Local Developer Tools",
  );
  expect(externalRequests).toEqual([]);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/web-app-manifest-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Web App Manifest 生成器",
  );
});

test("generates and analyzes JSON-LD with safe preview, history, and workspace output", async ({
  page,
}) => {
  const remoteStructuredDataRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes("example.com/structured-data.png") ||
      request.url().includes("schema.org")
    ) {
      remoteStructuredDataRequests.push(request.url());
    }
  });
  await page.goto("/en/tools/json-ld-workbench");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  const jsonLdEnableConfirmation = page.getByRole("button", {
    name: "Enable",
    exact: true,
  });
  if (await jsonLdEnableConfirmation.isVisible())
    await jsonLdEnableConfirmation.click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(page.getByText("No local structural issues.")).toBeVisible();
  await expect(
    page.getByText("Local browser developer tools", { exact: true }),
  ).toBeVisible();
  await expect(page.locator('img[src*="example.com"]')).toHaveCount(0);
  expect(remoteStructuredDataRequests).toEqual([]);

  const source = page.getByRole("textbox", { name: "JSON-LD source" });
  const productSource = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Local keyboard",
    image: "https://example.com/structured-data.png",
    offers: {
      "@type": "Offer",
      price: "99.00",
      priceCurrency: "USD",
    },
  });
  await source.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(productSource);
  await expect(source).toContainText('"name":"Local keyboard"');
  await page.getByRole("button", { name: "Analyze JSON-LD" }).click();
  await expect(page.getByText("Local keyboard", { exact: true })).toBeVisible();
  await expect(page.getByText("No local structural issues.")).toBeVisible();
  expect(remoteStructuredDataRequests).toEqual([]);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON-LD" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("structured-data.jsonld");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const downloadedJson = JSON.parse(
    Buffer.concat(chunks).toString("utf8"),
  ) as Record<string, unknown>;
  expect(downloadedJson).toMatchObject({
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Local keyboard",
  });

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await source.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText('{"@type": }');
  await page.getByRole("button", { name: "Analyze JSON-LD" }).click();
  await expect(
    page.getByText("Source must use strict JSON syntax", { exact: false }),
  ).toBeVisible();
  await openToolHistory(page);
  await expect(history.getByText("Analyze", { exact: true })).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(source).toContainText('"name":"Local keyboard"');
  await expect(page.getByText("Local keyboard", { exact: true })).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/json-ld-workbench");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "JSON-LD 工作台",
  );
});

test("generates and analyzes robots.txt without fetching referenced hosts", async ({
  page,
}) => {
  const remoteRobotsRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes("example.com/sitemap.xml") ||
      request.url().includes("crawler.example.com")
    ) {
      remoteRobotsRequests.push(request.url());
    }
  });
  await page.goto("/en/tools/robots-txt-workbench");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  const enableConfirmation = page.getByRole("button", {
    name: "Enable",
    exact: true,
  });
  if (await enableConfirmation.isVisible()) await enableConfirmation.click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(page.getByText("No local structural issues.")).toBeVisible();
  expect(remoteRobotsRequests).toEqual([]);

  const source = page.getByRole("textbox", { name: "robots.txt source" });
  const customSource = [
    "User-agent: ExampleBot",
    "Disallow: /private/",
    "Allow: /private/public.html",
    "Crawl-delay: 2",
    "Host: crawler.example.com",
    "Sitemap: https://example.com/sitemap.xml",
  ].join("\n");
  await source.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(customSource);
  await page.getByRole("button", { name: "Analyze robots.txt" }).click();
  await expect(page.getByText("NONSTANDARD_DIRECTIVE").first()).toBeVisible();
  await expect(
    page.getByText("Crawl-delay: 2", { exact: true }).first(),
  ).toBeVisible();
  expect(remoteRobotsRequests).toEqual([]);
  await expect(page.locator('a[href*="example.com"]')).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download robots.txt" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("robots.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const downloaded = Buffer.concat(chunks).toString("utf8");
  expect(downloaded).toContain("User-agent: ExampleBot");
  expect(downloaded).toContain("Host: crawler.example.com");

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await source.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await page.getByRole("button", { name: "Analyze robots.txt" }).click();
  await expect(
    page.getByText("Enter robots.txt source.", { exact: true }),
  ).toBeVisible();
  await openToolHistory(page);
  await expect(
    history.getByText("Analyze", { exact: true }).first(),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).first().click();
  const restoreConfirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  if (await restoreConfirmation.isVisible())
    await restoreConfirmation.getByRole("button", { name: "Restore" }).click();
  if (await history.isVisible())
    await history.getByRole("button", { name: "Close" }).click();
  await expect(source).toContainText("User-agent: ExampleBot");

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/robots-txt-workbench");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "robots.txt 工作台",
  );
});

test("generates and analyzes Sitemap XML without fetching listed URLs", async ({
  page,
}) => {
  const remoteSitemapRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes("example.com/sitemap-pages.xml") ||
      request.url().includes("manual.example")
    ) {
      remoteSitemapRequests.push(request.url());
    }
  });
  await page.goto("/en/tools/sitemap-workbench");
  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  const enableConfirmation = page.getByRole("button", {
    name: "Enable",
    exact: true,
  });
  if (await enableConfirmation.isVisible()) await enableConfirmation.click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Sitemap Index" }).click();
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(page.getByText("No local structural issues.")).toBeVisible();
  expect(remoteSitemapRequests).toEqual([]);
  await expect(page.locator('a[href*="example.com"]')).toHaveCount(0);

  const source = page.getByRole("textbox", { name: "Sitemap XML source" });
  const customSource = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    "  <url>",
    "    <loc>https://manual.example/page</loc>",
    "    <lastmod>2026-07-29</lastmod>",
    "    <changefreq>weekly</changefreq>",
    "    <priority>0.8</priority>",
    "  </url>",
    "</urlset>",
  ].join("\n");
  await expect(async () => {
    await source.fill(customSource);
    await page.getByRole("button", { name: "Analyze Sitemap XML" }).click();
    await expect(
      page.getByText("https://manual.example/page", { exact: true }),
    ).toBeVisible({ timeout: 2_000 });
  }).toPass();
  expect(remoteSitemapRequests).toEqual([]);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Sitemap XML" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("sitemap.xml");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toContain(
    "<loc>https://manual.example/page</loc>",
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await expect(async () => {
    await source.fill("");
    await page.getByRole("button", { name: "Analyze Sitemap XML" }).click();
    await expect(
      page.getByText("Enter Sitemap XML source.", { exact: true }),
    ).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await openToolHistory(page);
  await expect(
    history.getByText("Analyze", { exact: true }).first(),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).first().click();
  const restoreConfirmation = page.getByRole("dialog", {
    name: "Replace the current workspace?",
  });
  if (await restoreConfirmation.isVisible())
    await restoreConfirmation.getByRole("button", { name: "Restore" }).click();
  if (await history.isVisible())
    await history.getByRole("button", { name: "Close" }).click();
  await expect(source).toContainText("https://manual.example/page");

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/sitemap-workbench");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Sitemap 工作台",
  );
});

test("inspects and compares secret URLs locally with session history and workspace output", async ({
  page,
}) => {
  const marker = "URL_SECRET_71f4";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("private.example"))
      remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/url-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "URL Inspector",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Current session only")).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page
    .getByRole("dialog", { name: "Confirm history access" })
    .getByRole("button", { name: "Enable", exact: true })
    .click();
  await history.getByRole("button", { name: "Close" }).click();

  const primary = page.getByRole("textbox", {
    name: "Primary URL",
    exact: true,
  });
  const comparison = page.getByRole("textbox", {
    name: "Comparison URL (optional)",
    exact: true,
  });
  await primary.fill(
    `https://private.example:443/docs?q=${marker}&q=two#overview`,
  );
  await comparison.fill(
    `HTTPS://PRIVATE.EXAMPLE/docs?q=${marker}&q=two#details`,
  );
  await page.getByRole("button", { name: "Inspect URLs" }).click();

  await expect(page.getByText("Same resource without fragment")).toBeVisible();
  await expect(page.getByText("Same canonical URL")).toBeVisible();
  await expect(page.getByText("Yes")).toHaveCount(2);
  await expect(page.getByText(`"q" = "${marker}"`)).toHaveCount(2);
  expect(remoteRequests).toEqual([]);
  await expect(page.locator('a[href*="private.example"]')).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download full report" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("url-inspection-report.txt");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toContain(
    "Same resource without fragment: yes",
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace, {
    presets: false,
    sessionOnly: true,
  });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await primary.fill("https://example.com/changed");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(primary).toHaveFieldValue(
    `https://private.example:443/docs?q=${marker}&q=two#overview`,
  );

  const persisted = await page.evaluate(async () => {
    const values = [JSON.stringify({ ...localStorage })];
    if (indexedDB.databases) {
      for (const item of await indexedDB.databases()) {
        if (!item.name) continue;
        values.push(
          await new Promise<string>((resolve) => {
            const request = indexedDB.open(item.name!);
            request.onerror = () => resolve("");
            request.onsuccess = () => {
              const database = request.result;
              const names = [...database.objectStoreNames];
              if (!names.length) {
                database.close();
                resolve("");
                return;
              }
              const transaction = database.transaction(names, "readonly");
              const records: unknown[] = [];
              for (const name of names) {
                const read = transaction.objectStore(name).getAll();
                read.onsuccess = () => records.push(read.result);
              }
              transaction.oncomplete = () => {
                database.close();
                resolve(JSON.stringify(records));
              };
              transaction.onerror = () => resolve("");
            };
          }),
        );
      }
    }
    return values.join("\n");
  });
  expect(persisted).not.toContain(marker);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/url-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "URL 检查器",
  );
});

test("builds a secret HTTP request locally with session history and workspace output", async ({
  page,
}) => {
  const marker = "REQUEST_SECRET_42d8";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("private.example"))
      remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/http-request-builder");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "HTTP Request Builder",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Current session only")).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page
    .getByRole("dialog", { name: "Confirm history access" })
    .getByRole("button", { name: "Enable", exact: true })
    .click();
  await history.getByRole("button", { name: "Close" }).click();

  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "HTTP method" }),
    "POST",
  );
  const url = page.getByLabel("Absolute HTTP(S) URL");
  await url.fill("https://private.example:8443/v1/items?source=url#ignored");
  await page.getByLabel("Structured query parameters Name 1").fill("source");
  await page.getByLabel("Structured query parameters Value 1").fill(marker);
  await page.getByLabel("Ordered headers Name 1").fill("Authorization");
  await page.getByLabel("Ordered headers Value 1").fill(`Bearer ${marker}`);
  await page.getByLabel("Raw body (optional)").fill(`{"id":"${marker}"}`);
  await page.getByRole("button", { name: "Build request" }).click();

  await expect(
    page.getByText(`POST /v1/items?source=url&source=${marker} HTTP/1.1`, {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page
      .locator("pre")
      .filter({ hasText: "Host: private.example:8443" })
      .first(),
  ).toBeVisible();
  expect(remoteRequests).toEqual([]);
  await expect(page.locator('a[href*="private.example"]')).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .http file" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("http-request.http");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toContain(
    `Authorization: Bearer ${marker}`,
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace, {
    presets: false,
    sessionOnly: true,
  });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await url.fill("https://example.com/changed");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(url).toHaveFieldValue(
    "https://private.example:8443/v1/items?source=url#ignored",
  );

  const persisted = await page.evaluate(async () => {
    const values = [JSON.stringify({ ...localStorage })];
    if (indexedDB.databases) {
      for (const item of await indexedDB.databases()) {
        if (!item.name) continue;
        values.push(
          await new Promise<string>((resolve) => {
            const request = indexedDB.open(item.name!);
            request.onerror = () => resolve("");
            request.onsuccess = () => {
              const database = request.result;
              const names = [...database.objectStoreNames];
              if (!names.length) {
                database.close();
                resolve("");
                return;
              }
              const transaction = database.transaction(names, "readonly");
              const records: unknown[] = [];
              for (const name of names) {
                const read = transaction.objectStore(name).getAll();
                read.onsuccess = () => records.push(read.result);
              }
              transaction.oncomplete = () => {
                database.close();
                resolve(JSON.stringify(records));
              };
              transaction.onerror = () => resolve("");
            };
          }),
        );
      }
    }
    return values.join("\n");
  });
  expect(persisted).not.toContain(marker);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/http-request-builder");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "HTTP 请求构建器",
  );
});

test("converts a secret cURL request locally with history and workspace output", async ({
  page,
}) => {
  const marker = "CURL_SECRET_73be";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("private.example"))
      remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/curl-request-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "cURL Request Converter",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Current session only")).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page
    .getByRole("dialog", { name: "Confirm history access" })
    .getByRole("button", { name: "Enable", exact: true })
    .click();
  await history.getByRole("button", { name: "Close" }).click();

  const source = page.getByLabel("cURL command");
  await source.fill(`curl \\
  -X PATCH \\
  -H 'Authorization: Bearer ${marker}' \\
  -H 'X-Empty:' \\
  --data 'first=' \\
  --data-raw '${marker}' \\
  'https://private.example:8443/v1/items?preview='`);
  await page.getByRole("button", { name: "Convert cURL" }).click();

  await expect(page.getByText("PATCH", { exact: true })).toBeVisible();
  await expect(
    page.getByText("https://private.example:8443/v1/items?preview=", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(`first=&${marker}`, { exact: true }),
  ).toBeVisible();
  expect(remoteRequests).toEqual([]);
  await expect(page.locator('a[href*="private.example"]')).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .sh file" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("curl-request.sh");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toContain(
    `Authorization: Bearer ${marker}`,
  );

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace, {
    presets: false,
    sessionOnly: true,
  });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await source.fill("curl 'https://example.com/changed'");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(source).toHaveFieldValue(new RegExp(marker, "u"));

  const persisted = await page.evaluate(async () => {
    const values = [JSON.stringify({ ...localStorage })];
    if (indexedDB.databases) {
      for (const item of await indexedDB.databases()) {
        if (!item.name) continue;
        values.push(
          await new Promise<string>((resolve) => {
            const request = indexedDB.open(item.name!);
            request.onerror = () => resolve("");
            request.onsuccess = () => {
              const database = request.result;
              const names = [...database.objectStoreNames];
              if (!names.length) {
                database.close();
                resolve("");
                return;
              }
              const transaction = database.transaction(names, "readonly");
              const records: unknown[] = [];
              for (const name of names) {
                const read = transaction.objectStore(name).getAll();
                read.onsuccess = () => records.push(read.result);
              }
              transaction.oncomplete = () => {
                database.close();
                resolve(JSON.stringify(records));
              };
              transaction.onerror = () => resolve("");
            };
          }),
        );
      }
    }
    return values.join("\n");
  });
  expect(persisted).not.toContain(marker);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/curl-request-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "cURL 请求转换器",
  );
});

test("generates secret request code locally with history and workspace output", async ({
  page,
}) => {
  const marker = "CODE_SECRET_91ac";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("private.example"))
      remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/request-code-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Request Code Generator",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(history.getByText("Current session only")).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page
    .getByRole("dialog", { name: "Confirm history access" })
    .getByRole("button", { name: "Enable", exact: true })
    .click();
  await history.getByRole("button", { name: "Close" }).click();

  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Target language" }),
    "Go",
  );
  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "HTTP method" }),
    "POST",
  );
  const url = page.getByLabel("Absolute HTTP(S) URL");
  await url.fill("https://private.example:8443/v1/items?source=url#ignored");
  await page.getByLabel("Structured query parameters Name 1").fill("source");
  await page.getByLabel("Structured query parameters Value 1").fill(marker);
  await page.getByLabel("Ordered headers Name 1").fill("Authorization");
  await page.getByLabel("Ordered headers Value 1").fill(`Bearer ${marker}`);
  await page.getByRole("checkbox", { name: "Include request body" }).click();
  await page.getByLabel("Raw body").fill(`{"id":"${marker}"}`);
  await page.getByRole("button", { name: "Generate code" }).click();

  await expect(
    page.getByText(
      `https://private.example:8443/v1/items?source=url&source=${marker}`,
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.locator("pre")).toContainText(
    `request.Header.Add("Authorization", "Bearer ${marker}")`,
  );
  expect(remoteRequests).toEqual([]);
  await expect(page.locator('a[href*="private.example"]')).toHaveCount(0);

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download code file" }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("request.go");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toContain(`Bearer ${marker}`);

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace, {
    presets: false,
    sessionOnly: true,
  });
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await url.fill("https://example.com/changed");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(url).toHaveFieldValue(
    "https://private.example:8443/v1/items?source=url#ignored",
  );

  const persisted = await page.evaluate(async () => {
    const values = [JSON.stringify({ ...localStorage })];
    if (indexedDB.databases) {
      for (const item of await indexedDB.databases()) {
        if (!item.name) continue;
        values.push(
          await new Promise<string>((resolve) => {
            const request = indexedDB.open(item.name!);
            request.onerror = () => resolve("");
            request.onsuccess = () => {
              const database = request.result;
              const names = [...database.objectStoreNames];
              if (!names.length) {
                database.close();
                resolve("");
                return;
              }
              const transaction = database.transaction(names, "readonly");
              const records: unknown[] = [];
              for (const name of names) {
                const read = transaction.objectStore(name).getAll();
                read.onsuccess = () => records.push(read.result);
              }
              transaction.oncomplete = () => {
                database.close();
                resolve(JSON.stringify(records));
              };
              transaction.onerror = () => resolve("");
            };
          }),
        );
      }
    }
    return values.join("\n");
  });
  expect(persisted).not.toContain(marker);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/request-code-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "请求代码生成器",
  );
});

test("generates a secret QR code locally with SVG and PNG exports", async ({
  page,
}, testInfo) => {
  const marker = "QR_SECRET_29f7_你好";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("private.example"))
      remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/qr-code-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "QR Code Generator",
  );
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  const source = page.getByLabel("UTF-8 text");
  await source.fill(`https://private.example/${marker}`);
  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Error correction level" }),
    "H",
  );
  await page.getByLabel("Margin (modules)").fill("6");
  await page.getByRole("button", { name: "Generate QR code" }).click();

  await expect(page.getByAltText("Generated QR code preview")).toBeVisible();
  await expect(page.getByText(/UTF-8 bytes/u)).toBeVisible();
  expect(remoteRequests).toEqual([]);
  await expect(page.locator('a[href*="private.example"]')).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    const svg = await svgEvent;
    expect(svg.suggestedFilename()).toBe("qr-code.svg");
    const svgStream = await svg.createReadStream();
    const svgChunks: Buffer[] = [];
    for await (const chunk of svgStream) svgChunks.push(Buffer.from(chunk));
    expect(Buffer.concat(svgChunks).toString("utf8")).toContain("<svg");

    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    const png = await pngEvent;
    expect(png.suggestedFilename()).toBe("qr-code.png");
    const pngStream = await png.createReadStream();
    const pngChunks: Buffer[] = [];
    for await (const chunk of pngStream) pngChunks.push(Buffer.from(chunk));
    expect(Buffer.concat(pngChunks).subarray(1, 4).toString("ascii")).toBe(
      "PNG",
    );
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await expect
    .poll(() =>
      page.evaluate(
        (secret) =>
          Object.values({ ...localStorage }).some((value) =>
            String(value).includes(secret),
          ),
        marker,
      ),
    )
    .toBe(false);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/qr-code-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "二维码生成器",
  );
});

test("generates a secret Wi-Fi QR code without persisting credentials", async ({
  page,
}, testInfo) => {
  const marker = "WIFI_SECRET_4a91";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(marker)) remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/wifi-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Wi-Fi QR Generator",
  );
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  await page.getByLabel("Network name (SSID)").fill(`Cafe;${marker}`);
  await page.getByLabel("Wi-Fi password").fill(`p"ass:${marker}`);
  await page.getByRole("checkbox", { name: "Hidden network" }).check();
  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Error correction level" }),
    "H",
  );
  await page.getByRole("button", { name: "Generate Wi-Fi QR code" }).click();

  await expect(
    page.getByAltText("Generated Wi-Fi QR code preview"),
  ).toBeVisible();
  await expect(page.getByText(/payload UTF-8 bytes/u)).toBeVisible();
  expect(remoteRequests).toEqual([]);

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    const svg = await svgEvent;
    expect(svg.suggestedFilename()).toBe("wifi-qr-code.svg");
    const svgStream = await svg.createReadStream();
    const svgChunks: Buffer[] = [];
    for await (const chunk of svgStream) svgChunks.push(Buffer.from(chunk));
    expect(Buffer.concat(svgChunks).toString("utf8")).toContain("<svg");

    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    const png = await pngEvent;
    expect(png.suggestedFilename()).toBe("wifi-qr-code.png");
    const pngStream = await png.createReadStream();
    const pngChunks: Buffer[] = [];
    for await (const chunk of pngStream) pngChunks.push(Buffer.from(chunk));
    expect(Buffer.concat(pngChunks).subarray(1, 4).toString("ascii")).toBe(
      "PNG",
    );
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await expect
    .poll(() =>
      page.evaluate(
        (secret) =>
          Object.values({ ...localStorage }).some((value) =>
            String(value).includes(secret),
          ),
        marker,
      ),
    )
    .toBe(false);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/wifi-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Wi‑Fi 二维码生成器",
  );
});

test("generates a personal contact QR code with opt-in history", async ({
  page,
}, testInfo) => {
  const marker = "CONTACT_PERSONAL_73c2";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(marker)) remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/contact-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Contact QR Generator",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(
    history.getByText("Stored locally in this browser"),
  ).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm history access" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Display name").fill(`Ada ${marker}`);
  await page.getByLabel("Family name").fill("Lovelace");
  await page.getByLabel("Given name").fill("Ada");
  await page.getByLabel("Organization").fill("Analytical Engines");
  await page
    .getByRole("textbox", { name: "Phone", exact: true })
    .fill("+44 20 7946 0958");
  await page
    .getByRole("textbox", { name: "Email", exact: true })
    .fill("ada@example.com");
  await page.getByLabel("Street").fill("12 St James's Square");
  await page.getByLabel("City").fill("London");
  await page.getByLabel("Postal code").fill("SW1Y 4LB");
  await page.getByLabel("Country / region").fill("United Kingdom");
  await page.getByLabel("Website URL").fill("https://example.com/ada");
  await page.getByRole("button", { name: "Generate contact QR code" }).click();

  await expect(
    page.getByAltText("Generated contact QR code preview"),
  ).toBeVisible();
  await expect(page.getByText(/vCard UTF-8 bytes/u)).toBeVisible();
  expect(remoteRequests).toEqual([]);

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    expect((await svgEvent).suggestedFilename()).toBe("contact-qr-code.svg");

    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    expect((await pngEvent).suggestedFilename()).toBe("contact-qr-code.png");
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Display name").fill("Replacement");
  await openToolHistory(page);
  await expect(
    history.getByText(`Ada ${marker}`, { exact: false }),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Display name")).toHaveFieldValue(
    `Ada ${marker}`,
  );
  await expect(
    page.getByAltText("Generated contact QR code preview"),
  ).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/contact-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "联系人二维码生成器",
  );
});

test("generates a personal calendar event QR code with opt-in history", async ({
  page,
}, testInfo) => {
  const marker = "CALENDAR_PERSONAL_91f4";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(marker)) remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/calendar-event-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Calendar Event QR Generator",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(
    history.getByText("Stored locally in this browser"),
  ).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Confirm history access" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Event title").fill(`Architecture ${marker}`);
  await page.getByLabel("Start date and time").fill("2026-07-29T09:30");
  await page.getByLabel("End date and time").fill("2026-07-29T10:45");
  await page.getByLabel("Location").fill("Room 2");
  await page.getByLabel("Description").fill("Review the next release.");
  await page
    .getByLabel("Event URL")
    .fill(`https://example.com/events/${marker}`);
  await page
    .getByRole("button", { name: "Generate calendar event QR code" })
    .click();

  await expect(
    page.getByAltText("Generated calendar event QR code preview"),
  ).toBeVisible();
  await expect(page.getByText(/iCalendar UTF-8 bytes/u)).toBeVisible();
  expect(remoteRequests).toEqual([]);

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    expect((await svgEvent).suggestedFilename()).toBe(
      "calendar-event-qr-code.svg",
    );

    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    expect((await pngEvent).suggestedFilename()).toBe(
      "calendar-event-qr-code.png",
    );
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Event title").fill("Replacement");
  await openToolHistory(page);
  await expect(
    history.getByText(`Architecture ${marker}`, { exact: false }),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Event title")).toHaveFieldValue(
    `Architecture ${marker}`,
  );
  await expect(
    page.getByAltText("Generated calendar event QR code preview"),
  ).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/calendar-event-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "日历事件二维码生成器",
  );
});

test("generates a personal email QR code with opt-in history", async ({
  page,
}, testInfo) => {
  const marker = "EMAIL_PERSONAL_5bd7";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes(marker) ||
      (request.postData() ?? "").includes(marker)
    )
      remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/email-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Email QR Generator",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await expect(
    history.getByText("Stored locally in this browser"),
  ).toBeVisible();
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page
    .getByRole("dialog", { name: "Confirm history access" })
    .getByRole("button", { name: "Enable", exact: true })
    .click();
  await history.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Recipient email").fill("ada@example.com");
  await page.getByLabel("Subject (optional)").fill(`Project ${marker}`);
  await page.getByLabel("Body (optional)").fill("Please review section 2.");
  await page.getByRole("button", { name: "Generate email QR code" }).click();
  await expect(
    page.getByAltText("Generated email QR code preview"),
  ).toBeVisible();
  await expect(page.getByText(/mailto URI UTF-8 bytes/u)).toBeVisible();
  expect(remoteRequests).toEqual([]);

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    expect((await svgEvent).suggestedFilename()).toBe("email-qr-code.svg");
    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    expect((await pngEvent).suggestedFilename()).toBe("email-qr-code.png");
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Subject (optional)").fill("Replacement");
  await openToolHistory(page);
  await expect(
    history.getByText(`ada@example.com`, { exact: false }),
  ).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Subject (optional)")).toHaveFieldValue(
    `Project ${marker}`,
  );
  await expect(
    page.getByAltText("Generated email QR code preview"),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/email-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "邮件二维码生成器",
  );
});

test("generates a normalized personal phone QR code with opt-in history", async ({
  page,
}, testInfo) => {
  const phoneNumber = "+1 (212) 555-0187";
  const normalizedPhoneNumber = "+12125550187";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if ((request.postData() ?? "").includes(normalizedPhoneNumber))
      remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/phone-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Phone QR Generator",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page
    .getByRole("dialog", { name: "Confirm history access" })
    .getByRole("button", { name: "Enable", exact: true })
    .click();
  await history.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Global phone number").fill(phoneNumber);
  await page.getByRole("button", { name: "Generate phone QR code" }).click();
  await expect(
    page.getByAltText("Generated phone QR code preview"),
  ).toBeVisible();
  await expect(page.getByText(normalizedPhoneNumber)).toBeVisible();
  expect(remoteRequests).toEqual([]);

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    expect((await svgEvent).suggestedFilename()).toBe("phone-qr-code.svg");
    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    expect((await pngEvent).suggestedFilename()).toBe("phone-qr-code.png");
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Global phone number").fill("+442079460958");
  await openToolHistory(page);
  await expect(history.getByText(normalizedPhoneNumber)).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Global phone number")).toHaveFieldValue(
    normalizedPhoneNumber,
  );
  await expect(
    page.getByAltText("Generated phone QR code preview"),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/phone-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "电话二维码生成器",
  );
});

test("generates a normalized personal geo QR code with opt-in history", async ({
  page,
}, testInfo) => {
  const marker = "GEO_PERSONAL_4d91";
  const remoteRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes(marker) ||
      (request.postData() ?? "").includes(marker)
    )
      remoteRequests.push(request.url());
  });
  await page.goto("/en/tools/geo-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Geo QR Generator",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await page
    .getByRole("dialog", { name: "Confirm history access" })
    .getByRole("button", { name: "Enable", exact: true })
    .click();
  await history.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Latitude").fill("31.230400");
  await page.getByLabel("Longitude").fill("121.473700");
  await page.getByLabel("Location label (optional)").fill(marker);
  await page.getByRole("button", { name: "Generate geo QR code" }).click();
  await expect(
    page.getByAltText("Generated geo QR code preview"),
  ).toBeVisible();
  await expect(page.getByText("31.2304, 121.4737")).toBeVisible();
  expect(remoteRequests).toEqual([]);

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    expect((await svgEvent).suggestedFilename()).toBe("geo-qr-code.svg");
    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    expect((await pngEvent).suggestedFilename()).toBe("geo-qr-code.png");
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expectWorkspaceSections(workspace);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Location label (optional)").fill("Replacement");
  await openToolHistory(page);
  await expect(history.getByText(marker, { exact: false })).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Latitude")).toHaveFieldValue("31.2304");
  await expect(page.getByLabel("Longitude")).toHaveFieldValue("121.4737");
  await expect(page.getByLabel("Location label (optional)")).toHaveFieldValue(
    marker,
  );
  await expect(
    page.getByAltText("Generated geo QR code preview"),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/geo-qr-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "位置二维码生成器",
  );
});

test("keeps communication and location QR data off the network and out of storage by default", async ({
  page,
}) => {
  const emailMarker = "QR_EMAIL_DEFAULT_8a2c";
  const phoneMarker = "+12025550199";
  const geoMarker = "QR_GEO_DEFAULT_3f7d";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(`${request.url()} ${request.postData() ?? ""}`);
  });

  await page.goto("/en/tools/email-qr-generator");
  await page.getByLabel("Recipient email").fill("private@example.com");
  await page.getByLabel("Subject (optional)").fill(emailMarker);
  await page.getByRole("button", { name: "Generate email QR code" }).click();
  await expect(
    page.getByAltText("Generated email QR code preview"),
  ).toBeVisible();

  await page.goto("/en/tools/phone-qr-generator");
  await page.getByLabel("Global phone number").fill(phoneMarker);
  await page.getByRole("button", { name: "Generate phone QR code" }).click();
  await expect(
    page.getByAltText("Generated phone QR code preview"),
  ).toBeVisible();

  await page.goto("/en/tools/geo-qr-generator");
  await page.getByLabel("Latitude").fill("31.2304");
  await page.getByLabel("Longitude").fill("121.4737");
  await page.getByLabel("Location label (optional)").fill(geoMarker);
  await page.getByRole("button", { name: "Generate geo QR code" }).click();
  await expect(
    page.getByAltText("Generated geo QR code preview"),
  ).toBeVisible();

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(emailMarker);
  expect(externalized).not.toContain(phoneMarker);
  expect(externalized).not.toContain(geoMarker);
});

test("generates local linear barcodes with memory-only workspace boundaries", async ({
  page,
}, testInfo) => {
  const marker = "BARCODE-PRIVATE-8A2C";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(`${request.url()} ${request.postData() ?? ""}`);
  });
  await page.goto("/en/tools/linear-barcode-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Linear Barcode Generator",
  );
  await page.getByLabel("Barcode value").fill(marker);
  await page.getByRole("button", { name: "Generate linear barcode" }).click();
  await expect(
    page.getByAltText("Generated linear barcode preview"),
  ).toBeVisible();
  await expect(page.getByTestId("linear-barcode-result")).toContainText(
    "Code 128",
  );

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    expect((await svgEvent).suggestedFilename()).toBe("linear-barcode.svg");
    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    expect((await pngEvent).suggestedFilename()).toBe("linear-barcode.png");
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(workspace.getByText("Safe presets")).toHaveCount(0);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/linear-barcode-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "线性条码生成器",
  );
});

test("generates and validates local retail barcode check digits", async ({
  page,
}, testInfo) => {
  const marker = "400638133393";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(`${request.url()} ${request.postData() ?? ""}`);
  });
  await page.goto("/en/tools/retail-barcode-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Retail Barcode Generator",
  );
  await page.getByLabel("Retail digits").fill(marker);
  await page.getByRole("button", { name: "Generate retail barcode" }).click();
  await expect(
    page.getByAltText("Generated retail barcode preview"),
  ).toBeVisible();
  await expect(page.getByText("4006381333931")).toBeVisible();
  await expect(page.getByText("Calculated")).toBeVisible();

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    expect((await svgEvent).suggestedFilename()).toBe("retail-barcode.svg");
    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    expect((await pngEvent).suggestedFilename()).toBe("retail-barcode.png");
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(workspace.getByText("Safe presets")).toHaveCount(0);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/retail-barcode-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "零售条码生成器",
  );
});

test("generates local matrix barcodes with Unicode memory-only content", async ({
  page,
}, testInfo) => {
  const marker = "MATRIX_PRIVATE_8A2C_上海";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(`${request.url()} ${request.postData() ?? ""}`);
  });
  await page.goto("/en/tools/matrix-barcode-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Matrix Barcode Generator",
  );
  await page.getByLabel("Barcode text").fill(`${marker}\nline 2`);
  await page.getByRole("button", { name: "Generate matrix barcode" }).click();
  await expect(
    page.getByAltText("Generated matrix barcode preview"),
  ).toBeVisible();
  await expect(page.getByTestId("matrix-barcode-result")).toContainText(
    "Data Matrix",
  );

  if (testInfo.project.name === "chromium") {
    const svgEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    expect((await svgEvent).suggestedFilename()).toBe("matrix-barcode.svg");
    const pngEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    expect((await pngEvent).suggestedFilename()).toBe("matrix-barcode.png");
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(workspace.getByText("Safe presets")).toHaveCount(0);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Close" }).click();

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/matrix-barcode-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "矩阵条码生成器",
  );
});

test("converts colors locally with alpha, strict gamut errors, exports, history, and localization", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/color-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Color Converter",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  const enableHistory = history.getByRole("button", {
    name: "Enable history for this tool",
  });
  if (await enableHistory.isVisible().catch(() => false)) {
    await enableHistory.click();
    const confirmEnable = page.getByRole("button", {
      name: "Enable",
      exact: true,
    });
    if (await confirmEnable.isVisible().catch(() => false))
      await confirmEnable.click();
  }
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("HEX").fill("#336699");
  await page.getByLabel("Alpha (0–1)").fill("0.5");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.getByLabel("HEX Conversion result")).toHaveFieldValue(
    "#33669980",
  );
  await expect(page.getByLabel("RGB Conversion result")).toHaveFieldValue(
    "rgb(51 102 153 / 0.5)",
  );
  await expect(page.getByTestId("color-preview")).toBeVisible();

  await page.getByRole("button", { name: "Copy CSS" }).click();
  await expect(page.getByText("Copied to clipboard")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "--color-hex: #33669980",
  );

  if (testInfo.project.name === "chromium") {
    const cssEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSS" }).click();
    expect((await cssEvent).suggestedFilename()).toBe("color-conversion.css");
    const jsonEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await jsonEvent).suggestedFilename()).toBe("color-conversion.json");
  }

  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Input color model" }),
    "OKLCH",
  );
  await page.getByLabel("L (0–1)").fill("0.7");
  await page.getByLabel("C (≥ 0)").fill("0.5");
  await page.getByLabel("H (0–360°)").fill("30");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByText(/outside the sRGB gamut; no clipping/u),
  ).toBeVisible();
  await expect(page.getByTestId("color-preview")).toHaveCount(0);

  await openToolHistory(page);
  await expect(history.getByText("#33669980", { exact: false })).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Input color model")).toContainText("HEX");
  await expect(page.getByLabel("HEX Conversion result")).toHaveFieldValue(
    "#33669980",
  );

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("颜色转换");
  await page.getByRole("option", { name: /颜色转换器/u }).click();
  await expect(page).toHaveURL("/zh/tools/color-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "颜色转换器",
  );
});

test("checks WCAG contrast with alpha, exports, history, and localization", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/contrast-checker");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Contrast Checker",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  const enableHistory = history.getByRole("button", {
    name: "Enable history for this tool",
  });
  if (await enableHistory.isVisible().catch(() => false)) {
    await enableHistory.click();
    const confirmEnable = page.getByRole("button", {
      name: "Enable",
      exact: true,
    });
    if (await confirmEnable.isVisible().catch(() => false))
      await confirmEnable.click();
  }
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Foreground HEX").fill("#000000");
  await page.getByLabel("Foreground Alpha (0–1)").fill("0.5");
  await page.getByLabel("Background HEX (opaque)").fill("#FFFFFF");
  await page.getByRole("button", { name: "Check contrast" }).click();
  await expect(page.getByTestId("contrast-ratio")).toHaveText("3.98:1");
  await expect(page.getByText("Composited foreground: #808080")).toBeVisible();
  await expect(page.getByTestId("contrast-preview")).toBeVisible();

  await page.getByRole("button", { name: "Copy JSON" }).click();
  await expect(page.getByText("Copied to clipboard")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    '"contrastRatio": 3.98',
  );

  if (testInfo.project.name === "chromium") {
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await downloadEvent).suggestedFilename()).toBe(
      "contrast-report.json",
    );
  }

  await openToolHistory(page);
  await expect(history.getByText("3.98:1", { exact: false })).toBeVisible();
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByTestId("contrast-ratio")).toHaveText("3.98:1");

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("颜色对比度");
  await page.getByRole("option", { name: /对比度检查器/u }).click();
  await expect(page).toHaveURL("/zh/tools/contrast-checker");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "对比度检查器",
  );
});

test("generates grouped color palettes with gamut mapping, exports, history, and localization", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/color-palette-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Color Palette Generator",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  const enableHistory = history.getByRole("button", {
    name: "Enable history for this tool",
  });
  if (await enableHistory.isVisible().catch(() => false)) {
    await enableHistory.click();
    const confirmEnable = page.getByRole("button", {
      name: "Enable",
      exact: true,
    });
    if (await confirmEnable.isVisible().catch(() => false))
      await confirmEnable.click();
  }
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Seed HEX (opaque)").fill("#FF0000");
  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Palette scheme" }),
    "Triadic",
  );
  await page.getByLabel("Steps per group (3–12)").fill("3");
  await page.getByRole("button", { name: "Generate palette" }).click();

  const swatches = page.getByRole("button", { name: /^Copy color/u });
  await expect(swatches).toHaveCount(9);
  await expect(page.getByText("Triad two (+120°)")).toBeVisible();
  await expect(page.getByTestId("gamut-summary")).toContainText(
    "mapped into the sRGB gamut",
  );

  await swatches.first().click();
  await expect(page.getByText("Copied to clipboard")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/^#[\dA-F]{6}$/u);
  await page.getByRole("button", { name: "Copy CSS" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("--palette-base-1:");

  if (testInfo.project.name === "chromium") {
    const cssEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSS" }).click();
    expect((await cssEvent).suggestedFilename()).toBe("color-palette.css");
    const jsonEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await jsonEvent).suggestedFilename()).toBe("color-palette.json");
  }

  await openToolHistory(page);
  await expect(
    history.getByText("#FF0000 · 9", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Seed HEX (opaque)").fill("#000000");
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Seed HEX (opaque)")).toHaveFieldValue(
    "#FF0000",
  );
  await expect(swatches).toHaveCount(9);

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("调色板生成");
  await page.getByRole("option", { name: /调色板生成器/u }).click();
  await expect(page).toHaveURL("/zh/tools/color-palette-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "调色板生成器",
  );
});

test("builds stable CSS gradients with hard edges, exports, history, and localization", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/css-gradient-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "CSS Gradient Generator",
  );

  await openToolHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  const enableHistory = history.getByRole("button", {
    name: "Enable history for this tool",
  });
  if (await enableHistory.isVisible().catch(() => false)) {
    await enableHistory.click();
    const confirmEnable = page.getByRole("button", {
      name: "Enable",
      exact: true,
    });
    if (await confirmEnable.isVisible().catch(() => false))
      await confirmEnable.click();
  }
  await page.getByRole("button", { name: "Close" }).click();

  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Gradient type" }),
    "Radial",
  );
  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Radial shape" }),
    "Ellipse",
  );
  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Radial position" }),
    "Top right",
  );
  await page.getByLabel("Stop 2 Position (%)").fill("50");
  await page.getByLabel("Stop 3 Position (%)").fill("50");
  await page.getByRole("button", { name: "Generate gradient" }).click();

  await expect(page.getByTestId("gradient-preview")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "CSS gradient" }),
  ).toHaveFieldValue(/radial-gradient\(ellipse at top right.*50%.*50%/u);
  await expect(
    page.getByTestId("normalized-stops").getByText("Source stop 2"),
  ).toBeVisible();
  await expect(
    page.getByTestId("normalized-stops").getByText("Source stop 3"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Copy CSS" }).click();
  await expect(page.getByText("Copied to clipboard")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("radial-gradient(ellipse at top right");

  if (testInfo.project.name === "chromium") {
    const cssEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSS" }).click();
    expect((await cssEvent).suggestedFilename()).toBe("css-gradient.css");
    const jsonEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await jsonEvent).suggestedFilename()).toBe("css-gradient.json");
  }

  await openToolHistory(page);
  await expect(
    history.getByText("radial · 3 stops", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await chooseSelectOption(
    page,
    page.getByRole("combobox", { name: "Gradient type" }),
    "Linear",
  );
  await openToolHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(page.getByLabel("Gradient type")).toContainText("Radial");
  await expect(page.getByTestId("gradient-preview")).toBeVisible();

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Close" }).click();

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("线性渐变");
  await page.getByRole("option", { name: /CSS 渐变生成器/u }).click();
  await expect(page).toHaveURL("/zh/tools/css-gradient-generator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "CSS 渐变生成器",
  );
});

test("inspects only a file header and reports conflicting type claims", async ({
  page,
  context,
}, testInfo) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/file-type-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "File Type Inspector",
  );
  await page.getByLabel("Choose file").setInputFiles({
    name: "private-client.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  });
  await page.getByRole("button", { name: "Inspect file type" }).click();
  await expect(page.getByText("Claims conflict")).toBeVisible();
  await expect(page.getByText("PNG image")).toBeVisible();
  await expect(
    page.getByText(
      "The extension or browser MIME conflicts with Magic Number.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy JSON report" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toContain("private-client");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await download).suggestedFilename()).toBe("file-type-report.json");
  }

  await chooseSelectOption(page, page.getByLabel("Input type"), "File batch");
  await page.getByLabel("Choose file type batch").setInputFiles([
    {
      name: "matched.png",
      mimeType: "image/png",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
    {
      name: "private-conflict.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
    {
      name: "private-unknown.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("PRIVATE_FILE_TYPE_BATCH_91"),
    },
  ]);
  await page.getByRole("button", { name: "Inspect file type batch" }).click();
  await expect(
    page.getByText("3 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(page.getByText("1 claim conflict")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download manifest" }),
  ).toBeEnabled();
  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy manifest" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain("private-conflict.jpg");
    const manifestDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download manifest" }).click();
    expect((await manifestDownload).suggestedFilename()).toBe(
      "it-tools-file-type-batch.json",
    );
  }
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain("PRIVATE_FILE_TYPE_BATCH_91");
  expect(externalized).not.toContain("private-conflict.jpg");

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("魔数");
  await page.getByRole("option", { name: /文件类型检查器/u }).click();
  await expect(page).toHaveURL("/zh/tools/file-type-inspector");
});

test("inspects UTF-16LE BOM encoding without persisting preview text", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const text = "Hello 世界";
  const encoded = Buffer.alloc(2 + text.length * 2);
  encoded.set([0xff, 0xfe]);
  for (let index = 0; index < text.length; index += 1)
    encoded.writeUInt16LE(text.charCodeAt(index), 2 + index * 2);

  await page.goto("/en/tools/text-encoding-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Text Encoding Inspector",
  );
  await page.getByLabel("Choose file").setInputFiles({
    name: "private-client.txt",
    mimeType: "text/plain",
    buffer: encoded,
  });
  await page.getByRole("button", { name: "Inspect text encoding" }).click();
  await expect(page.getByText("BOM evidence").first()).toBeVisible();
  await expect(page.getByLabel("Read-only preview")).toHaveFieldValue(text);
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy JSON report" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toContain(text);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await download).suggestedFilename()).toBe(
      "text-encoding-report.json",
    );
  }
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("乱码");
  await page.getByRole("option", { name: /文本编码检查器/u }).click();
  await expect(page).toHaveURL("/zh/tools/text-encoding-inspector");
});

test("pages through a file with stable Hex and ASCII addresses", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const bytes = Buffer.from(
    Array.from({ length: 600 }, (_, index) => index % 256),
  );

  await page.goto("/en/tools/hex-viewer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Hex Viewer",
  );
  await page.getByLabel("Choose file").setInputFiles({
    name: "private-client.bin",
    mimeType: "application/octet-stream",
    buffer: bytes,
  });
  await page.getByRole("button", { name: "View page" }).click();
  await expect(page.getByText("00000000")).toBeVisible();
  await expect(page.getByTestId("hex-row").first()).toContainText(
    "00 01 02 03 04 05 06 07 08 09 0A 0B 0C 0D 0E 0F",
  );

  const offset = page.getByLabel("Start offset (decimal or 0x Hex)");
  await offset.fill("0x11");
  await page.getByRole("button", { name: "View page" }).click();
  await expect(page.getByText("00000011")).toBeVisible();
  await page.getByRole("button", { name: "Last page" }).click();
  await expect(page.getByText("00000158")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next page" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy current page" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toContain("private-client");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download current page" }).click();
    expect((await download).suggestedFilename()).toBe("hex-page.txt");
  }
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("十六进制转储");
  await page.getByRole("option", { name: /十六进制查看器/u }).click();
  await expect(page).toHaveURL("/zh/tools/hex-viewer");
});

test("lists Gzip metadata without extracting archive content", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const gzip = Buffer.concat([
    Buffer.from([0x1f, 0x8b, 8, 8, 0, 0, 0, 0, 0, 3]),
    Buffer.from("notes.txt\0"),
    Buffer.from([1, 2, 3]),
    Buffer.from([0, 0, 0, 0, 12, 0, 0, 0]),
  ]);

  await page.goto("/en/tools/archive-inspector");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Archive Inspector",
  );
  await page.getByLabel("Choose archive").setInputFiles({
    name: "private-client.gz",
    mimeType: "application/gzip",
    buffer: gzip,
  });
  await page.getByRole("button", { name: "Inspect archive" }).click();
  await expect(page.getByText("notes.txt")).toBeVisible();
  await expect(page.getByText("gzip", { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy JSON report" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toContain("private-client");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await download).suggestedFilename()).toBe("archive-report.json");
  }
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("压缩包浏览");
  await page.getByRole("option", { name: /归档检查器/u }).click();
  await expect(page).toHaveURL("/zh/tools/archive-inspector");
});

test("creates a deterministic local archive without persistence", async ({
  page,
}, testInfo) => {
  const marker = "BROWSER_PRIVATE_ARCHIVE_CREATE_4d21";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  await page.goto("/en/tools/archive-creator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Archive Creator",
  );
  await page.getByLabel("Add files").setInputFiles([
    {
      name: "private-marker.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(marker),
    },
    {
      name: "readme.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("safe readme"),
    },
  ]);
  await page.getByLabel("Archive path: private-marker.txt").fill("data.txt");
  await page.getByLabel("Archive path: readme.txt").fill("docs/readme.txt");
  await page.getByRole("button", { name: "Create archive" }).click();
  await expect(page.getByText("archive.zip")).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("2 files")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download archive" }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toBe("archive.zip");
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    const extracted = unzipSync(Buffer.concat(chunks));
    expect(Object.keys(extracted)).toEqual(["data.txt", "docs/readme.txt"]);
    expect(Buffer.from(extracted["data.txt"]!).toString("utf8")).toBe(marker);
    expect(Buffer.from(extracted["docs/readme.txt"]!).toString("utf8")).toBe(
      "safe readme",
    );
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(workspace).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);

  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/archive-creator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "归档创建器",
  );
});

test("selectively extracts a validated local archive entry without persistence", async ({
  page,
}, testInfo) => {
  const marker = "BROWSER_PRIVATE_ARCHIVE_EXTRACT_a931";
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    ),
  );
  const archive = zipSync(
    {
      "docs/data.txt": Buffer.from(marker),
      "safe.txt": Buffer.from("safe value"),
    },
    { level: 6 },
  );
  await page.goto("/en/tools/archive-entry-extractor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Archive Entry Extractor",
  );
  await page.getByLabel("Choose archive").setInputFiles({
    name: "private-input.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(archive),
  });
  await page.getByRole("button", { name: "List extractable files" }).click();
  const entries = page.getByRole("region", {
    name: "Extractable regular files",
  });
  await expect(entries).toContainText("docs/data.txt", { timeout: 15_000 });
  await expect(entries).toContainText("safe.txt");
  await page.getByLabel(/docs\/data\.txt/u).click();
  await page.getByRole("button", { name: "Extract selected file" }).click();
  const result = page.getByTestId("archive-extraction-result");
  await expect(result).toContainText("extracted-entry.bin", {
    timeout: 15_000,
  });
  await expect(result).toContainText("docs/data.txt");
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download extracted file" }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toBe("extracted-entry.bin");
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks).toString("utf8")).toBe(marker);
  }

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    workspace.getByText("Safe presets", { exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(workspace).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL("/zh/tools/archive-entry-extractor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "归档条目提取器",
  );
});

test("counts OpenAI plain-text tokens without persisting the prompt", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const privatePrompt = "hello world PRIVATE_PROMPT_7c93";

  await page.goto("/en/tools/llm-tokenizer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "LLM Tokenizer",
  );
  await chooseSelectOption(
    page,
    page.getByLabel("OpenAI model"),
    "GPT-5.6 Luna",
  );
  await page.getByLabel("Text to count").fill(privatePrompt);
  await page.getByRole("button", { name: "Count tokens" }).click();

  await expect(
    page.getByText("Tokens", { exact: true }).locator(".."),
  ).toContainText("9");
  await expect(page.getByText("GPT-5.6 Luna").last()).toBeVisible();
  await expect(page.getByText("o200k_base", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy JSON report" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toContain("PRIVATE_PROMPT");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download JSON" }).click();
    expect((await download).suggestedFilename()).toBe("llm-token-report.json");
  }

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("Token 计数");
  await page.getByRole("option", { name: /LLM Tokenizer/u }).click();
  await expect(page).toHaveURL("/zh/tools/llm-tokenizer");
});

test("compares prompt versions with a content-free report", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "PRIVATE_PROMPT_DIFF_7c93";

  await page.goto("/en/tools/prompt-diff");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Prompt Diff",
  );
  await page
    .getByLabel("Original prompt")
    .fill(`System: answer briefly.\n${marker}\nFormat: JSON.\n`);
  await page
    .getByLabel("Revised prompt")
    .fill(`System: answer very briefly.\n${marker}\nFormat: valid JSON.\n`);
  await page.getByRole("button", { name: "Compare prompts" }).click();

  const diffRegion = page.getByRole("region", {
    name: "Focusable prompt difference",
  });
  await expect(
    diffRegion.getByText("System: answer very briefly.", { exact: true }),
  ).toBeVisible();
  await expect(diffRegion).toHaveAttribute("tabindex", "0");
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy redacted report" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toContain(marker);
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download redacted report" })
      .click();
    expect((await download).suggestedFilename()).toBe(
      "prompt-diff-report.json",
    );
  }

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("提示词比较");
  await page.getByRole("option", { name: /Prompt Diff/u }).click();
  await expect(page).toHaveURL("/zh/tools/prompt-diff");
});

test("renders prompt variables with a content-free report", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "PRIVATE_TEMPLATE_VALUE_7c93";

  await page.goto("/en/tools/prompt-variable-template");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Prompt Variable Template",
  );
  await page
    .getByLabel("Prompt template")
    .fill("Return {{format}} for {{task}}.");
  await page.getByRole("button", { name: "Remove variable 3" }).click();
  await page.getByRole("button", { name: "Remove variable 2" }).click();
  await page.getByRole("button", { name: "Remove variable 1" }).click();
  await page.getByLabel("Variable name 1").fill("format");
  await page.getByLabel("Variable value 1").fill("valid JSON");
  await page.getByRole("button", { name: "Add variable" }).click();
  await page.getByLabel("Variable name 2").fill("task");
  await page.getByLabel("Variable value 2").fill(marker);
  await page.getByRole("button", { name: "Render prompt" }).click();

  const rendered = page.getByRole("region", { name: "Rendered prompt" });
  await expect(rendered).toContainText(`Return valid JSON for ${marker}.`);
  await expect(rendered).toHaveAttribute("tabindex", "0");
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy redacted report" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toContain(marker);
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download redacted report" })
      .click();
    expect((await download).suggestedFilename()).toBe(
      "prompt-variable-template-report.json",
    );
  }

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("变量替换");
  await page.getByRole("option", { name: /Prompt 变量模板/u }).click();
  await expect(page).toHaveURL("/zh/tools/prompt-variable-template");
});

test("generates strict OpenAI Responses definitions without executing them", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const marker = "PRIVATE_TOOL_DESCRIPTION_7c93";

  await page.goto("/en/tools/openai-definition");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Structured Output & Tool Calling",
  );
  await chooseSelectOption(
    page,
    page.getByLabel("Definition mode"),
    "Function tool",
  );
  await page.getByLabel("Name").fill("get_weather");
  await page.getByLabel("Description").fill(marker);
  await page
    .getByRole("button", { name: "Generate strict definition" })
    .click();

  const definition = page.getByRole("region", { name: "OpenAI definition" });
  await expect(definition).toContainText('"tools"');
  await expect(definition).toContainText('"parameters"');
  await expect(definition).toContainText('"strict": true');
  await expect(definition).toHaveAttribute("tabindex", "0");
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy redacted report" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .not.toContain(marker);
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Download redacted report" })
      .click();
    expect((await download).suggestedFilename()).toBe(
      "openai-definition-report.json",
    );
  }

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("结构化输出");
  await page
    .getByRole("option", { name: /结构化输出与 Tool Calling/u })
    .click();
  await expect(page).toHaveURL("/zh/tools/openai-definition");
});

test("compares versioned OpenAI token costs without accepting prompts", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  await page.goto("/en/tools/token-cost-estimator");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Token Cost Estimator",
  );
  await page.getByLabel("Uncached input tokens").fill("100000");
  await page.getByLabel("Cached-read tokens").fill("100000");
  await page.getByLabel("Cache-write tokens").fill("72001");
  await page.getByLabel("Output tokens").fill("1000");
  await page.getByRole("button", { name: "Estimate cost" }).click();

  const estimates = page.getByRole("region", { name: "Cost estimates" });
  await expect(estimates.getByText("GPT-5.6 Sol")).toBeVisible();
  await expect(estimates.getByText("GPT-5.6 Terra")).toBeVisible();
  await expect(estimates.getByText("GPT-5.6 Luna")).toBeVisible();
  await expect(estimates.getByText("Long-context rate")).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "Open execution history" }),
  ).toHaveCount(0);

  if (testInfo.project.name === "chromium") {
    await page.getByRole("button", { name: "Copy JSON" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain('"businessContentIncluded": false');
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSV" }).click();
    expect((await download).suggestedFilename()).toBe(
      "token-cost-estimate.csv",
    );
  }

  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);

  await page.goto("/zh");
  await page.getByRole("button", { name: "搜索工具" }).click();
  await page.getByRole("combobox").fill("Token 价格");
  await page.getByRole("option", { name: /Token 成本估算器/u }).click();
  await expect(page).toHaveURL("/zh/tools/token-cost-estimator");
});

test("compares private and shared Cache-Control policy", async ({ page }) => {
  await page.goto("/en/tools/cache-control-analyzer");
  await page
    .getByLabel("HTTP fields containing Cache-Control")
    .fill("Cache-Control: private, max-age=60, s-maxage=120");
  await page.getByRole("button", { name: "Analyze" }).click();

  await expect(page.getByText("60 seconds")).toBeVisible();
  await expect(page.getByText("120 seconds")).toBeVisible();
  await expect(
    page.getByText("private prevents shared-cache storage"),
  ).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await downloadEvent).suggestedFilename()).toBe(
    "cache-control-analysis.txt",
  );
});

test("evaluates credentialed CORS preflight and response access", async ({
  page,
}) => {
  await page.goto("/en/tools/cors-analyzer");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();

  await expect(
    page.getByText("The modeled CORS checks allow script access."),
  ).toBeVisible();
  await expect(
    page.locator("p").getByText("content-type, x-request-id", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("p").getByText(/x-trace-id/u)).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await downloadEvent).suggestedFilename()).toBe("cors-analysis.txt");
});
