import { getFieldValue, expect, test, type Page } from "./fixtures";

async function openExecutionHistory(page: Page) {
  const button = page.getByRole("button", { name: "Open execution history" });
  if (!(await button.isVisible())) {
    await page.getByRole("button", { name: "More actions" }).click();
  }
  await button.click();
}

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
  expect(`${requests.join("\n")} ${stored}`).not.toContain(marker);
  await page.getByRole("button", { name: "Clear content" }).click();
  await expect(
    page.getByRole("textbox", { name: "Text to recognize" }),
  ).toHaveFieldValue("");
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

test("imports a local structured file without network or persistent storage", async ({
  page,
}, testInfo) => {
  const marker = "LOCAL_JSON_FILE_PRIVATE_42";
  const fileName = "private-source-42.json";
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requests.push(request.postData() ?? "");
  });
  await page.goto("/en/tools/json-formatter");
  if (testInfo.project.name === "chromium") {
    await page
      .getByRole("button", { name: "Open continuous workspace" })
      .click();
    const workspace = page.getByRole("dialog", {
      name: "Continuous workspace",
    });
    await workspace.getByRole("tab", { name: "Draft" }).click();
    await workspace.getByRole("button", { name: "Enable drafts" }).click();
    await workspace.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Open execution history" }).click();
    await page
      .getByRole("button", { name: "Enable history for this tool" })
      .click();
    await page.keyboard.press("Escape");
  }
  await page.getByLabel("Choose file · JSON").setInputFiles({
    name: fileName,
    mimeType: "application/json",
    buffer: Buffer.from(`{"value":"${marker}"}`),
  });
  await expect(page.getByRole("textbox", { name: /Input/u })).toContainText(
    marker,
  );
  if (testInfo.project.name === "chromium") {
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Format", exact: true }).click();
    await expect(page.getByRole("textbox", { name: /Output/u })).toContainText(
      marker,
    );
  }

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
  expect(`${requests.join("\n")} ${stored}`).not.toContain(marker);
  expect(stored).not.toContain(fileName);

  if (testInfo.project.name === "mobile") {
    await expect(page.getByText(/current page memory only/)).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("confirms a dropped file before replacing structured input", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium");
  await page.goto("/en/tools/json-formatter");
  const input = page.getByRole("textbox", { name: /Input/u });
  const dropZone = page.getByTestId("json-file-drop-zone");
  await input.fill('{"keep":true}');

  async function dropReplacement() {
    await dropZone.evaluate((element) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File(['{"dropped":true}'], "dropped.json", {
          type: "application/json",
        }),
      );
      element.dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          dataTransfer: transfer,
        }),
      );
    });
  }

  await dropReplacement();
  await expect(
    page.getByRole("dialog", { name: "Replace the current input?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(input).toContainText('"keep":true');

  await dropReplacement();
  await page.getByRole("button", { name: "Replace input" }).click();
  await expect(input).toContainText('"dropped":true');
});

test("imports strict UTF-8 files into explicit text fields", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/code-formatter");
  await page.getByLabel("Upload code file").setInputFiles({
    name: "private.jsx",
    mimeType: "text/javascript",
    buffer: Buffer.from('const privateMarker="CODE_FILE_42"'),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “Code input”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(page.getByRole("textbox", { name: /Input/u })).toContainText(
    "CODE_FILE_42",
  );

  await page.goto("/en/tools/markdown-workbench");
  await page.getByLabel("Upload Markdown file").setInputFiles({
    name: "private.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("# MARKDOWN_FILE_42"),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “Markdown input”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(
    page.getByRole("textbox", { name: /Markdown · private.md/u }),
  ).toContainText("MARKDOWN_FILE_42");

  await page.goto("/en/tools/text-diff");
  const left = page.getByLabel("Original");
  const right = page.getByLabel("Changed");
  const leftBefore = await getFieldValue(left);
  const rightBefore = await getFieldValue(right);
  const rightFile = {
    name: "changed.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("TEXT_DIFF_FILE_42"),
  };
  await page.getByLabel("right upload").setInputFiles(rightFile);
  await expect(
    page.getByRole("dialog", { name: "Replace “Changed text”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(right).toHaveFieldValue(rightBefore);
  await page.getByLabel("right upload").setInputFiles(rightFile);
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(left).toHaveFieldValue(leftBefore);
  await expect(right).toHaveFieldValue("TEXT_DIFF_FILE_42");

  await page.goto("/en/tools/merge-conflict-resolver");
  await page.getByLabel("Upload conflicted file").setInputFiles({
    name: "conflicted.ts",
    mimeType: "text/typescript",
    buffer: Buffer.from("MERGE_FILE_42"),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “Conflicted text”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(page.getByLabel("Conflicted text")).toHaveFieldValue(
    "MERGE_FILE_42",
  );

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("imports shared text files without implicit persistence", async ({
  page,
}, testInfo) => {
  const marker = "SHARED_TEXT_FILE_PRIVATE_42";
  await page.goto("/en/tools/text-case-converter");
  if (testInfo.project.name === "chromium") {
    await page
      .getByRole("button", { name: "Open continuous workspace" })
      .click();
    const workspace = page.getByRole("dialog", {
      name: "Continuous workspace",
    });
    await workspace.getByRole("tab", { name: "Draft" }).click();
    await workspace.getByRole("button", { name: "Enable drafts" }).click();
    await workspace.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Open execution history" }).click();
    await page
      .getByRole("button", { name: "Enable history for this tool" })
      .click();
    await page.keyboard.press("Escape");
  }

  const picker = page.getByLabel("Upload text file");
  const textFile = {
    name: "private.log",
    mimeType: "text/plain",
    buffer: Buffer.from(marker),
  };
  const input = page.getByRole("textbox", { name: "Input" });
  const initial = await getFieldValue(input);
  await picker.setInputFiles(textFile);
  await expect(
    page.getByRole("dialog", { name: "Replace “Input”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(input).toHaveFieldValue(initial);
  await picker.setInputFiles(textFile);
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(input).toHaveFieldValue(marker);
  await expect(
    page.getByRole("textbox", { name: "Title Case" }),
  ).toHaveFieldValue("Shared_Text_File_Private_42");
  if (testInfo.project.name === "chromium") {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download" }).click();
    await download;
    await page.waitForTimeout(800);
  }

  await page.goto("/en/tools/line-processor");
  await page.getByLabel("Upload text file").setInputFiles({
    name: "lines.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("line2\nline1\n"),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(
    page.getByRole("textbox", { name: "Sort lines" }),
  ).toHaveFieldValue("line1\nline2\n");

  await page.goto("/en/tools/text-statistics");
  await page.getByLabel("Upload text file").setInputFiles({
    name: "stats.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("name,value\nAda,42"),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(page.getByRole("textbox", { name: "Input" })).toHaveFieldValue(
    "name,value\nAda,42",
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
  expect(stored).not.toContain(marker);

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("imports custom text files without implicit persistence", async ({
  page,
}, testInfo) => {
  const marker = "CUSTOM_TEXT_FILE_PRIVATE_42";
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });

  async function enablePersistence() {
    if (testInfo.project.name !== "chromium") return;
    await page
      .getByRole("button", { name: "Open continuous workspace" })
      .click();
    const workspace = page.getByRole("dialog", {
      name: "Continuous workspace",
    });
    await workspace.getByRole("tab", { name: "Draft" }).click();
    await workspace.getByRole("button", { name: "Enable drafts" }).click();
    await workspace.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Open execution history" }).click();
    await page
      .getByRole("button", { name: "Enable history for this tool" })
      .click();
    await page.keyboard.press("Escape");
  }

  async function importFile(
    targetLabel: string,
    file: { name: string; mimeType: string; buffer: Buffer },
  ) {
    await page.getByLabel("Upload text file").setInputFiles(file);
    await expect(
      page.getByRole("dialog", { name: `Replace “${targetLabel}”?` }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Replace field" }).click();
  }

  await page.goto("/en/tools/regex-tester");
  await enablePersistence();
  await importFile("Test text", {
    name: "regex.log",
    mimeType: "text/plain",
    buffer: Buffer.from(`${marker} ada@example.com`),
  });
  await page.getByRole("button", { name: "Run regex" }).click();
  await expect(page.getByLabel("Replacement preview")).toContainText(marker);

  await page.goto("/en/tools/text-escape");
  await enablePersistence();
  await importFile("Input", {
    name: "escape.html",
    mimeType: "text/html",
    buffer: Buffer.from(`<p>${marker}&</p>`),
  });
  await page.getByRole("button", { name: "Escape", exact: true }).click();
  await expect(page.getByLabel("Output")).toContainText(marker);

  await page.goto("/en/tools/text-generator");
  await enablePersistence();
  await importFile("Input", {
    name: "generator.ts",
    mimeType: "video/mp2t",
    buffer: Buffer.from(marker),
  });
  await page.getByRole("button", { name: "Generate" }).click();
  await expect(page.getByLabel("Generated output")).toContainText(
    "custom-text-file-private-42",
  );

  await page.goto("/en/tools/url-encoder");
  await enablePersistence();
  await importFile("Input", {
    name: "query.uri",
    mimeType: "text/uri-list",
    buffer: Buffer.from(`?secret=${marker}`),
  });
  await page.getByRole("button", { name: "Query string" }).click();
  await page.getByRole("button", { name: "Parse" }).click();
  await expect(page.getByLabel("Value 1")).toHaveFieldValue(marker);
  await page.getByRole("button", { name: "Build" }).click();
  await expect(page.getByLabel("Output")).toContainText(marker);

  if (testInfo.project.name === "chromium") await page.waitForTimeout(800);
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
  expect(`${requestBodies.join("\n")} ${stored}`).not.toContain(marker);

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("imports sensitive text packages without implicit persistence", async ({
  page,
}, testInfo) => {
  const joseMarker = "SENSITIVE_JOSE_FILE_PRIVATE_42";
  const joseToken = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ sub: joseMarker })).toString("base64url")}.c2lnbmF0dXJl`;
  const punycodeMarker = "custom-private-42.example";
  const aesMarker = "SENSITIVE_AES_FILE_PRIVATE_42";
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });

  async function enablePersistence(withHistory: boolean) {
    if (testInfo.project.name !== "chromium") return;
    await page
      .getByRole("button", { name: "Open continuous workspace" })
      .click();
    const workspace = page.getByRole("dialog", {
      name: "Continuous workspace",
    });
    await workspace.getByRole("tab", { name: "Draft" }).click();
    await workspace.getByRole("button", { name: "Enable drafts" }).click();
    const draftConfirmation = page.getByRole("dialog", {
      name: "Confirm local draft storage",
    });
    if (await draftConfirmation.isVisible()) {
      await draftConfirmation
        .getByRole("button", { name: "Enable", exact: true })
        .click();
    }
    const closeWorkspace = workspace.getByRole("button", { name: "Close" });
    if (await closeWorkspace.isVisible()) await closeWorkspace.click();
    if (!withHistory) return;
    const historyButton = page.getByRole("button", {
      name: "Open execution history",
    });
    if (!(await historyButton.isVisible())) {
      await page.getByRole("button", { name: "More actions" }).click();
    }
    await historyButton.click();
    await page
      .getByRole("button", { name: "Enable history for this tool" })
      .click();
    const historyConfirmation = page.getByRole("dialog", {
      name: "Confirm history access",
    });
    if (await historyConfirmation.isVisible()) {
      await historyConfirmation
        .getByRole("button", { name: "Enable", exact: true })
        .click();
    }
    await page.keyboard.press("Escape");
  }

  await page.goto("/en/tools/jose-inspector");
  await enablePersistence(true);
  await page.getByLabel("Choose token file").setInputFiles({
    name: "private.jwt",
    mimeType: "application/jwt",
    buffer: Buffer.from(joseToken),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “JWT / JWS / JWE”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect(
    page.getByRole("cell", { name: `"${joseMarker}"` }),
  ).toBeVisible();

  await page.goto("/en/tools/punycode-converter");
  await enablePersistence(true);
  await page.getByLabel("Domain or label").fill("existing.example");
  await page.getByLabel("Choose input file").setInputFiles({
    name: "private.idn",
    mimeType: "text/plain",
    buffer: Buffer.from(punycodeMarker),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “Domain or label”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Encode" }).click();
  await expect(page.getByLabel("Output")).toHaveFieldValue(punycodeMarker);

  await page.goto("/en/tools/aes-gcm");
  await enablePersistence(false);
  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Decrypt" }).click();
  const envelope = page.getByLabel("AES-GCM JSON package");
  await envelope.fill("existing");
  const aesFile = {
    name: "private.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ marker: aesMarker })),
  };
  await page.getByLabel("Import JSON package").setInputFiles(aesFile);
  await expect(
    page.getByRole("dialog", { name: "Replace “AES-GCM JSON package”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(envelope).toHaveFieldValue("existing");
  await page.getByLabel("Import JSON package").setInputFiles(aesFile);
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(envelope).toContainText(aesMarker);

  if (testInfo.project.name === "chromium") await page.waitForTimeout(800);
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
  const persisted = `${requestBodies.join("\n")} ${stored}`;
  expect(persisted).not.toContain(joseMarker);
  expect(persisted).not.toContain(joseToken);
  expect(persisted).not.toContain(punycodeMarker);
  expect(persisted).not.toContain(aesMarker);

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("imports sensitive scanner text with confirmation and zero implicit persistence", async ({
  page,
}, testInfo) => {
  const markers = {
    secret: "SCANNER_FILE_PRIVATE_SECRET_42",
    personal: "scanner-file-private-person-42",
    redactor: "SCANNER_FILE_PRIVATE_REDACT_42",
    database: "scanner-file-private-db-42.example",
  };
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });

  await page.goto("/en/tools/secret-scanner");
  const secretSource = page.getByLabel("Text to scan");
  await secretSource.fill("API_TOKEN=existing-secret");
  const secretFile = {
    name: "private.env",
    mimeType: "text/plain",
    buffer: Buffer.from(`API_TOKEN=${markers.secret}`),
  };
  await page.getByLabel("Upload text file").setInputFiles(secretFile);
  await expect(
    page.getByRole("dialog", { name: "Replace “Text to scan”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(secretSource).toHaveFieldValue("API_TOKEN=existing-secret");
  await page.getByLabel("Upload text file").setInputFiles(secretFile);
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Scan for secrets" }).click();
  await expect(page.getByTestId("secret-scan-result")).not.toContainText(
    markers.secret,
  );

  await page.goto("/en/tools/personal-data-scanner");
  await page.getByLabel("Upload text file").setInputFiles({
    name: "contacts.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`${markers.personal}@example.test`),
  });
  await page
    .getByRole("button", { name: "Scan personal data candidates" })
    .click();
  await expect(page.getByTestId("personal-data-scan-result")).not.toContainText(
    markers.personal,
  );

  await page.goto("/en/tools/text-redactor");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByLabel("Upload text file").setInputFiles({
    name: "private.log",
    mimeType: "text/plain",
    buffer: Buffer.from(`Authorization: Bearer ${markers.redactor}`),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Redact text" }).click();
  await expect(page.getByLabel("Redacted text")).not.toContainText(
    markers.redactor,
  );

  await page.goto("/en/tools/database-connection-inspector");
  if (testInfo.project.name === "chromium") {
    await page
      .getByRole("button", { name: "Open continuous workspace" })
      .click();
    const workspace = page.getByRole("dialog", {
      name: "Continuous workspace",
    });
    await workspace.getByRole("tab", { name: "Draft" }).click();
    await workspace.getByRole("button", { name: "Enable drafts" }).click();
    const confirmation = page.getByRole("dialog", {
      name: "Confirm local draft storage",
    });
    if (await confirmation.isVisible()) {
      await confirmation
        .getByRole("button", { name: "Enable", exact: true })
        .click();
    }
    await workspace.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Open execution history" }).click();
    await page
      .getByRole("button", { name: "Enable history for this tool" })
      .click();
    const historyConfirmation = page.getByRole("dialog", {
      name: "Confirm history access",
    });
    if (await historyConfirmation.isVisible()) {
      await historyConfirmation
        .getByRole("button", { name: "Enable", exact: true })
        .click();
    }
    await page.keyboard.press("Escape");
  }
  const databaseSource = page.getByLabel("Database connection string");
  await databaseSource.fill("host=existing.example");
  const databaseFile = {
    name: "database.conf",
    mimeType: "text/plain",
    buffer: Buffer.from(`host=${markers.database} user=private-user`),
  };
  await page
    .getByLabel("Upload connection string file")
    .setInputFiles(databaseFile);
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect(page.getByText("[hidden]").first()).toBeVisible();

  if (testInfo.project.name === "chromium") await page.waitForTimeout(800);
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
  const externalized = `${requestBodies.join("\n")} ${stored}`;
  for (const marker of Object.values(markers)) {
    expect(externalized).not.toContain(marker);
  }

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("imports DevOps configuration files without implicit persistence", async ({
  page,
}, testInfo) => {
  const markers = {
    env: "DEVOPS_ENV_FILE_PRIVATE_42",
    dockerfile: "DEVOPS_DOCKERFILE_FILE_PRIVATE_42",
    compose: "DEVOPS_COMPOSE_FILE_PRIVATE_42",
    kubernetes: "DEVOPS_KUBERNETES_FILE_PRIVATE_42",
  };
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });

  async function enablePersistence() {
    if (testInfo.project.name !== "chromium") return;
    await page
      .getByRole("button", { name: "Open continuous workspace" })
      .click();
    const workspace = page.getByRole("dialog", {
      name: "Continuous workspace",
    });
    await workspace.getByRole("tab", { name: "Draft" }).click();
    await workspace.getByRole("button", { name: "Enable drafts" }).click();
    const draftConfirmation = page.getByRole("dialog", {
      name: "Confirm local draft storage",
    });
    if (await draftConfirmation.isVisible()) {
      await draftConfirmation
        .getByRole("button", { name: "Enable", exact: true })
        .click();
    }
    await workspace.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Open execution history" }).click();
    await page
      .getByRole("button", { name: "Enable history for this tool" })
      .click();
    const historyConfirmation = page.getByRole("dialog", {
      name: "Confirm history access",
    });
    if (await historyConfirmation.isVisible()) {
      await historyConfirmation
        .getByRole("button", { name: "Enable", exact: true })
        .click();
    }
    await page.keyboard.press("Escape");
  }

  await page.goto("/en/tools/env-inspector");
  await enablePersistence();
  const envSource = page.getByLabel("dotenv input");
  await envSource.fill("NAME=existing");
  const envFile = {
    name: "private.env",
    mimeType: "text/plain",
    buffer: Buffer.from(`API_TOKEN=${markers.env}`),
  };
  await page.getByLabel("Upload .env file").setInputFiles(envFile);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(envSource).toContainText("NAME=existing");
  await page.getByLabel("Upload .env file").setInputFiles(envFile);
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect(page.getByText("DOTENV_SENSITIVE_VALUE")).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    1,
  );

  await page.goto("/en/tools/dockerfile-analyzer");
  await enablePersistence();
  await page.getByLabel("Dockerfile input").fill("FROM scratch");
  await page.getByLabel("Upload Dockerfile").setInputFiles({
    name: "Dockerfile",
    mimeType: "text/plain",
    buffer: Buffer.from(
      `FROM alpine:3.21\nENV API_TOKEN=${markers.dockerfile}\nUSER 1000`,
    ),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByText("DOCKERFILE_SECRET_IN_ARG_OR_ENV")).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    1,
  );

  await page.goto("/en/tools/docker-compose-analyzer");
  await enablePersistence();
  await page
    .getByLabel("Docker Compose YAML input")
    .fill("services:\n  existing:");
  await page.getByLabel("Upload Compose file").setInputFiles({
    name: "compose.yaml",
    mimeType: "application/yaml",
    buffer: Buffer.from(
      `services:\n  web:\n    image: nginx:1.27\n    environment:\n      API_TOKEN: ${markers.compose}`,
    ),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByText("COMPOSE_SENSITIVE_ENVIRONMENT")).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    1,
  );

  await page.goto("/en/tools/kubernetes-manifest-analyzer");
  await enablePersistence();
  await page.getByLabel("Kubernetes YAML input").fill("apiVersion: v1");
  await page.getByLabel("Upload Kubernetes file").setInputFiles({
    name: "manifest.yaml",
    mimeType: "application/yaml",
    buffer: Buffer.from(
      `apiVersion: v1\nkind: Pod\nmetadata:\n  name: web\nspec:\n  containers:\n    - name: web\n      image: nginx:1.27\n      env:\n        - name: API_TOKEN\n          value: ${markers.kubernetes}`,
    ),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByText("K8S_SENSITIVE_ENV_VALUE")).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    1,
  );

  if (testInfo.project.name === "chromium") await page.waitForTimeout(800);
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
  const externalized = `${requestBodies.join("\n")} ${stored}`;
  for (const marker of Object.values(markers)) {
    expect(externalized).not.toContain(marker);
  }

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("undoes and redoes strict DevOps configuration editors and imported source", async ({
  page,
}, testInfo) => {
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });
  const cases = [
    ["env-inspector", "dotenv input"],
    ["dockerfile-analyzer", "Dockerfile input"],
    ["docker-compose-analyzer", "Docker Compose YAML input"],
    ["kubernetes-manifest-analyzer", "Kubernetes YAML input"],
  ] as const;
  const markers: string[] = [];

  for (const [slug, label] of cases) {
    const marker = `DEVOPS_HISTORY_${slug.toUpperCase().replaceAll("-", "_")}`;
    markers.push(marker);
    await page.goto(`/en/tools/${slug}`);
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" });
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await expect(toolbar).toHaveCount(1);
    await expect(undo).toBeDisabled();
    await editor.fill(marker);
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(editor).not.toContainText(marker);
    await expect(redo).toBeEnabled();
    await redo.click();
    await expect(editor).toContainText(marker);
    if (testInfo.project.name === "mobile") {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(430);
    }
  }

  await page.goto("/en/tools/env-inspector");
  const envSource = page.getByRole("textbox", { name: "dotenv input" });
  await envSource.fill("NAME=before-import");
  const importedMarker = "DEVOPS_HISTORY_IMPORTED_ENV_42";
  markers.push(importedMarker);
  await page.getByLabel("Upload .env file").setInputFiles({
    name: "private.env",
    mimeType: "text/plain",
    buffer: Buffer.from(`API_TOKEN=${importedMarker}`),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(envSource).toContainText(importedMarker);
  const envToolbar = page.getByRole("toolbar", { name: "Edit history" });
  await envToolbar.getByRole("button", { name: "Undo" }).click();
  await expect(envSource).toContainText("NAME=before-import");
  await envToolbar.getByRole("button", { name: "Redo" }).click();
  await expect(envSource).toContainText(importedMarker);

  const stored = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  const externalized = `${requestBodies.join("\n")} ${stored}`;
  for (const marker of markers) expect(externalized).not.toContain(marker);
});

test("undoes and redoes HTTP configuration editors without persisting input", async ({
  page,
}, testInfo) => {
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });
  const cases = [
    ["cache-control-analyzer", "HTTP fields containing Cache-Control", 0],
    ["cors-analyzer", "Response CORS fields", 0],
    ["cors-analyzer", "Request fields (optional)", 1],
    ["http-header-analyzer", "HTTP field section", 0],
    ["http-request-builder", "Raw body (optional)", 0],
  ] as const;
  const markers: string[] = [];

  for (const [slug, label, toolbarIndex] of cases) {
    const marker = `HTTP_HISTORY_${label.toUpperCase().replaceAll(/[^A-Z]+/gu, "_")}`;
    markers.push(marker);
    await page.goto(`/en/tools/${slug}`);
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await expect(undo).toBeDisabled();
    await editor.fill(marker);
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(editor).not.toContainText(marker);
    await redo.click();
    await expect(editor).toContainText(marker);
    if (testInfo.project.name === "mobile") {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(430);
    }
  }

  await page.goto("/en/tools/cache-control-analyzer");
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  const undo = toolbar.getByRole("button", { name: "Undo" });
  await page.getByLabel("Message context").click();
  await page.getByRole("option", { name: "Request policy" }).click();
  await expect(undo).toBeDisabled();
  await page
    .getByRole("textbox", { name: "HTTP fields containing Cache-Control" })
    .fill("Cache-Control: no-store");
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(toolbar).toHaveCount(1);

  await page.goto("/en/tools/cors-analyzer");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    2,
  );

  await page.goto("/en/tools/http-header-analyzer");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    1,
  );

  await page.goto("/en/tools/http-request-builder");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Build request" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    1,
  );

  const stored = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  const externalized = `${requestBodies.join("\n")} ${stored}`;
  for (const marker of markers) expect(externalized).not.toContain(marker);
});

test("isolates HTTP editor history from structured fields and results", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/cache-control-analyzer");
  const cacheToolbar = page.getByRole("toolbar", { name: "Edit history" });
  const cacheUndo = cacheToolbar.getByRole("button", { name: "Undo" });
  await page.getByRole("combobox", { name: "Message context" }).click();
  await page.getByRole("option", { name: "Request policy" }).click();
  await expect(cacheUndo).toBeDisabled();
  await page
    .getByRole("textbox", { name: "HTTP fields containing Cache-Control" })
    .fill("Cache-Control: no-store");
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(cacheToolbar).toHaveCount(1);

  await page.goto("/en/tools/cors-analyzer");
  const corsToolbars = page.getByRole("toolbar", { name: "Edit history" });
  const responseHeaders = page.getByRole("textbox", {
    name: "Response CORS fields",
  });
  const requestHeaders = page.getByRole("textbox", {
    name: "Request fields (optional)",
  });
  const responseToolbar = responseHeaders
    .locator(
      "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' code-editor ')][1]",
    )
    .getByRole("toolbar", { name: "Edit history" });
  const requestHeadersToolbar = requestHeaders
    .locator(
      "xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' code-editor ')][1]",
    )
    .getByRole("toolbar", { name: "Edit history" });
  const responseUndo = responseToolbar.getByRole("button", { name: "Undo" });
  const responseRedo = responseToolbar.getByRole("button", { name: "Redo" });
  const requestUndo = requestHeadersToolbar.getByRole("button", {
    name: "Undo",
  });
  const requestRedo = requestHeadersToolbar.getByRole("button", {
    name: "Redo",
  });
  await page.getByLabel("Request origin").fill("https://app.example.com");
  await page.getByLabel("Target URL").fill("https://api.example.com/data");
  await page.getByLabel("Request method").fill("PUT");
  await expect(responseUndo).toBeDisabled();
  await expect(requestUndo).toBeDisabled();
  await responseHeaders.fill(
    "Access-Control-Allow-Origin: https://app.example.com",
  );
  await expect(responseUndo).toBeEnabled();
  await expect(requestUndo).toBeDisabled();
  await responseHeaders.focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(responseUndo).toBeDisabled();
  await expect(responseRedo).toBeEnabled();
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(responseHeaders).toContainText("Access-Control-Allow-Origin");
  await requestHeaders.fill("Content-Type: application/json");
  await expect(requestUndo).toBeEnabled();
  await requestHeaders.focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(requestUndo).toBeDisabled();
  await expect(requestRedo).toBeEnabled();
  await expect(responseHeaders).toContainText("Access-Control-Allow-Origin");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(corsToolbars).toHaveCount(2);

  await page.goto("/en/tools/http-header-analyzer");
  const headerToolbar = page.getByRole("toolbar", { name: "Edit history" });
  const headerUndo = headerToolbar.getByRole("button", { name: "Undo" });
  await page.getByLabel("Request URL (optional)").fill("https://example.com");
  await expect(headerUndo).toBeDisabled();
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(headerToolbar).toHaveCount(1);

  await page.goto("/en/tools/http-request-builder");
  const requestToolbar = page.getByRole("toolbar", { name: "Edit history" });
  const bodyUndo = requestToolbar.getByRole("button", { name: "Undo" });
  await page
    .getByLabel("Absolute HTTP(S) URL")
    .fill("https://example.com/items");
  await page.getByLabel("Ordered headers Name 1").fill("X-Test");
  await page.getByLabel("Ordered headers Value 1").fill("governed");
  await expect(bodyUndo).toBeDisabled();
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Build request" }).click();
  await expect(requestToolbar).toHaveCount(1);

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("undoes remaining explicit-history text fields without implicit persistence", async ({
  page,
}, testInfo) => {
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });
  const markers = [
    "REMAINING_HISTORY_DATABASE_SECRET_42",
    "REMAINING_HISTORY_GITIGNORE_PRIVATE_42",
    "REMAINING_HISTORY_REQUEST_BODY_SECRET_42",
  ];

  async function verifyEditor(label: string, marker: string) {
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" });
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await expect(undo).toBeDisabled();
    await editor.fill(marker);
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(editor).not.toContainText(marker);
    await redo.click();
    await expect(editor).toContainText(marker);
  }

  await page.goto("/en/tools/database-connection-inspector");
  await verifyEditor("Database connection string", markers[0]);

  await page.goto("/en/tools/gitignore-generator");
  await verifyEditor("Custom patterns", markers[1]);
  await page.getByRole("button", { name: "Generate .gitignore" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    1,
  );

  await page.goto("/en/tools/request-code-generator");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("checkbox", { name: "Include request body" }).click();
  await verifyEditor("Raw body", markers[2]);
  await page.getByRole("checkbox", { name: "Include request body" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("checkbox", { name: "Include request body" }).click();
  await expect(page.getByRole("textbox", { name: "Raw body" })).toContainText(
    markers[2],
  );
  await expect(
    page
      .getByRole("toolbar", { name: "Edit history" })
      .getByRole("button", { name: "Undo" }),
  ).toBeDisabled();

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
  const externalized = `${requestBodies.join("\n")} ${stored}`;
  for (const marker of markers) expect(externalized).not.toContain(marker);

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("governs strict, preset, conditional, and excluded history surfaces", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/database-connection-inspector");
  const database = page.getByRole("textbox", {
    name: "Database connection string",
  });
  await database.fill("host=before-import.example");
  await page.getByLabel("Upload connection string file").setInputFiles({
    name: "database.conf",
    mimeType: "text/plain",
    buffer: Buffer.from("host=after-import.example user=private"),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  const databaseToolbar = page.getByRole("toolbar", { name: "Edit history" });
  await databaseToolbar.getByRole("button", { name: "Undo" }).click();
  await expect(database).toContainText("before-import.example");
  await databaseToolbar.getByRole("button", { name: "Redo" }).click();
  await expect(database).toContainText("after-import.example");
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect(databaseToolbar).toHaveCount(1);

  await page.goto("/en/tools/gitignore-generator");
  const gitignoreToolbar = page.getByRole("toolbar", { name: "Edit history" });
  const gitignoreUndo = gitignoreToolbar.getByRole("button", { name: "Undo" });
  await page.getByLabel("Python").click();
  await expect(gitignoreUndo).toBeDisabled();
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(gitignoreUndo).toBeEnabled();
  await gitignoreUndo.click();
  await expect(
    page.getByRole("textbox", { name: "Custom patterns" }),
  ).not.toContainText("local-data/");
  await gitignoreToolbar.getByRole("button", { name: "Redo" }).click();
  await expect(
    page.getByRole("textbox", { name: "Custom patterns" }),
  ).toContainText("local-data/");
  await page.getByRole("textbox", { name: "Custom patterns" }).press("End");
  await page.keyboard.type("\nlocal-secret/");
  await expect(gitignoreUndo).toBeEnabled();
  await page.getByRole("button", { name: "Generate .gitignore" }).click();
  await expect(gitignoreToolbar).toHaveCount(1);

  await page.goto("/en/tools/request-code-generator");
  await page
    .getByLabel("Absolute HTTP(S) URL")
    .fill("https://example.com/items");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("checkbox", { name: "Include request body" }).click();
  const requestToolbar = page.getByRole("toolbar", { name: "Edit history" });
  await expect(
    requestToolbar.getByRole("button", { name: "Undo" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Load sample" }).click();
  const requestUndo = requestToolbar.getByRole("button", { name: "Undo" });
  await expect(requestUndo).toBeEnabled();
  await requestUndo.click();
  await expect(
    page.getByRole("textbox", { name: "Raw body" }),
  ).not.toContainText("example");
  await requestToolbar.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByRole("textbox", { name: "Raw body" })).toContainText(
    "example",
  );
  await page.getByRole("textbox", { name: "Raw body" }).press("End");
  await page.keyboard.type("\nprivate-body");
  await expect(
    requestToolbar.getByRole("button", { name: "Undo" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Generate code" }).click();
  await expect(requestToolbar).toHaveCount(1);

  await page.goto("/en/tools/qr-code-generator");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("textbox", { name: "UTF-8 text" })).toBeVisible();

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("undoes line-oriented calculation inputs with scoped editor lifecycles", async ({
  page,
}, testInfo) => {
  const markers = ["2099-01-01", "203.0.113.42", "42.4242"];
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });

  await page.goto("/en/tools/business-day");
  const holidayEditor = page.getByRole("textbox", { name: "Holidays" });
  const holidayToolbar = page.getByRole("toolbar", { name: "Edit history" });
  const holidayUndo = holidayToolbar.getByRole("button", { name: "Undo" });
  await expect(holidayUndo).toBeDisabled();
  await page.getByLabel("Saturday").click();
  await expect(holidayUndo).toBeDisabled();
  await holidayEditor.fill(markers[0]);
  await holidayUndo.click();
  await expect(holidayEditor).not.toContainText(markers[0]);
  await holidayToolbar.getByRole("button", { name: "Redo" }).click();
  await expect(holidayEditor).toContainText(markers[0]);

  await page.goto("/en/tools/cidr-matcher");
  const addresses = page.getByRole("textbox", {
    name: "IP addresses (one per line)",
  });
  const cidrToolbar = page.getByRole("toolbar", { name: "Edit history" });
  await addresses.fill(markers[1]);
  await cidrToolbar.getByRole("button", { name: "Undo" }).click();
  await expect(addresses).not.toContainText(markers[1]);
  await cidrToolbar.getByRole("button", { name: "Redo" }).click();
  await expect(addresses).toContainText(markers[1]);
  await page.getByRole("button", { name: "Network relationship" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Address membership" }).click();
  await expect(
    page
      .getByRole("toolbar", { name: "Edit history" })
      .getByRole("button", { name: "Undo" }),
  ).toBeDisabled();

  await page.goto("/en/tools/math-calculator");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByLabel("Calculation category").click();
  await page.getByRole("option", { name: "Average", exact: true }).click();
  const values = page.getByRole("textbox", { name: "Value list" });
  const mathToolbar = page.getByRole("toolbar", { name: "Edit history" });
  await values.fill(markers[2]);
  await mathToolbar.getByRole("button", { name: "Undo" }).click();
  await expect(values).not.toContainText(markers[2]);
  await mathToolbar.getByRole("button", { name: "Redo" }).click();
  await expect(values).toContainText(markers[2]);
  await page.getByLabel("Calculation category").click();
  await page.getByRole("option", { name: "Ratio", exact: true }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );

  await page.goto("/en/tools/qr-code-generator");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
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
  const externalized = `${requestBodies.join("\n")} ${stored}`;
  for (const marker of markers) expect(externalized).not.toContain(marker);

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("governs line-oriented restores, short fields, results, and QR exclusion", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/business-day");
  const holidayEditor = page.getByRole("textbox", { name: "Holidays" });
  const holidayToolbar = page.getByRole("toolbar", { name: "Edit history" });
  const holidayUndo = holidayToolbar.getByRole("button", { name: "Undo" });
  await page.getByLabel("Start date").fill("2024-07-01");
  await page.getByLabel("End date").fill("2024-07-07");
  await page.getByLabel("Saturday").click();
  await expect(holidayUndo).toBeDisabled();

  await openExecutionHistory(page);
  const history = page.getByRole("dialog", { name: "Execution history" });
  await history
    .getByRole("button", { name: "Enable history for this tool" })
    .click();
  await history.getByRole("button", { name: "Close" }).click();
  await holidayEditor.fill("2024-07-04");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(holidayToolbar).toHaveCount(1);
  await holidayEditor.fill("2099-01-01");
  await openExecutionHistory(page);
  await history.getByRole("button", { name: "Restore" }).click();
  await page
    .getByRole("dialog", { name: "Replace the current workspace?" })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(holidayEditor).toContainText("2024-07-04");
  await holidayUndo.click();
  await expect(holidayEditor).toContainText("2099-01-01");
  await holidayToolbar.getByRole("button", { name: "Redo" }).click();
  await expect(holidayEditor).toContainText("2024-07-04");

  await page.goto("/en/tools/cidr-matcher");
  const cidrToolbar = page.getByRole("toolbar", { name: "Edit history" });
  const cidrUndo = cidrToolbar.getByRole("button", { name: "Undo" });
  await page.getByRole("textbox", { name: "Target CIDR" }).fill("10.0.0.0/8");
  await expect(cidrUndo).toBeDisabled();
  await page.getByRole("button", { name: "IPv4 sample" }).click();
  await expect(cidrUndo).toBeEnabled();
  await cidrUndo.click();
  await expect(
    page.getByRole("textbox", { name: "IP addresses (one per line)" }),
  ).not.toContainText("2001:db8::1");
  await expect(
    page.getByRole("textbox", { name: "Target CIDR" }),
  ).toHaveFieldValue("192.0.2.129/24");
  await cidrToolbar.getByRole("button", { name: "Redo" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expect(cidrToolbar).toHaveCount(1);
  await page.getByRole("button", { name: "Network relationship" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Address membership" }).click();
  await expect(
    page
      .getByRole("toolbar", { name: "Edit history" })
      .getByRole("button", { name: "Undo" }),
  ).toBeDisabled();

  await page.goto("/en/tools/math-calculator");
  await page.getByLabel("Percentage").fill("25");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByLabel("Calculation category").click();
  await page.getByRole("option", { name: "Average", exact: true }).click();
  const values = page.getByRole("textbox", { name: "Value list" });
  const mathToolbar = page.getByRole("toolbar", { name: "Edit history" });
  await values.fill("1\n2\n3");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(mathToolbar).toHaveCount(1);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(values).not.toContainText("123");
  await mathToolbar.getByRole("button", { name: "Undo" }).click();
  await expect(values).toContainText("123");

  await page.goto("/en/tools/qr-code-generator");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("textbox", { name: "UTF-8 text" })).toBeVisible();

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("imports SVG files with confirmation and zero persistence", async ({
  page,
}, testInfo) => {
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });
  const cases = [
    {
      slug: "svg-sanitizer",
      marker: "SVG_SANITIZER_FILE_PRIVATE_42",
      action: "Sanitize SVG",
      result: "svg-sanitizer-result",
    },
    {
      slug: "svg-formatter-minifier",
      marker: "SVG_FORMATTER_FILE_PRIVATE_42",
      action: "Process SVG",
      result: "svg-formatter-result",
    },
    {
      slug: "svg-converter",
      marker: "SVG_CONVERTER_FILE_PRIVATE_42",
      action: "Convert SVG",
      result: "svg-converter-result",
    },
  ] as const;

  for (const entry of cases) {
    await page.goto(`/en/tools/${entry.slug}`);
    const source = page.getByLabel("SVG source");
    await source.fill("<svg>existing</svg>");
    const file = {
      name: "private.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg"><script>${entry.marker}</script><circle cx="4" cy="4" r="3"/></svg>`,
      ),
    };
    await page.getByLabel("Upload SVG file").setInputFiles(file);
    await expect(
      page.getByRole("dialog", { name: "Replace “SVG source”?" }),
    ).toBeVisible();
    if (entry.slug === "svg-sanitizer") {
      await page.getByRole("button", { name: "Cancel" }).click();
      await expect(source).toHaveFieldValue("<svg>existing</svg>");
      await page.getByLabel("Upload SVG file").setInputFiles(file);
    }
    await page.getByRole("button", { name: "Replace field" }).click();
    await expect(source).toHaveFieldValue(new RegExp(entry.marker));
    await page.getByRole("button", { name: entry.action }).click();
    await expect(page.getByTestId(entry.result)).not.toContainText(
      entry.marker,
    );
    if (testInfo.project.name === "mobile") {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(430);
    }
  }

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
  const externalized = `${requestBodies.join("\n")} ${stored}`;
  for (const entry of cases) {
    expect(externalized).not.toContain(entry.marker);
  }
});

test("undoes and redoes advanced data editors without persisting their edit stack", async ({
  page,
}, testInfo) => {
  const cases = [
    ["data-diff", "Left input", 2],
    ["query-transform-lab", "Input", 2],
    ["json-schema-mock", "JSON Schema", 2],
    ["data-structure-generator", "Input · JSON", 1],
  ] as const;
  const markers: string[] = [];

  for (const [slug, inputLabel, toolbarCount] of cases) {
    const marker = `SESSION_EDIT_${slug.toUpperCase().replaceAll("-", "_")}_42`;
    markers.push(marker);
    await page.goto(`/en/tools/${slug}`);
    await expect(
      page.getByRole("toolbar", { name: "Edit history" }),
    ).toHaveCount(toolbarCount);
    const input = page.getByRole("textbox", { name: inputLabel, exact: true });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" }).first();
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await expect(undo).toBeDisabled();
    await input.fill(marker);
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(input).not.toContainText(marker);
    await expect(redo).toBeEnabled();
    await redo.click();
    await expect(input).toContainText(marker);
    if (testInfo.project.name === "mobile") {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(430);
    }
  }

  const stored = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  for (const marker of markers) expect(stored).not.toContain(marker);
});

test("undoes and redoes advanced text editors without persisting their edit stack", async ({
  page,
}, testInfo) => {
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
  const markers: string[] = [];

  for (const [slug, inputLabel, toolbarIndex] of cases) {
    const marker = `SESSION_TEXT_EDIT_${slug.toUpperCase().replaceAll("-", "_")}_${toolbarIndex}_42`;
    markers.push(marker);
    await page.goto(`/en/tools/${slug}`);
    const editor = page.getByRole("textbox", { name: inputLabel });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();

    await editor.click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText(marker);
    await expect(editor).toContainText(marker);
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(editor).not.toContainText(marker);
    await expect(redo).toBeEnabled();
    await redo.click();
    await expect(editor).toContainText(marker);

    if (testInfo.project.name === "mobile") {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(430);
    }
  }

  const stored = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  for (const marker of markers) expect(stored).not.toContain(marker);
});

test("undoes and redoes developer text editors without persisting their edit stack", async ({
  page,
}, testInfo) => {
  const requestBodies: string[] = [];
  page.on("request", (request) => {
    if (request.postData()) requestBodies.push(request.postData() ?? "");
  });
  const cases = [
    ["commit-message-builder", "Body (optional)", 0],
    ["conventional-commit-validator", "Conventional Commit message", 0],
    ["curl-request-converter", "cURL command", 0],
  ] as const;
  const markers: string[] = [];

  async function verifyEditor(
    label: string,
    toolbarIndex: number,
    marker: string,
  ) {
    markers.push(marker);
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await expect(undo).toBeDisabled();
    await editor.fill(marker);
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(editor).not.toContainText(marker);
    await expect(redo).toBeEnabled();
    await redo.click();
    await expect(editor).toContainText(marker);
    if (testInfo.project.name === "mobile") {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(430);
    }
  }

  for (const [slug, label, toolbarIndex] of cases) {
    await page.goto(`/en/tools/${slug}`);
    await expect(
      page.getByRole("toolbar", { name: "Edit history" }),
    ).toHaveCount(1);
    await verifyEditor(
      label,
      toolbarIndex,
      `DEVELOPER_HISTORY_${slug.toUpperCase().replaceAll("-", "_")}`,
    );
  }

  await page.goto("/en/tools/git-command-builder");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("combobox", { name: "Workflow" }).click();
  await page.getByRole("option", { name: "Stage and commit" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    2,
  );
  await verifyEditor(
    "Conventional Commit message",
    0,
    "DEVELOPER_HISTORY_GIT_MESSAGE",
  );
  await verifyEditor(
    "Pathspecs (one per line)",
    1,
    "DEVELOPER_HISTORY_GIT_PATHSPECS",
  );
  await page.getByRole("combobox", { name: "Workflow" }).click();
  await page.getByRole("option", { name: "Create branch" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("combobox", { name: "Workflow" }).click();
  await page.getByRole("option", { name: "Stage and commit" }).click();
  await expect(page.getByLabel("Conventional Commit message")).toContainText(
    "DEVELOPER_HISTORY_GIT_MESSAGE",
  );
  await expect(page.getByLabel("Pathspecs (one per line)")).toContainText(
    "DEVELOPER_HISTORY_GIT_PATHSPECS",
  );
  for (const toolbar of await page
    .getByRole("toolbar", { name: "Edit history" })
    .all()) {
    await expect(toolbar.getByRole("button", { name: "Undo" })).toBeDisabled();
    await expect(toolbar.getByRole("button", { name: "Redo" })).toBeDisabled();
  }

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
  const externalized = `${requestBodies.join("\n")} ${stored}`;
  for (const marker of markers) expect(externalized).not.toContain(marker);
});

test("keeps developer history off short, result, and inactive Git surfaces", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/commit-message-builder");
  const commitToolbar = page.getByRole("toolbar", { name: "Edit history" });
  const commitUndo = commitToolbar.getByRole("button", { name: "Undo" });
  await expect(commitToolbar).toHaveCount(1);
  await page.getByLabel("Short description").fill("govern short fields");
  await expect(commitUndo).toBeDisabled();
  await page.getByRole("button", { name: "Build commit message" }).click();
  await expect(page.getByTestId("commit-message-result")).toBeVisible();
  await expect(commitToolbar).toHaveCount(1);
  await expect(commitUndo).toBeDisabled();

  await page.goto("/en/tools/git-command-builder");
  await page.getByLabel("Branch name").fill("feat/govern-history");
  await page.getByRole("button", { name: "Build Git commands" }).click();
  await expect(page.getByTestId("git-command-result")).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("combobox", { name: "Workflow" }).click();
  await page.getByRole("option", { name: "Stage and commit" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    2,
  );
  await page.getByRole("combobox", { name: "Workflow" }).click();
  await page
    .getByRole("option", { name: "Update from remote baseline" })
    .click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("keeps custom text history off parameter and read-only surfaces", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/text-generator");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    1,
  );
  await expect(page.getByLabel("Generated output")).toHaveAttribute("readonly");
  await page.getByRole("button", { name: "Lorem Ipsum" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );

  await page.goto("/en/tools/url-encoder");
  await page.getByRole("button", { name: "Query string" }).click();
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  const undo = toolbar.getByRole("button", { name: "Undo" });
  await expect(toolbar).toHaveCount(1);
  await expect(undo).toBeDisabled();
  await page.getByLabel("Key 1").fill("edited-key");
  await expect(undo).toBeDisabled();
  await expect(page.getByLabel("Output")).toHaveAttribute("readonly");

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("undoes Unicode inspection text with a scoped editor lifecycle", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/unicode-inspector");
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );

  await page.getByRole("button", { name: "Invisible characters" }).click();
  const editor = page.getByRole("textbox", { name: "Text to inspect" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  const undo = toolbar.getByRole("button", { name: "Undo" });
  const redo = toolbar.getByRole("button", { name: "Redo" });
  await expect(undo).toBeDisabled();
  await editor.fill("UNICODE_HISTORY_MARKER\u200b");
  await expect(undo).toBeEnabled();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(toolbar).toHaveCount(1);
  await expect(page.getByLabel("Visible escaped text")).toHaveAttribute(
    "readonly",
  );
  await undo.click();
  await expect(editor).not.toContainText("UNICODE_HISTORY_MARKER");
  await redo.click();
  await expect(editor).toContainText("UNICODE_HISTORY_MARKER");

  await page.getByRole("button", { name: "Character lookup" }).click();
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Invisible characters" }).click();
  await expect(
    page
      .getByRole("toolbar", { name: "Edit history" })
      .getByRole("button", { name: "Undo" }),
  ).toBeDisabled();

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("undoes Base text while isolating binary file mode", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/base-encoder");
  const input = page.getByRole("textbox", { name: "Input", exact: true });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  const undo = toolbar.getByRole("button", { name: "Undo" });
  const redo = toolbar.getByRole("button", { name: "Redo" });
  await expect(undo).toBeDisabled();
  await input.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("BASE_HISTORY_MARKER");
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(input).not.toContainText("BASE_HISTORY_MARKER");
  await redo.click();
  await expect(input).toContainText("BASE_HISTORY_MARKER");

  await page.getByRole("button", { name: "Clear" }).click();
  await undo.click();
  await expect(input).toContainText("BASE_HISTORY_MARKER");

  await page.getByLabel("Choose input file").setInputFiles({
    name: "bytes.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([0, 255]),
  });
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await expect(page.getByLabel("Input", { exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "AP8=",
  );

  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Decode", exact: true }).click();
  const restoredInput = page.getByRole("textbox", {
    name: "Input",
    exact: true,
  });
  const restoredToolbar = page.getByRole("toolbar", { name: "Edit history" });
  await expect(
    restoredToolbar.getByRole("button", { name: "Undo" }),
  ).toBeDisabled();
  await page.getByLabel("Choose input file").setInputFiles({
    name: "encoded.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("SGVsbG8="),
  });
  await expect(restoredInput).toContainText("SGVsbG8=");
  await restoredToolbar.getByRole("button", { name: "Undo" }).click();
  await expect(restoredInput).toContainText("BASE_HISTORY_MARKER");

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("undoes Mail text across formats while isolating binary file mode", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/mail-encoding");
  const input = page.getByRole("textbox", { name: "Input", exact: true });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  const undo = toolbar.getByRole("button", { name: "Undo" });
  await expect(undo).toBeDisabled();
  await input.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("MAIL_HISTORY_MARKER");
  await expect(undo).toBeEnabled();

  await page.getByRole("button", { name: "MIME Header" }).click();
  await expect(undo).toBeEnabled();
  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Decode", exact: true }).click();
  await expect(undo).toBeEnabled();
  await page.getByLabel("Choose input file").setInputFiles({
    name: "encoded.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("=?UTF-8?Q?Hello?="),
  });
  await expect(input).toContainText("=?UTF-8?Q?Hello?=");
  await undo.click();
  await expect(input).toContainText("MAIL_HISTORY_MARKER");

  await page.getByRole("button", { name: "Quoted-printable" }).click();
  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Encode", exact: true }).click();
  await page.getByLabel("Choose input file").setInputFiles({
    name: "mail.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([0, 255]),
  });
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await expect(page.getByLabel("Input", { exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "=00=FF",
  );

  await page.getByRole("button", { name: "MIME Header" }).click();
  await expect(
    page
      .getByRole("toolbar", { name: "Edit history" })
      .getByRole("button", { name: "Undo" }),
  ).toBeDisabled();

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("isolates Compression history across text and file modes", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/compression");
  const source = page.getByRole("textbox", { name: "Text to compress" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  await source.fill("COMPRESSION_HISTORY_MARKER");
  await expect(toolbar.getByRole("button", { name: "Undo" })).toBeEnabled();
  await page.getByRole("button", { name: "Clear" }).click();
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(source).toContainText("COMPRESSION_HISTORY_MARKER");

  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Decompress", exact: true }).click();
  const binary = page.getByRole("textbox", {
    name: "HEX compressed input",
  });
  await expect(toolbar.getByRole("button", { name: "Undo" })).toBeDisabled();
  await binary.fill("1f8b");
  await page.getByLabel("Input mode").click();
  await page.getByRole("option", { name: "Base64", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "BASE64 compressed input" }),
  ).toContainText("1f8b");
  await expect(toolbar.getByRole("button", { name: "Undo" })).toBeEnabled();

  await page.getByLabel("Choose input file").setInputFiles({
    name: "compressed.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([31, 139]),
  });
  await expect(page.getByRole("toolbar", { name: "Edit history" })).toHaveCount(
    0,
  );
  await expect(page.getByText("compressed.bin")).toBeVisible();

  await page.getByLabel("Input mode").click();
  await page.getByRole("option", { name: "Hex", exact: true }).click();
  await expect(
    page
      .getByRole("toolbar", { name: "Edit history" })
      .getByRole("button", { name: "Undo" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("textbox", { name: "HEX compressed input" }),
  ).toContainText("1f8b");

  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Compress", exact: true }).click();
  await expect(source).toContainText("COMPRESSION_HISTORY_MARKER");
  await expect(
    page
      .getByRole("toolbar", { name: "Edit history" })
      .getByRole("button", { name: "Undo" }),
  ).toBeDisabled();

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("isolates Binary Serialization dynamic text history", async ({
  page,
}, testInfo) => {
  await page.goto("/en/tools/binary-serialization");
  const schema = page.getByRole("textbox", { name: "Schema source 1" });
  const json = page.getByRole("textbox", { name: "Extended JSON input" });
  const toolbars = page.getByRole("toolbar", { name: "Edit history" });
  await expect(toolbars).toHaveCount(2);
  await schema.fill('syntax = "proto3"; message Changed {}');
  await json.fill('{"changed":true}');
  await toolbars.nth(0).getByRole("button", { name: "Undo" }).click();
  await expect(schema).toContainText("message Item");

  await page.getByRole("button", { name: "MessagePack" }).click();
  await expect(toolbars).toHaveCount(1);
  await expect(toolbars.getByRole("button", { name: "Undo" })).toBeEnabled();
  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Binary → JSON" }).click();
  const binary = page.getByRole("textbox", { name: "HEX input" });
  await expect(toolbars.getByRole("button", { name: "Undo" })).toBeDisabled();
  await binary.fill("81a16101");
  await page.getByRole("combobox", { name: "Binary input" }).click();
  await page.getByRole("option", { name: "Base64" }).click();
  await expect(
    page.getByRole("textbox", { name: "BASE64 input" }),
  ).toContainText("81a16101");
  await expect(toolbars.getByRole("button", { name: "Undo" })).toBeEnabled();

  await page.getByLabel("Choose binary input file").setInputFiles({
    name: "data.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([0x81, 0xa1, 0x61, 0x01]),
  });
  await expect(toolbars).toHaveCount(0);
  await expect(page.getByText(/data\.bin/)).toBeVisible();
  await page.getByRole("combobox", { name: "Binary input" }).click();
  await page.getByRole("option", { name: "Hex" }).click();
  await expect(toolbars.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("textbox", { name: "HEX input" })).toContainText(
    "81a16101",
  );
  await expect(page.getByLabel("Serialization output")).not.toHaveAttribute(
    "data-history-controls",
  );

  if (testInfo.project.name === "mobile") {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(430);
  }
});

test("governs every remaining editable CodeMirror history surface", async ({
  page,
}, testInfo) => {
  const markers: string[] = [];

  async function verifyEditor(label: string | RegExp, marker: string) {
    markers.push(marker);
    const editor = page.getByRole("textbox", { name: label });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" });
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
    await editor.fill(marker);
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(editor).not.toContainText(marker);
    await redo.click();
    await expect(editor).toContainText(marker);
    if (testInfo.project.name === "mobile") {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(430);
    }
  }

  const cases = [
    ["data-to-sql", "CSV, TSV, or JSON data"],
    ["json-ld-workbench", "JSON-LD source"],
    ["robots-txt-workbench", "robots.txt source"],
    ["sitemap-workbench", "Sitemap XML source"],
  ] as const;
  for (const [slug, label] of cases) {
    await page.goto(`/en/tools/${slug}`);
    await verifyEditor(label, `GOVERNED_HISTORY_${slug.toUpperCase()}`);
  }

  await page.goto("/en/tools/csv-viewer");
  await verifyEditor(/Input · CSV/u, "GOVERNED_HISTORY_CSV_BASIC");
  await page.getByRole("button", { name: "Full table workspace" }).click();
  await verifyEditor("Primary data", "GOVERNED_HISTORY_CSV_ADVANCED");

  const stored = await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  );
  for (const marker of markers) expect(stored).not.toContain(marker);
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
