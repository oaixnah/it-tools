import {
  getFieldValue,
  expect,
  test,
  type Locator,
  type Page,
} from "./fixtures";
import { readFile } from "node:fs/promises";
import { unzipSync, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

import pwaBudget from "../config/pwa-budget.json";
import { sampleCertificatePem } from "../src/test/certificate";
import { sampleCsrPem } from "../src/test/csr";
import { toolRegistry } from "../src/lib/tools/registry";
import { createJpeg, createTransparentPng } from "./image-fixture";

const tools = toolRegistry.map((tool) => [tool.slug, tool.name.en] as const);
const offlineDocumentPaths = [
  "/offline",
  "/zh",
  "/zh/help",
  "/zh/pro",
  "/zh/workflows",
  "/zh/offline-tools",
  "/en",
  "/en/help",
  "/en/pro",
  "/en/workflows",
  "/en/offline-tools",
] as const;

const onDemandManifests = [
  "/zh/manifest.webmanifest",
  "/en/manifest.webmanifest",
] as const;
const onDemandOfflineAssets = [
  "/icons/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/workers/brotli_wasm_bg.wasm",
  "/workers/certificate.worker.js",
  "/workers/codegen.worker.js",
  "/workers/checksum.worker.js",
  "/workers/code-format.worker.js",
  "/workers/compression.worker.js",
  "/workers/data-diff.worker.js",
  "/workers/delimited-data.worker.js",
  "/workers/expression.worker.js",
  "/workers/markdown.worker.js",
  "/workers/merge-conflict.worker.js",
  "/workers/password-strength.worker.js",
  "/workers/regex.worker.js",
  "/workers/schema.worker.js",
  "/workers/serialization.worker.js",
  "/workers/text-generator.worker.js",
  "/workers/text-diff.worker.js",
  "/workers/unicode.worker.js",
] as const;

function getBudgetStatus(
  value: number,
  thresholds: { target: number; warning: number; hard: number },
) {
  if (value > thresholds.hard) return "hard";
  if (value > thresholds.warning) return "warning";
  if (value > thresholds.target) return "headroom";
  return "target";
}

async function getEditorValue(editor: Locator) {
  return (await editor.locator(".cm-line").allTextContents()).join("\n");
}

async function expectEditorValue(editor: Locator, expected: string | RegExp) {
  if (typeof expected === "string") {
    await expect.poll(() => getEditorValue(editor)).toBe(expected);
  } else {
    await expect.poll(() => getEditorValue(editor)).toMatch(expected);
  }
}

async function chooseSelectOption(
  page: Page,
  trigger: Locator,
  optionName: string,
) {
  await trigger.click();
  await page.getByRole("option", { name: optionName, exact: true }).click();
}

async function installOfflinePack(page: Page) {
  const startedAt = Date.now();
  await page.goto("/en");
  await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) {
      throw new Error("Service workers are not supported");
    }
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        );
      });
    }
  });
  await expect
    .poll(
      () =>
        page.evaluate(async (expectedPaths) => {
          const names = await caches.keys();
          const requests = (
            await Promise.all(
              names.map(async (name) => (await caches.open(name)).keys()),
            )
          ).flat();
          const cachedPaths = new Set(
            requests.map((request) => new URL(request.url).pathname),
          );
          return expectedPaths.every((pathname) => cachedPaths.has(pathname));
        }, offlineDocumentPaths),
      { timeout: pwaBudget.thresholds.installMilliseconds.hard },
    )
    .toBe(true);
  return Date.now() - startedAt;
}

test("publishes localized install metadata and a complete offline pack", async ({
  context,
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  const worker = await request.get("/serwist/sw.js");
  expect(worker.ok()).toBe(true);
  expect(worker.headers()["content-type"]).toContain("application/javascript");
  expect(worker.headers()["cache-control"]).toContain("no-store");
  expect(worker.headers()["service-worker-allowed"]).toBe("/");
  expect(worker.headers()["content-security-policy"]).toContain(
    "script-src 'self'",
  );
  const buildId = (await readFile(".next/BUILD_ID", "utf8")).trim();
  const clientMiddlewareManifest = `/_next/static/${buildId}/_clientMiddlewareManifest.js`;

  for (const locale of ["zh", "en"] as const) {
    const response = await request.get(`/${locale}/manifest.webmanifest`);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain(
      "application/manifest+json",
    );
    const manifest = await response.json();
    expect(manifest.id).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.start_url).toBe(`/${locale}`);
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: "192x192" }),
        expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
      ]),
    );
  }

  for (const icon of [
    "/icons/apple-touch-icon.png",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon-maskable-512.png",
  ]) {
    const response = await request.get(icon);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toBe("image/png");
  }

  const installMilliseconds = await installOfflinePack(page);
  const cacheBudget = await page.evaluate(async () => {
    const names = await caches.keys();
    const cachesWithRequests = await Promise.all(
      names.map(async (name) => {
        const cache = await caches.open(name);
        return { cache, requests: await cache.keys() };
      }),
    );
    const entries = cachesWithRequests.flatMap(({ cache, requests }) =>
      requests.map((request) => ({ cache, request })),
    );
    const sizes = await Promise.all(
      entries.map(async ({ cache, request }) => {
        const response = await cache.match(request);
        return response ? (await response.clone().blob()).size : 0;
      }),
    );
    return {
      urls: entries.map(({ request }) => new URL(request.url).pathname),
      entries: entries.length,
      bytes: sizes.reduce((total, size) => total + size, 0),
      largest: entries
        .map(({ cache, request }, index) => ({
          cache:
            names[cachesWithRequests.findIndex((item) => item.cache === cache)],
          url: new URL(request.url).pathname,
          bytes: sizes[index],
        }))
        .sort((left, right) => right.bytes - left.bytes)
        .slice(0, 12),
    };
  });
  const cachedUrls = cacheBudget.urls;

  const budgetReport = {
    ...cacheBudget,
    installMilliseconds,
    baseline: pwaBudget.baseline,
    delta: {
      entries: cacheBudget.entries - pwaBudget.baseline.entries,
      bytes: cacheBudget.bytes - pwaBudget.baseline.bytes,
    },
    thresholds: pwaBudget.thresholds,
    status: {
      entries: getBudgetStatus(
        cacheBudget.entries,
        pwaBudget.thresholds.entries,
      ),
      bytes: getBudgetStatus(cacheBudget.bytes, pwaBudget.thresholds.bytes),
      installMilliseconds: getBudgetStatus(
        installMilliseconds,
        pwaBudget.thresholds.installMilliseconds,
      ),
    },
  };
  await testInfo.attach("pwa-cache-budget.json", {
    body: JSON.stringify(budgetReport, null, 2),
    contentType: "application/json",
  });

  expect(cacheBudget.entries).toBeLessThanOrEqual(
    pwaBudget.thresholds.entries.target,
  );
  expect(
    cacheBudget.bytes,
    `Largest cached responses: ${JSON.stringify(cacheBudget.largest)}`,
  ).toBeLessThanOrEqual(pwaBudget.thresholds.bytes.target);
  expect(installMilliseconds).toBeLessThanOrEqual(
    pwaBudget.thresholds.installMilliseconds.target,
  );

  for (const locale of ["zh", "en"] as const) {
    expect(cachedUrls).toContain(`/${locale}`);
    expect(cachedUrls).toContain(`/${locale}/offline-tools`);
    expect(cachedUrls).not.toContain(`/${locale}/manifest.webmanifest`);
    for (const [slug] of tools) {
      expect(cachedUrls).not.toContain(`/${locale}/tools/${slug}`);
    }
  }
  expect(cachedUrls).toContain("/offline");
  expect(cachedUrls.filter((url) => url.includes(".worker.")).length).toBe(10);
  for (const asset of onDemandOfflineAssets) {
    expect(cachedUrls).not.toContain(asset);
  }
  expect(cachedUrls.some((url) => /\.(?:woff|woff2)$/u.test(url))).toBe(false);
  expect(cachedUrls.some((url) => url.endsWith("/_buildManifest.js"))).toBe(
    false,
  );
  expect(cachedUrls.some((url) => url.endsWith("/_ssgManifest.js"))).toBe(
    false,
  );
  expect(
    cachedUrls.some((url) => url.endsWith("/_clientMiddlewareManifest.js")),
  ).toBe(false);

  const onDemandStaticAssets = [
    "/icons/icon-192.png",
    clientMiddlewareManifest,
  ];
  await page.evaluate(async (assets) => {
    const responses = await Promise.all(assets.map((asset) => fetch(asset)));
    if (responses.some((response) => !response.ok)) {
      throw new Error("Unable to cache on-demand static assets");
    }
  }, onDemandStaticAssets);
  await expect
    .poll(() =>
      page.evaluate(async (assets) => {
        const cache = await caches.open("it-tools-static");
        const matches = await Promise.all(
          assets.map(async (asset) => Boolean(await cache.match(asset))),
        );
        return matches.every(Boolean);
      }, onDemandStaticAssets),
    )
    .toBe(true);

  await page.evaluate(async (manifests) => {
    const responses = await Promise.all(
      manifests.map((manifest) => fetch(manifest)),
    );
    if (responses.some((response) => !response.ok)) {
      throw new Error("Unable to cache localized manifests");
    }
  }, onDemandManifests);
  await expect
    .poll(() =>
      page.evaluate(async (manifests) => {
        const names = await caches.keys();
        const matches = await Promise.all(
          manifests.map(async (manifest) => {
            for (const name of names) {
              const cache = await caches.open(name);
              if (await cache.match(manifest)) return true;
            }
            return false;
          }),
        );
        return matches.every(Boolean);
      }, onDemandManifests),
    )
    .toBe(true);

  await context.setOffline(true);
  expect(
    await page.evaluate(async (manifests) => {
      const responses = await Promise.all(
        manifests.map((manifest) => fetch(manifest)),
      );
      return responses.every((response) => response.ok);
    }, onDemandManifests),
  ).toBe(true);
  expect(
    await page.evaluate(async (assets) => {
      const responses = await Promise.all(assets.map((asset) => fetch(asset)));
      return responses.every((response) => response.ok);
    }, onDemandStaticAssets),
  ).toBe(true);
});

test("renders every tool and preserves workspace navigation offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  test.setTimeout(240_000);

  await installOfflinePack(page);
  await page.locator("summary").filter({ hasText: "Browse all tools" }).click();
  await page
    .getByRole("button", { name: "Add to favorites: JSON Formatter" })
    .click();
  await page.goto("/en/tools/json-formatter");
  await context.setOffline(true);
  await expect(page.getByRole("status")).toHaveText("Offline");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "JSON Formatter",
  );
  await expect(page.locator("[data-offline-tool-shell]")).toHaveCount(0);

  await page.goto("/en/tools/yaml-formatter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "YAML Formatter",
  );
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "yaml-formatter",
  );

  for (const [slug, name] of tools) {
    await page.goto(`/en/tools/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  }

  const lastTool = toolRegistry.at(-1);
  expect(lastTool).toBeDefined();
  if (!lastTool) throw new Error("The tool registry cannot be empty");
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(`/zh/tools/${lastTool.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    lastTool.name.zh,
  );
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-locale",
    "zh",
  );

  for (const tool of toolRegistry) {
    await page.goto(`/zh/tools/${tool.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      tool.name.zh,
    );
  }

  await page.goto("/en/tools/secure-generator");
  await page.getByRole("combobox", { name: "Type" }).click();
  await page.getByRole("option", { name: "Passphrase" }).click();
  await page.getByLabel("Separator").click();
  await page.getByRole("option", { name: "Underscore" }).click();
  await page.getByRole("button", { name: "Generate securely" }).click();
  await expect(
    page.getByRole("textbox", { name: "Generated values" }),
  ).toHaveFieldValue(/^[a-z-]+(?:_[a-z-]+){5}$/u);

  await page.goto("/en/tools/hash-hmac");
  await page.getByLabel("UTF-8 text").fill("offline hash");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Digest result" }),
  ).toHaveFieldValue(/^[0-9a-f]{64}$/u);
  await page.goto("/en/tools/sri-integrity");
  await page.getByLabel("Resource text (UTF-8)").fill("offline sri");
  await page.getByRole("button", { name: "Generate metadata" }).click();
  await expect(page.getByLabel("Computed SRI metadata")).toHaveFieldValue(
    /^sha384-[A-Za-z0-9+/]{64}$/u,
  );

  await page.goto("/en/tools/http-header-analyzer");
  await page
    .getByLabel("HTTP field section")
    .fill("Set-Cookie: offline=value; Path=/; SameSite=None");
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByText("SAMESITE_NONE_WITHOUT_SECURE")).toBeVisible();
  await expect(page.getByText("[hidden]")).toBeVisible();

  await page.goto("/en/tools/cache-control-analyzer");
  await page
    .getByLabel("HTTP fields containing Cache-Control")
    .fill("Cache-Control: public, max-age=60, s-maxage=120");
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByText("60 seconds")).toBeVisible();
  await expect(page.getByText("120 seconds")).toBeVisible();

  await page.goto("/en/tools/cors-analyzer");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(
    page.getByText("The modeled CORS checks allow script access."),
  ).toBeVisible();

  await page.goto("/en/tools/unix-permissions");
  await page.getByLabel("Permission mode").fill("4755");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Four-digit octal" }),
  ).toHaveFieldValue("4755");
  await expect(
    page.getByRole("textbox", { name: "Symbolic permissions" }),
  ).toHaveFieldValue("rwsr-xr-x");

  await page.goto("/en/tools/semver");
  await page.getByLabel("Left version").fill("1.0.0+offline");
  await page.getByLabel("Right version").fill("1.0.0+cached");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(
    page.getByRole("textbox", { name: "Comparison value" }),
  ).toHaveFieldValue("0");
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

  await page.goto("/en/tools/cron");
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

  await page.goto("/en/tools/unix-time-converter");
  await page.getByLabel("Time value").fill("1704067200.123");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Unix milliseconds" }),
  ).toHaveFieldValue("1704067200123");
  await expect(
    page.getByRole("textbox", { name: "ISO 8601 (UTC)" }),
  ).toHaveFieldValue("2024-01-01T00:00:00.123Z");

  await page.goto("/en/tools/time-zone-converter");
  await page.getByRole("combobox", { name: "Source time zone" }).click();
  await page.getByPlaceholder("Search IANA time zones…").fill("Asia/Shanghai");
  await page
    .getByRole("option", { name: "Asia/Shanghai", exact: true })
    .click();
  await page.getByLabel("Local date and time").fill("2024-01-01T08:30:00.007");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Absolute instant (ISO 8601)" }),
  ).toHaveFieldValue("2024-01-01T00:30:00.007Z");

  await page.goto("/en/tools/date-difference");
  await page.getByLabel("Start date").fill("2023-01-31");
  await page.getByLabel("End date").fill("2023-02-28");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Signed total days" }),
  ).toHaveFieldValue("28");
  await expect(
    page.getByRole("textbox", { name: "Calendar span" }),
  ).toHaveFieldValue("0 years, 1 months, 0 days");
  await page.goto("/zh/tools/date-difference");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "日期差与年龄计算",
  );

  await page.goto("/en/tools/business-day");
  await page.getByLabel("Start date").fill("2024-07-01");
  await page.getByLabel("End date").fill("2024-07-07");
  await page.getByLabel("Holidays").fill("2024-07-04");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Business days" }),
  ).toHaveFieldValue("4");
  await expect(
    page.getByRole("textbox", { name: "Weekend days" }),
  ).toHaveFieldValue("2");
  await expect(
    page.getByRole("textbox", { name: "Holiday days" }),
  ).toHaveFieldValue("1");
  await page.goto("/zh/tools/business-day");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "工作日计算",
  );

  await page.goto("/en/tools/countdown");
  await page.getByRole("combobox", { name: "Target time zone" }).click();
  await page.getByPlaceholder("Search IANA time zones…").fill("UTC");
  await page.getByRole("option", { name: "UTC", exact: true }).click();
  await page
    .getByLabel("Target local date and time")
    .fill("2099-01-01T00:00:00");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Until target", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Target instant" }),
  ).toHaveFieldValue("2099-01-01T00:00:00.000Z");
  await page.goto("/zh/tools/countdown");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("倒计时");

  await page.goto("/en/tools/otp-workbench");
  await page.getByLabel("Base32 shared secret").fill("JBSWY3DPEHPK3PXP");
  await page.getByLabel("Issuer").fill("Offline");
  await page.getByLabel("Account label").fill("alice");
  await expect(page.getByLabel("Current code")).toHaveText(/^\d{6}$/u);
  await page.getByRole("button", { name: "Show setup QR code" }).click();
  await expect(
    page.getByAltText("QR code containing the OTP setup"),
  ).toBeVisible();

  await page.goto("/en/tools/key-pair-workbench");
  await page.getByRole("button", { name: "Generate key pair" }).click();
  await expect(page.getByText(/^[A-Za-z0-9_-]{43}$/u)).toBeVisible();
  await expect(page.getByLabel("Public key JWK")).toHaveFieldValue(
    /"kty": "EC"/u,
  );

  const privateJwk = await page.evaluate(async () => {
    const pair = (await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;
    return JSON.stringify(
      await crypto.subtle.exportKey("jwk", pair.privateKey),
    );
  });
  await page.goto("/en/tools/digital-signature");
  await page.getByLabel("Message to sign").fill("offline signature");
  await page.getByLabel("Private JWK or PKCS#8 PEM").fill(privateJwk);
  await page.getByRole("button", { name: "Generate signature" }).click();
  await expect(
    page.getByText("Signature generated and self-verified"),
  ).toBeVisible();
  await expect(page.getByLabel("Detached signature")).toHaveFieldValue(
    /^[A-Za-z0-9+/]+=*$/u,
  );

  await page.goto("/en");
  await expect(page.getByRole("region", { name: "Favorites" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Recently visited" }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Search JSON/).fill("schema");
  await page.getByRole("option", { name: /JSON Schema & Mock/ }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json-schema-mock$/);

  await page.goto("/en/tools/json-formatter");
  await page
    .getByLabel("Related tools")
    .getByRole("link", { name: "Data Diff & Patch" })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/data-diff$/);
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page).toHaveURL(/\/zh\/tools\/data-diff$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "数据 Diff 与 Patch",
  );

  await page.goto("/not-cached-anywhere");
  await expect(
    page.getByRole("heading", { name: "This page is not cached yet" }),
  ).toBeVisible();
});

test("keeps localized help readable offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/help");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Help & feedback",
  );
  await expect(
    page.getByRole("heading", { name: "Local, offline, and private" }),
  ).toBeVisible();

  await page.goto("/en/help?tool=json-formatter");
  await expect(page).toHaveURL(/\/en\/help\?tool=json-formatter$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Help & feedback",
  );
});

test("keeps recommendations honest when opening a cached tool offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en");
  await page
    .getByRole("textbox", { name: "Text to recognize" })
    .fill('{"offlineRecommendation":true}');
  await expect(page.getByText("Detected as JSON")).toBeVisible();
  await expect(
    page.getByText(/You are offline\. Recommendations still work/u),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open tool: JSON Formatter" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/u);
  await expect(page.getByRole("textbox", { name: /Input/u })).not.toContainText(
    '"offlineRecommendation":true',
  );
});

test("keeps structured edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/json-formatter");
  const input = page.getByRole("textbox", { name: /Input/u });
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  await input.fill('{"offlineUndo":true}');
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(input).not.toContainText("offlineUndo");
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(input).toContainText("offlineUndo");
});

test("imports a structured text file while offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/json-formatter");
  await page.getByLabel("Choose file · JSON").setInputFiles({
    name: "offline.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"offlineImport":true}'),
  });
  await expect(page.getByRole("textbox", { name: /Input/u })).toContainText(
    '"offlineImport":true',
  );
});

test("imports a code file with confirmation while offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/code-formatter");
  await page.getByLabel("Upload code file").setInputFiles({
    name: "offline.js",
    mimeType: "text/javascript",
    buffer: Buffer.from('const offlineImport="CODE_OFFLINE_42"'),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “Code input”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(page.getByRole("textbox", { name: /Input/u })).toContainText(
    "CODE_OFFLINE_42",
  );
});

test("imports a shared text file with confirmation while offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/text-case-converter");
  await page.getByLabel("Upload text file").setInputFiles({
    name: "offline.log",
    mimeType: "text/plain",
    buffer: Buffer.from("SHARED_TEXT_OFFLINE_42"),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “Input”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(page.getByRole("textbox", { name: "Input" })).toContainText(
    "SHARED_TEXT_OFFLINE_42",
  );
});

test("imports a custom text file with confirmation while offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/url-encoder");
  await page.getByLabel("Upload text file").setInputFiles({
    name: "offline.uri",
    mimeType: "text/uri-list",
    buffer: Buffer.from("?offline=CUSTOM_TEXT_OFFLINE_42"),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “Input”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Query string" }).click();
  await page.getByRole("button", { name: "Parse" }).click();
  await expect(page.getByLabel("Value 1")).toHaveFieldValue(
    "CUSTOM_TEXT_OFFLINE_42",
  );
});

test("imports a sensitive JSON package with confirmation while offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/aes-gcm");
  await page.getByLabel("Operation").click();
  await page.getByRole("option", { name: "Decrypt" }).click();
  await page.getByLabel("AES-GCM JSON package").fill("existing");
  await page.getByLabel("Import JSON package").setInputFiles({
    name: "offline.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"offline":"SENSITIVE_JSON_OFFLINE_42"}'),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “AES-GCM JSON package”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await expect(page.getByLabel("AES-GCM JSON package")).toContainText(
    "SENSITIVE_JSON_OFFLINE_42",
  );
});

test("keeps advanced data edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/query-transform-lab");
  const input = page.getByRole("textbox", { name: "Input", exact: true });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" }).first();
  const undo = toolbar.getByRole("button", { name: "Undo" });
  const redo = toolbar.getByRole("button", { name: "Redo" });
  await input.fill('{"offlineAdvancedHistory":true}');
  await undo.click();
  await expect(input).not.toContainText("offlineAdvancedHistory");
  await redo.click();
  await expect(input).toContainText("offlineAdvancedHistory");
});

test("keeps advanced text edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/merge-conflict-resolver");
  const input = page.getByRole("textbox", { name: "Conflicted text" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  const undo = toolbar.getByRole("button", { name: "Undo" });
  const redo = toolbar.getByRole("button", { name: "Redo" });
  await input.fill("offlineAdvancedTextHistory");
  await undo.click();
  await expect(input).not.toContainText("offlineAdvancedTextHistory");
  await redo.click();
  await expect(input).toContainText("offlineAdvancedTextHistory");
});

test("keeps shared, custom, and diff edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);

  const cases = [
    ["text-case-converter", "Input", 0, "offlineSharedTextHistory"],
    ["text-diff", "Changed", 1, "offlineTextDiffHistory"],
    ["text-escape", "Input", 0, "offlineEscapeHistory"],
    ["text-generator", "Input", 0, "offlineGeneratorHistory"],
    ["url-encoder", "Input", 0, "offlineUrlHistory"],
    ["punycode-converter", "Domain or label", 0, "offlinePunycodeHistory"],
  ] as const;
  for (const [slug, label, toolbarIndex, marker] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const input = page.getByRole("textbox", { name: label });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await input.fill(marker);
    await undo.click();
    await expect(input).not.toContainText(marker);
    await redo.click();
    await expect(input).toContainText(marker);
  }
});

test("keeps developer text edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);

  const cases = [
    [
      "commit-message-builder",
      "Body (optional)",
      0,
      "offlineCommitBodyHistory",
    ],
    [
      "conventional-commit-validator",
      "Conventional Commit message",
      0,
      "offlineCommitValidatorHistory",
    ],
    ["curl-request-converter", "cURL command", 0, "offlineCurlHistory"],
  ] as const;

  async function verifyEditor(
    label: string,
    toolbarIndex: number,
    marker: string,
  ) {
    const input = page.getByRole("textbox", { name: label });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await input.fill(marker);
    await undo.click();
    await expect(input).not.toContainText(marker);
    await redo.click();
    await expect(input).toContainText(marker);
  }

  for (const [slug, label, toolbarIndex, marker] of cases) {
    await page.goto(`/en/tools/${slug}`);
    await verifyEditor(label, toolbarIndex, marker);
  }

  await page.goto("/en/tools/git-command-builder");
  await page.getByRole("combobox", { name: "Workflow" }).click();
  await page.getByRole("option", { name: "Stage and commit" }).click();
  await verifyEditor(
    "Conventional Commit message",
    0,
    "offlineGitMessageHistory",
  );
  await verifyEditor(
    "Pathspecs (one per line)",
    1,
    "offlineGitPathspecHistory",
  );
});

test("keeps DevOps configuration edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);

  const cases = [
    ["env-inspector", "dotenv input", "offlineEnvHistory"],
    ["dockerfile-analyzer", "Dockerfile input", "offlineDockerfileHistory"],
    [
      "docker-compose-analyzer",
      "Docker Compose YAML input",
      "offlineComposeHistory",
    ],
    [
      "kubernetes-manifest-analyzer",
      "Kubernetes YAML input",
      "offlineKubernetesHistory",
    ],
  ] as const;

  for (const [slug, label, marker] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const input = page.getByRole("textbox", { name: label });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" });
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await input.fill(marker);
    await undo.click();
    await expect(input).not.toContainText(marker);
    await redo.click();
    await expect(input).toContainText(marker);
  }
});

test("keeps HTTP configuration edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);

  const cases = [
    [
      "cache-control-analyzer",
      "HTTP fields containing Cache-Control",
      0,
      "offlineCacheControlHistory",
    ],
    ["cors-analyzer", "Response CORS fields", 0, "offlineCorsResponseHistory"],
    [
      "cors-analyzer",
      "Request fields (optional)",
      1,
      "offlineCorsRequestHistory",
    ],
    [
      "http-header-analyzer",
      "HTTP field section",
      0,
      "offlineHttpHeaderHistory",
    ],
    [
      "http-request-builder",
      "Raw body (optional)",
      0,
      "offlineHttpBodyHistory",
    ],
  ] as const;

  for (const [slug, label, toolbarIndex, marker] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const input = page.getByRole("textbox", { name: label });
    const toolbar = page
      .getByRole("toolbar", { name: "Edit history" })
      .nth(toolbarIndex);
    const undo = toolbar.getByRole("button", { name: "Undo" });
    const redo = toolbar.getByRole("button", { name: "Redo" });
    await input.fill(marker);
    await undo.click();
    await expect(input).not.toContainText(marker);
    await redo.click();
    await expect(input).toContainText(marker);
  }
});

test("keeps remaining explicit text edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);

  const cases = [
    [
      "database-connection-inspector",
      "Database connection string",
      "offlineDatabaseConnectionHistory",
    ],
    ["gitignore-generator", "Custom patterns", "offlineGitignoreHistory"],
  ] as const;
  for (const [slug, label, marker] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const input = page.getByRole("textbox", { name: label });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" });
    await input.fill(marker);
    await toolbar.getByRole("button", { name: "Undo" }).click();
    await expect(input).not.toContainText(marker);
    await toolbar.getByRole("button", { name: "Redo" }).click();
    await expect(input).toContainText(marker);
  }

  await page.goto("/en/tools/request-code-generator");
  await page.getByRole("checkbox", { name: "Include request body" }).click();
  const body = page.getByRole("textbox", { name: "Raw body" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  await body.fill("offlineRequestCodeBodyHistory");
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(body).not.toContainText("offlineRequestCodeBodyHistory");
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await expect(body).toContainText("offlineRequestCodeBodyHistory");
});

test("keeps line-oriented calculation edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);

  const cases = [
    ["business-day", "Holidays", "2099-01-01"],
    ["cidr-matcher", "IP addresses (one per line)", "203.0.113.42"],
  ] as const;
  for (const [slug, label, marker] of cases) {
    await page.goto(`/en/tools/${slug}`);
    const input = page.getByRole("textbox", { name: label });
    const toolbar = page.getByRole("toolbar", { name: "Edit history" });
    await input.fill(marker);
    await toolbar.getByRole("button", { name: "Undo" }).click();
    await expect(input).not.toContainText(marker);
    await toolbar.getByRole("button", { name: "Redo" }).click();
    await expect(input).toContainText(marker);
  }

  await page.goto("/en/tools/math-calculator");
  await page.getByLabel("Calculation category").click();
  await page.getByRole("option", { name: "Average", exact: true }).click();
  const values = page.getByRole("textbox", { name: "Value list" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  await values.fill("42.4242");
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(values).not.toContainText("42.4242");
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await expect(values).toContainText("42.4242");
});

test("keeps Unicode inspection edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/unicode-inspector");
  await page.getByRole("button", { name: "Invisible characters" }).click();
  const input = page.getByRole("textbox", { name: "Text to inspect" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  await input.fill("UNICODE_OFFLINE_HISTORY\u200b");
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(input).not.toContainText("UNICODE_OFFLINE_HISTORY");
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await expect(input).toContainText("UNICODE_OFFLINE_HISTORY");
});

test("keeps Base text edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/base-encoder");
  const input = page.getByRole("textbox", { name: "Input", exact: true });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  await input.fill("BASE_OFFLINE_HISTORY");
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(input).not.toContainText("BASE_OFFLINE_HISTORY");
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await expect(input).toContainText("BASE_OFFLINE_HISTORY");
});

test("keeps Mail text edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/mail-encoding");
  const input = page.getByRole("textbox", { name: "Input", exact: true });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  await input.fill("MAIL_OFFLINE_HISTORY");
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(input).not.toContainText("MAIL_OFFLINE_HISTORY");
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await expect(input).toContainText("MAIL_OFFLINE_HISTORY");
});

test("keeps Compression text edit history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/compression");
  const input = page.getByRole("textbox", { name: "Text to compress" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" });
  await input.fill("COMPRESSION_OFFLINE_HISTORY");
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(input).not.toContainText("COMPRESSION_OFFLINE_HISTORY");
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await expect(input).toContainText("COMPRESSION_OFFLINE_HISTORY");
});

test("keeps Binary Serialization history available offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/binary-serialization");
  const input = page.getByRole("textbox", { name: "Extended JSON input" });
  const toolbar = page.getByRole("toolbar", { name: "Edit history" }).nth(1);
  await input.fill('{"marker":"SERIALIZATION_OFFLINE_HISTORY"}');
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(input).not.toContainText("SERIALIZATION_OFFLINE_HISTORY");
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await expect(input).toContainText("SERIALIZATION_OFFLINE_HISTORY");
});

test("keeps the Pro value and regional boundary readable offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/pro");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Local work stays free. Pay only for connected capabilities.",
  );
  await expect(page.getByText("USD 5 / month")).toBeVisible();
  await expect(page.getByText("Two isolated regions")).toBeVisible();
});

test("creates and reloads a saved workflow offline", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/workflows");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Saved workflows",
  );
  await page.getByLabel("Workflow name").fill("Offline JSON path");
  await page.getByRole("combobox").click();
  await page
    .getByRole("option", { name: "JSON Formatter", exact: true })
    .click();
  await page.getByRole("combobox").click();
  await page
    .getByRole("option", { name: "YAML Formatter", exact: true })
    .click();
  await page.getByRole("button", { name: "Save workflow" }).click();
  await expect(
    page.getByRole("heading", { name: "Offline JSON path", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Offline JSON path", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start workflow" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json-formatter$/);
  const progress = page.getByRole("region", {
    name: "Workflow progress: Offline JSON path",
  });
  await expect(progress).toContainText("Step 1 of 2");
  await page.getByRole("textbox", { name: /Input/ }).fill('{"offline":true}');
  await page.getByRole("button", { name: "Format", exact: true }).click();
  await progress
    .getByRole("button", { name: "Send to YAML Formatter" })
    .click();
  await expect(page).toHaveURL(/\/en\/tools\/yaml-formatter$/);
  await expect(page.getByRole("textbox", { name: /Input/ })).toContainText(
    '"offline": true',
  );
  await expect(
    page.getByRole("region", {
      name: "Workflow progress: Offline JSON path",
    }),
  ).toContainText("Step 2 of 2");
});

test("runs the .env Inspector from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/env-inspector");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "env-inspector",
  );
  await page
    .getByLabel("dotenv input")
    .fill("PUBLIC_NAME=offline-value\nAPI_TOKEN=offline-secret");
  await page.getByRole("button", { name: "Inspect" }).click();
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Inspection results" }),
  });
  await expect(results.getByText("[hidden]")).toHaveCount(2);
  await expect(results.getByText("DOTENV_SENSITIVE_VALUE")).toBeVisible();
  await expect(results.getByText("offline-value")).toHaveCount(0);
  await expect(results.getByText("offline-secret")).toHaveCount(0);
});

test("runs a Hash file batch from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/hash-hmac");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "hash-hmac",
  );
  await chooseSelectOption(page, page.getByLabel("Input type"), "File batch");
  await page.getByLabel("Choose batch files").setInputFiles([
    {
      name: "offline-first.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("PWA_PRIVATE_BATCH_93"),
    },
    {
      name: "offline-copy.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("PWA_PRIVATE_BATCH_93"),
    },
  ]);
  await page.getByRole("button", { name: "Calculate batch" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(page.getByText("1 candidate duplicate group")).toBeVisible();
  const localStorage = await page.evaluate(() =>
    JSON.stringify({ ...window.localStorage }),
  );
  expect(localStorage).not.toContain("PWA_PRIVATE_BATCH_93");
  expect(localStorage).not.toContain("offline-first.bin");
});

test("runs an SRI file batch from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/sri-integrity");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "sri-integrity",
  );
  await chooseSelectOption(page, page.getByLabel("Input type"), "File batch");
  await page.getByLabel("Choose SRI batch files").setInputFiles([
    {
      name: "offline-app.js",
      mimeType: "application/javascript",
      buffer: Buffer.from("PWA_PRIVATE_SRI_BATCH_14"),
    },
    {
      name: "offline-style.css",
      mimeType: "text/css",
      buffer: Buffer.from("PWA_PRIVATE_SRI_STYLE_14"),
    },
  ]);
  await page.getByRole("button", { name: "Generate batch metadata" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(page.getByText(/^sha384-/u)).toHaveCount(2);
  const localStorage = await page.evaluate(() =>
    JSON.stringify({ ...window.localStorage }),
  );
  expect(localStorage).not.toContain("PWA_PRIVATE_SRI_BATCH_14");
  expect(localStorage).not.toContain("offline-app.js");
});

test("runs the Database Connection Inspector from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/database-connection-inspector");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "database-connection-inspector",
  );
  await page
    .getByLabel("Database connection string")
    .fill(
      "postgresql://offline-user:offline-secret@offline-host.example/app?sslmode=disable",
    );
  await page.getByRole("button", { name: "Inspect" }).click();
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Inspection results" }),
  });
  await expect(results.getByText("[hidden]")).toHaveCount(6);
  await expect(results.getByText("CONNECTION_TLS_DISABLED")).toBeVisible();
  await expect(results.getByText("offline-user")).toHaveCount(0);
  await expect(results.getByText("offline-secret")).toHaveCount(0);
  await expect(results.getByText("offline-host.example")).toHaveCount(0);
});

test("runs the SQL DDL Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/sql-ddl-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "sql-ddl-generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate DDL" }).click();
  const output = page.getByRole("textbox", { name: "Generated SQL DDL" });
  await expect(output).toContainText('CREATE TABLE "orders"');
  await expect(output).toContainText('PRIMARY KEY ("tenant_id", "order_id")');
});

test("runs Data to SQL from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/data-to-sql");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "data-to-sql",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate SQL" }).click();
  const output = page.getByRole("textbox", { name: "Generated SQL INSERT" });
  await expect(output).toContainText('INSERT INTO "people"');
  await expect(output).toContainText("('Ada', TRUE, 98.5)");
});

test("runs the PDF Merger from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  const first = await PDFDocument.create();
  first.addPage([200, 300]);
  const second = await PDFDocument.create();
  second.addPage([300, 400]);
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/pdf-merger");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "pdf-merger",
  );
  await page.getByLabel("Add PDFs").setInputFiles([
    {
      name: "offline-first.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await first.save()),
    },
    {
      name: "offline-second.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await second.save()),
    },
  ]);
  await page.getByRole("button", { name: "Merge PDFs" }).click();
  await expect(page.getByText("2 pages")).toBeVisible();
  await expect(page.getByText("merged.pdf", { exact: true })).toBeVisible();
});

test("runs the PDF Page Extractor from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  const source = await PDFDocument.create();
  source.addPage([200, 300]);
  source.addPage([300, 400]);
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/pdf-page-extractor");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "pdf-page-extractor",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "offline.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByLabel("Pages and ranges").fill("2-1");
  await page.getByRole("button", { name: "Extract pages" }).click();
  await expect(page.getByText("2, 1")).toBeVisible();
  await expect(
    page.getByText("extracted-pages.pdf", { exact: true }),
  ).toBeVisible();
});

test("runs the PDF Page Organizer from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  const source = await PDFDocument.create();
  source.addPage([200, 300]);
  source.addPage([300, 400]);
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/pdf-page-organizer");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "pdf-page-organizer",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "offline.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByLabel("Page instructions").fill("2@90,1");
  await page.getByRole("button", { name: "Organize pages" }).click();
  await expect(page.getByText(/Output 1.*source 2.*final 90/)).toBeVisible();
  await expect(
    page.getByText("organized-pages.pdf", { exact: true }),
  ).toBeVisible();
});

test("runs the Gitignore Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/gitignore-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "gitignore-generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate .gitignore" }).click();
  await expect(page.getByTestId("gitignore-output")).toContainText(
    "node_modules/",
  );
  await expect(page.getByTestId("gitignore-output")).toContainText(
    "!.vscode/settings.json",
  );
});

test("runs the Conventional Commit Validator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/conventional-commit-validator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "conventional-commit-validator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Validate commit message" }).click();
  await expect(page.getByTestId("conventional-commit-result")).toContainText(
    "Valid",
  );
});

test("runs the Commit Message Builder from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/commit-message-builder");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "commit-message-builder",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Build commit message" }).click();
  await expect(page.getByTestId("commit-message-result")).toContainText(
    "feat(parser)!",
  );
});

test("runs the Git Command Builder from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/git-command-builder");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "git-command-builder",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Build Git commands" }).click();
  await expect(page.getByTestId("git-command-result")).toContainText(
    "git switch --create",
  );
});

test("runs the SVG Sanitizer from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/svg-sanitizer");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "svg-sanitizer",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByLabel("Upload SVG file").setInputFiles({
    name: "offline.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="4" cy="4" r="3"/></svg>',
    ),
  });
  await expect(
    page.getByRole("dialog", { name: "Replace “SVG source”?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Sanitize SVG" }).click();
  await expect(page.getByTestId("svg-sanitizer-result")).toContainText(
    "No removals were required",
  );
});

test("runs the SVG Formatter from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/svg-formatter-minifier");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "svg-formatter-minifier",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Minified" }).click();
  await page.getByRole("button", { name: "Process SVG" }).click();
  await expect(page.getByTestId("svg-formatter-result")).toContainText(
    "Source matched the allowlist",
  );
});

test("runs the SVG Converter PNG worker from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/svg-converter");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "svg-converter",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "PNG" }).click();
  await page.getByLabel("PNG width").fill("128");
  await page.getByLabel("PNG height").fill("96");
  await page.getByRole("button", { name: "Convert SVG" }).click();
  await expect(page.getByTestId("svg-converter-result")).toContainText(
    "128 × 96",
    { timeout: 15_000 },
  );
});

test("runs the EditorConfig Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/editorconfig-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "editorconfig-generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate .editorconfig" }).click();
  await expect(page.getByTestId("editorconfig-output")).toContainText("[*.go]");
});

test("runs the Prettier Config Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/prettier-config-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "prettier-config-generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate Prettier config" }).click();
  await expect(page.getByTestId("prettier-config-output")).toContainText(
    "export default config",
  );
});

test("runs the ESLint Config Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/eslint-config-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "eslint-config-generator",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Generate ESLint config" }).click();
  await expect(page.getByTestId("eslint-config-output")).toContainText(
    "tseslint.configs.strict",
  );
});

test("runs the PDF Metadata Inspector from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([200, 300]);
  source.setTitle("Offline metadata");
  const input = Buffer.from(await source.save());
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/pdf-metadata-inspector");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "pdf-metadata-inspector",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "offline-metadata.pdf",
    mimeType: "application/pdf",
    buffer: input,
  });
  await page.getByRole("button", { name: "Inspect metadata" }).click();
  await expect(page.getByText("Offline metadata")).toBeVisible();
});

test("runs the PDF Metadata Remover from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([200, 300]);
  source.setTitle("Offline private metadata");
  const input = Buffer.from(await source.save());
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/pdf-metadata-remover");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "pdf-metadata-remover",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "offline-private-metadata.pdf",
    mimeType: "application/pdf",
    buffer: input,
  });
  await page.getByRole("button", { name: "Remove metadata" }).click();
  await expect(page.getByText("Info removed")).toBeVisible();
  await expect(
    page
      .getByTestId("pdf-metadata-remove-result")
      .getByText("metadata-cleared.pdf", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await page
    .getByRole("dialog", { name: "Continuous workspace" })
    .getByRole("button", { name: "PDF Metadata Inspector" })
    .click();
  await expect(page).toHaveURL("/en/tools/pdf-metadata-inspector");
  await expect(
    page.getByText("metadata-cleared.pdf", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Inspect metadata" }).click();
  await expect(page.getByText("Offline private metadata")).toHaveCount(0);
  await expect(page.getByText("Catalog XMP: not found")).toBeVisible();
});

test("runs PDF Text Watermark from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([300, 400]);
  const input = Buffer.from(await source.save());
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/pdf-text-watermark");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "pdf-text-watermark",
  );
  await page.getByLabel("Choose PDF").setInputFiles({
    name: "offline-watermark.pdf",
    mimeType: "application/pdf",
    buffer: input,
  });
  await page.getByLabel("Watermark text").fill("OFFLINE DRAFT");
  await page.getByRole("button", { name: "Add text watermark" }).click();
  await expect(
    page
      .getByTestId("pdf-text-watermark-result")
      .getByText("watermarked.pdf", { exact: true }),
  ).toBeVisible();
});

test("runs Secret Scanner from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/secret-scanner");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "secret-scanner",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByLabel("Upload text file").setInputFiles({
    name: "offline-private.env",
    mimeType: "text/plain",
    buffer: Buffer.from("API_TOKEN=offline-private-secret"),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Scan for secrets" }).click();
  await expect(page.getByTestId("secret-scan-result")).toContainText(
    "Sensitive assignment",
  );
});

test("runs Personal Data Scanner from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/personal-data-scanner");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "personal-data-scanner",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page
    .getByRole("button", { name: "Scan personal data candidates" })
    .click();
  await expect(page.getByTestId("personal-data-scan-result")).toContainText(
    "Email candidate",
  );
});

test("runs Text Redactor from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/text-redactor");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "text-redactor",
  );
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: "Redact text" }).click();
  await expect(page.getByLabel("Redacted text")).toHaveFieldValue(
    /\[REDACTED_BEARER_TOKEN\]/,
  );
});

test("runs the Image Resizer from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/image-resizer");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "image-resizer",
  );
  const offlinePng = await createTransparentPng(page);
  await page.getByLabel("Choose image").setInputFiles([
    {
      name: "offline-first.png",
      mimeType: "image/png",
      buffer: offlinePng,
    },
    {
      name: "offline-second.png",
      mimeType: "image/png",
      buffer: offlinePng,
    },
  ]);
  await page.getByLabel("Target width").fill("4");
  await page.getByLabel("Target height").fill("2");
  await page.getByLabel("Resize mode").click();
  await page.getByRole("option", { name: "Stretch to exact size" }).click();
  await page.getByRole("button", { name: "Resize 2 images" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  const batchDownloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download 2 successful results (ZIP)" })
    .click();
  const batchDownload = await batchDownloadEvent;
  expect(batchDownload.suggestedFilename()).toBe("resized-images.zip");
  const batchStream = await batchDownload.createReadStream();
  const batchChunks: Buffer[] = [];
  for await (const chunk of batchStream) batchChunks.push(Buffer.from(chunk));
  const resizedFiles = unzipSync(new Uint8Array(Buffer.concat(batchChunks)));
  expect(Object.keys(resizedFiles)).toEqual([
    "resized-image-001.png",
    "resized-image-002.png",
  ]);
  await page.getByRole("button", { name: "Clear" }).click();
  await page.getByLabel("Choose image").setInputFiles({
    name: "offline.png",
    mimeType: "image/png",
    buffer: offlinePng,
  });
  await page.getByLabel("Target width").fill("4");
  await page.getByLabel("Target height").fill("2");
  await page.getByLabel("Resize mode").click();
  await page.getByRole("option", { name: "Stretch to exact size" }).click();
  await page.getByRole("button", { name: "Resize image" }).click();
  await expect(page.getByText("4 × 2", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Resized result" })).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await page
    .getByRole("dialog", { name: "Continuous workspace" })
    .getByRole("button", { name: "Image Compressor" })
    .click();
  await expect(page).toHaveURL("/en/tools/image-compressor");
  await expect(
    page.getByText("resized-image.png", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Compress image" }).click();
  await expect(
    page.getByRole("img", { name: "Compressed result" }),
  ).toBeVisible();
});

test("runs the Favicon Package Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/favicon-package-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "favicon-package-generator",
  );
  await page.getByLabel("Choose image").setInputFiles({
    name: "offline.jpg",
    mimeType: "image/jpeg",
    buffer: await createJpeg(page),
  });
  await page.getByRole("button", { name: "Generate favicon package" }).click();
  await expect(page.getByText("favicon.ico")).toBeVisible();
  await expect(page.getByText("apple-touch-icon.png")).toBeVisible();
});

test("runs the PWA Icon Package Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/pwa-icon-package-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "pwa-icon-package-generator",
  );
  await page.getByLabel("Choose image").setInputFiles({
    name: "offline.jpg",
    mimeType: "image/jpeg",
    buffer: await createJpeg(page),
  });
  await page.getByLabel("Maskable background color").fill("#336699");
  await page.getByRole("button", { name: "Generate PWA icon package" }).click();
  await expect(page.getByText("icon-192.png")).toBeVisible();
  await expect(page.getByText("icon-maskable-512.png")).toBeVisible();
});

test("runs the Image Compressor from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/image-compressor");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "image-compressor",
  );
  const jpeg = await createJpeg(page);
  await page.getByLabel("Choose image").setInputFiles([
    { name: "offline-first.jpg", mimeType: "image/jpeg", buffer: jpeg },
    { name: "offline-second.jpg", mimeType: "image/jpeg", buffer: jpeg },
  ]);
  await page.getByLabel("JPEG / WebP quality").fill("40");
  await page.getByRole("button", { name: "Compress 2 images" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download 2 successful results (ZIP)" })
    .click();
  const stream = await (await downloadEvent).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Object.keys(unzipSync(new Uint8Array(Buffer.concat(chunks))))).toEqual(
    ["compressed-image-001.jpg", "compressed-image-002.jpg"],
  );
});

test("runs the Image Format Converter from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/image-format-converter");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "image-format-converter",
  );
  const png = await createTransparentPng(page);
  await page.getByLabel("Choose image").setInputFiles([
    { name: "offline-first.png", mimeType: "image/png", buffer: png },
    { name: "offline-second.png", mimeType: "image/png", buffer: png },
  ]);
  await page.getByRole("button", { name: "Convert 2 images" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download 2 successful results (ZIP)" })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("converted-images.zip");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Object.keys(unzipSync(new Uint8Array(Buffer.concat(chunks))))).toEqual(
    ["converted-image-001.webp", "converted-image-002.webp"],
  );
});

test("runs Image Crop & Rotate from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/image-crop-rotate");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "image-crop-rotate",
  );
  const jpeg = await createJpeg(page);
  await page.getByLabel("Choose image").setInputFiles([
    { name: "offline-first.jpg", mimeType: "image/jpeg", buffer: jpeg },
    { name: "offline-second.jpg", mimeType: "image/jpeg", buffer: jpeg },
  ]);
  await page.getByLabel("Crop width").fill("4");
  await page.getByLabel("Crop height").fill("3");
  await page.getByLabel("Clockwise rotation").click();
  await page.getByRole("option", { name: "90°" }).click();
  await page.getByRole("button", { name: "Crop and rotate 2 images" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download 2 successful results (ZIP)" })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("cropped-images.zip");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Object.keys(unzipSync(new Uint8Array(Buffer.concat(chunks))))).toEqual(
    ["cropped-image-001.jpg", "cropped-image-002.jpg"],
  );
});

test("runs the Dockerfile analyzer from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/dockerfile-analyzer");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "dockerfile-analyzer",
  );
  await page.getByLabel("Dockerfile input").fill("FROM scratch");
  await page.getByLabel("Upload Dockerfile").setInputFiles({
    name: "Dockerfile",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "FROM alpine:latest\nENV API_TOKEN=offline-secret\nUSER 1000",
    ),
  });
  await page.getByRole("button", { name: "Replace field" }).click();
  await page.getByRole("button", { name: "Analyze" }).click();
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Analysis results" }),
  });
  await expect(results.getByText("[hidden]")).toHaveCount(3);
  await expect(results.getByText("DOCKERFILE_LATEST_BASE_IMAGE")).toBeVisible();
  await expect(
    results.getByText("DOCKERFILE_SECRET_IN_ARG_OR_ENV"),
  ).toBeVisible();
  await expect(results.getByText("offline-secret")).toHaveCount(0);
  await expect(results.getByText("alpine:latest")).toHaveCount(0);
});

test("runs the Docker Compose analyzer from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/docker-compose-analyzer");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "docker-compose-analyzer",
  );
  await page
    .getByLabel("Docker Compose YAML input")
    .fill(
      "services:\n  web:\n    image: nginx:latest\n    environment:\n      API_TOKEN: offline-secret",
    );
  await page.getByRole("button", { name: "Analyze" }).click();
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Analysis results" }),
  });
  await expect(results.getByText("[hidden]")).toHaveCount(2);
  await expect(results.getByText("COMPOSE_LATEST_IMAGE")).toBeVisible();
  await expect(
    results.getByText("COMPOSE_SENSITIVE_ENVIRONMENT"),
  ).toBeVisible();
  await expect(results.getByText("offline-secret")).toHaveCount(0);
  await expect(results.getByText("nginx:latest")).toHaveCount(0);
});

test("runs the Kubernetes analyzer from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/kubernetes-manifest-analyzer");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "kubernetes-manifest-analyzer",
  );
  await page
    .getByLabel("Kubernetes YAML input")
    .fill(
      "apiVersion: v1\nkind: Pod\nmetadata: { name: web }\nspec:\n  containers:\n    - name: web\n      image: nginx:latest\n      env:\n        - name: API_TOKEN\n          value: offline-secret",
    );
  await page.getByRole("button", { name: "Analyze" }).click();
  const results = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Analysis results" }),
  });
  await expect(results.getByText("[hidden]").first()).toBeVisible();
  await expect(results.getByText("K8S_LATEST_IMAGE")).toBeVisible();
  await expect(results.getByText("K8S_SENSITIVE_ENV_VALUE")).toBeVisible();
  await expect(results.getByText("offline-secret")).toHaveCount(0);
  await expect(results.getByText("nginx:latest")).toHaveCount(0);
});

test("runs the IP address inspector from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/ip-address-inspector");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "ip-address-inspector",
  );
  await page.getByRole("textbox", { name: "IP address" }).fill("2001:db8::1");
  await page.getByRole("button", { name: "Inspect" }).click();
  await expect(page.getByText("Documentation", { exact: true })).toBeVisible();
  await expect(
    page.getByText("0x20010db8000000000000000000000001"),
  ).toBeVisible();
});

test("runs the CIDR subnet calculator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/cidr-subnet-calculator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "cidr-subnet-calculator",
  );
  await page
    .getByRole("textbox", { name: "CIDR network" })
    .fill("2001:db8::1/64");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByText("2001:db8::/64")).toBeVisible();
  await expect(
    page.getByText("18446744073709551616", { exact: true }),
  ).toBeVisible();
});

test("runs the IP range converter from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/ip-range-converter");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "ip-range-converter",
  );
  await page.getByRole("textbox", { name: "First address" }).fill("192.0.2.5");
  await page.getByRole("textbox", { name: "Last address" }).fill("192.0.2.14");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.getByText("192.0.2.8/30")).toBeVisible();
  await expect(
    page.getByRole("main").getByText("5", { exact: true }),
  ).toBeVisible();
});

test("runs the CIDR matcher from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/cidr-matcher");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "cidr-matcher",
  );
  await page
    .getByRole("textbox", { name: "Target CIDR" })
    .fill("192.0.2.129/24");
  await page
    .getByRole("textbox", { name: "IP addresses (one per line)" })
    .fill("192.0.2.0\n192.0.3.1");
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.getByText("192.0.2.0/24")).toBeVisible();
  await expect(page.getByText("Match", { exact: true })).toBeVisible();
  await expect(page.getByText("No match", { exact: true })).toBeVisible();
});

test("runs the Meta Tag Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/meta-tag-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "meta-tag-generator",
  );
  await page
    .getByRole("textbox", { name: "Page title" })
    .fill("Offline metadata");
  await page
    .getByRole("textbox", { name: "Canonical URL (optional)" })
    .fill("https://example.com/offline");
  await page.getByRole("button", { name: "Generate tags" }).click();
  await expect(
    page.getByText("<title>Offline metadata</title>", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText(
      '<link rel="canonical" href="https://example.com/offline">',
      { exact: false },
    ),
  ).toBeVisible();
});

test("runs the Web App Manifest Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/web-app-manifest-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "web-app-manifest-generator",
  );
  await page
    .getByRole("textbox", { name: "Application name" })
    .fill("Offline App");
  await page.getByRole("textbox", { name: "Short name" }).fill("Offline");
  await page.getByRole("button", { name: "Generate manifest" }).click();
  await expect(page.getByTestId("manifest-output")).toContainText(
    '"name": "Offline App"',
  );
  await expect(page.getByTestId("manifest-output")).toContainText(
    '"src": "/icons/icon-maskable-512.png"',
  );
});

test("runs the JSON-LD Workbench from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/json-ld-workbench");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "json-ld-workbench",
  );
  await page.getByRole("textbox", { name: "JSON-LD source" }).fill(
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Offline structured data",
    }),
  );
  const history = page.getByRole("toolbar", { name: "Edit history" });
  const undo = history.getByRole("button", { name: "Undo" });
  const redo = history.getByRole("button", { name: "Redo" });
  await undo.click();
  await expect(redo).toBeEnabled();
  await redo.click();
  await page.getByRole("button", { name: "Analyze JSON-LD" }).click();
  await expect(page.getByText("No local structural issues.")).toBeVisible();
  await expect(
    page.getByText("Offline structured data", { exact: true }),
  ).toBeVisible();
});

test("runs the robots.txt Workbench from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/robots-txt-workbench");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "robots-txt-workbench",
  );
  await page
    .getByRole("textbox", { name: "robots.txt source" })
    .fill("User-agent: *\nDisallow: /offline-private/\n");
  await page.getByRole("button", { name: "Analyze robots.txt" }).click();
  await expect(page.getByText("No local structural issues.")).toBeVisible();
  await expect(
    page.getByText("Disallow: /offline-private/", { exact: true }).first(),
  ).toBeVisible();
});

test("runs the Sitemap Workbench from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/sitemap-workbench");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "sitemap-workbench",
  );
  await page
    .getByRole("textbox", { name: "Sitemap XML source" })
    .fill(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/offline</loc></url></urlset>',
    );
  await page.getByRole("button", { name: "Analyze Sitemap XML" }).click();
  await expect(page.getByText("No local structural issues.")).toBeVisible();
  await expect(
    page.getByText("https://example.com/offline", { exact: true }),
  ).toBeVisible();
});

test("runs the URL Inspector from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/url-inspector");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "url-inspector",
  );
  await page
    .getByLabel("Primary URL")
    .fill("https://example.com/offline?q=one&q=two#first");
  await page
    .getByLabel("Comparison URL (optional)")
    .fill("https://example.com/offline?q=one&q=two#second");
  await page.getByRole("button", { name: "Inspect URLs" }).click();
  await expect(page.getByText("Same resource without fragment")).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the HTTP Request Builder from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/http-request-builder");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "http-request-builder",
  );
  await page
    .getByLabel("Absolute HTTP(S) URL")
    .fill("https://example.com/offline?source=url");
  await page.getByLabel("Structured query parameters Name 1").fill("source");
  await page.getByLabel("Structured query parameters Value 1").fill("builder");
  await page.getByLabel("Ordered headers Name 1").fill("X-Offline");
  await page.getByLabel("Ordered headers Value 1").fill("yes");
  await page.getByRole("button", { name: "Build request" }).click();
  await expect(
    page.getByText("GET /offline?source=url&source=builder HTTP/1.1", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the cURL Request Converter from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/curl-request-converter");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "curl-request-converter",
  );
  await page.getByLabel("cURL command").fill(`curl \\
  -H 'X-Offline: yes' \\
  --data-raw 'source=offline' \\
  'https://example.com/offline?preview='`);
  await page.getByRole("button", { name: "Convert cURL" }).click();
  await expect(
    page.getByText("https://example.com/offline?preview=", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("source=offline", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Request Code Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/request-code-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "request-code-generator",
  );
  await page
    .getByLabel("Absolute HTTP(S) URL")
    .fill("https://example.com/offline?source=url");
  await page.getByLabel("Structured query parameters Name 1").fill("source");
  await page
    .getByLabel("Structured query parameters Value 1")
    .fill("generator");
  await page.getByLabel("Ordered headers Name 1").fill("X-Offline");
  await page.getByLabel("Ordered headers Value 1").fill("yes");
  await page.getByRole("button", { name: "Generate code" }).click();
  await expect(page.locator("pre")).toContainText(
    "const response = await fetch",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the QR Code Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/qr-code-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "qr-code-generator",
  );
  await page.getByLabel("UTF-8 text").fill("offline QR payload");
  await page.getByRole("button", { name: "Generate QR code" }).click();
  await expect(page.getByAltText("Generated QR code preview")).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Wi-Fi QR Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/wifi-qr-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "wifi-qr-generator",
  );
  await page.getByLabel("Network name (SSID)").fill("Offline Wi-Fi");
  await page.getByLabel("Wi-Fi password").fill("offline-secret");
  await page.getByRole("button", { name: "Generate Wi-Fi QR code" }).click();
  await expect(
    page.getByAltText("Generated Wi-Fi QR code preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Contact QR Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/contact-qr-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "contact-qr-generator",
  );
  await page.getByLabel("Display name").fill("Offline Contact");
  await page
    .getByRole("textbox", { name: "Email", exact: true })
    .fill("offline@example.com");
  await page.getByRole("button", { name: "Generate contact QR code" }).click();
  await expect(
    page.getByAltText("Generated contact QR code preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await workspace.getByRole("tab", { name: "Draft" }).click();
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toBeVisible();
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Calendar Event QR Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/calendar-event-qr-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "calendar-event-qr-generator",
  );
  await page.getByLabel("Event title").fill("Offline event");
  await page.getByLabel("Start date and time").fill("2026-07-29T09:30");
  await page.getByLabel("End date and time").fill("2026-07-29T10:30");
  await page
    .getByRole("button", { name: "Generate calendar event QR code" })
    .click();
  await expect(
    page.getByAltText("Generated calendar event QR code preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await workspace.getByRole("tab", { name: "Draft" }).click();
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toBeVisible();
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Email QR Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/email-qr-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "email-qr-generator",
  );
  await page.getByLabel("Recipient email").fill("offline@example.com");
  await page.getByLabel("Subject (optional)").fill("Offline message");
  await page.getByRole("button", { name: "Generate email QR code" }).click();
  await expect(
    page.getByAltText("Generated email QR code preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await workspace.getByRole("tab", { name: "Draft" }).click();
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toBeVisible();
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Phone QR Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/phone-qr-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "phone-qr-generator",
  );
  await page.getByLabel("Global phone number").fill("+1 (212) 555-0187");
  await page.getByRole("button", { name: "Generate phone QR code" }).click();
  await expect(
    page.getByAltText("Generated phone QR code preview"),
  ).toBeVisible();
  await expect(page.getByText("+12125550187")).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await workspace.getByRole("tab", { name: "Draft" }).click();
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toBeVisible();
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Geo QR Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/geo-qr-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "geo-qr-generator",
  );
  await page.getByLabel("Latitude").fill("31.230400");
  await page.getByLabel("Longitude").fill("121.473700");
  await page.getByLabel("Location label (optional)").fill("Offline location");
  await page.getByRole("button", { name: "Generate geo QR code" }).click();
  await expect(
    page.getByAltText("Generated geo QR code preview"),
  ).toBeVisible();
  await expect(page.getByText("31.2304, 121.4737")).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await workspace.getByRole("tab", { name: "Draft" }).click();
  await expect(
    workspace.getByText("Automatic draft", { exact: true }),
  ).toBeVisible();
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Linear Barcode Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/linear-barcode-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "linear-barcode-generator",
  );
  await page.getByLabel("Barcode value").fill("OFFLINE-128");
  await page.getByRole("button", { name: "Generate linear barcode" }).click();
  await expect(
    page.getByAltText("Generated linear barcode preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(workspace.getByText("Safe presets")).toHaveCount(0);
  await expect(
    workspace.getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Retail Barcode Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/retail-barcode-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "retail-barcode-generator",
  );
  await page.getByLabel("Retail digits").fill("400638133393");
  await page.getByRole("button", { name: "Generate retail barcode" }).click();
  await expect(
    page.getByAltText("Generated retail barcode preview"),
  ).toBeVisible();
  await expect(page.getByText("4006381333931")).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(workspace.getByText("Safe presets")).toHaveCount(0);
});

test("runs the Matrix Barcode Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/matrix-barcode-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "matrix-barcode-generator",
  );
  await page.getByLabel("Barcode text").fill("Offline matrix 条码");
  await page.getByRole("button", { name: "Generate matrix barcode" }).click();
  await expect(
    page.getByAltText("Generated matrix barcode preview"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("Automatic draft")).toHaveCount(0);
  await expect(workspace.getByText("Safe presets")).toHaveCount(0);
});

test("runs the Color Converter from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/color-converter");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "color-converter",
  );
  await page.getByRole("textbox", { name: "HEX" }).fill("#33669980");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(page.getByLabel("HEX Conversion result")).toHaveFieldValue(
    "#33669980",
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Contrast Checker from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/contrast-checker");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "contrast-checker",
  );
  await page.getByLabel("Foreground HEX").fill("#000000");
  await page.getByLabel("Background HEX (opaque)").fill("#FFFFFF");
  await page.getByRole("button", { name: "Check contrast" }).click();
  await expect(page.getByTestId("contrast-ratio")).toHaveText("21:1");
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the Color Palette Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/color-palette-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "color-palette-generator",
  );
  await page.getByLabel("Seed HEX (opaque)").fill("#FF0000");
  await page.getByRole("button", { name: "Generate palette" }).click();
  await expect(page.getByRole("button", { name: /^Copy color/u })).toHaveCount(
    15,
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the CSS Gradient Generator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/css-gradient-generator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "css-gradient-generator",
  );
  await page.getByLabel("Stop 1 HEX color").fill("#FF000080");
  await page.getByRole("button", { name: "Generate gradient" }).click();
  await expect(page.getByTestId("gradient-preview")).toBeVisible();
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Continuous workspace" })
      .getByText("Generate a text result before sending it."),
  ).toHaveCount(0);
});

test("runs the File Type Inspector from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/file-type-inspector");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "file-type-inspector",
  );
  await page.getByLabel("Choose file").setInputFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  });
  await page.getByRole("button", { name: "Inspect file type" }).click();
  await expect(page.getByText("Claims match")).toBeVisible();
  await expect(page.getByText("PNG image")).toBeVisible();

  await chooseSelectOption(page, page.getByLabel("Input type"), "File batch");
  await page.getByLabel("Choose file type batch").setInputFiles([
    {
      name: "offline.png",
      mimeType: "image/png",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
    {
      name: "offline.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    },
  ]);
  await page.getByRole("button", { name: "Inspect file type batch" }).click();
  await expect(
    page.getByText("2 succeeded · 0 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download manifest" }),
  ).toBeEnabled();
});

test("runs the Text Encoding Inspector from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/text-encoding-inspector");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "text-encoding-inspector",
  );
  await page.getByLabel("Choose file").setInputFiles({
    name: "sample.txt",
    mimeType: "text/plain",
    buffer: Buffer.from([
      0xff, 0xfe, 0x48, 0, 0x65, 0, 0x6c, 0, 0x6c, 0, 0x6f, 0,
    ]),
  });
  await page.getByRole("button", { name: "Inspect text encoding" }).click();
  await expect(page.getByText("BOM evidence").first()).toBeVisible();
  await expect(page.getByLabel("Read-only preview")).toHaveFieldValue("Hello");
});

test("runs the Hex Viewer from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/hex-viewer");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "hex-viewer",
  );
  await page.getByLabel("Choose file").setInputFiles({
    name: "sample.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([
      0x20, 0x41, 0x42, 0x43, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]),
  });
  await page.getByRole("button", { name: "View page" }).click();
  await expect(page.getByText("00000000")).toBeVisible();
  await expect(page.getByTestId("hex-row").first()).toContainText(
    "20 41 42 43 00 01 02 03 04 05 06 07 08 09 0A 0B",
  );
});

test("runs the Archive Inspector from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/archive-inspector");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "archive-inspector",
  );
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
  await page.getByRole("button", { name: "Inspect archive" }).click();
  await expect(page.getByText("notes.txt")).toBeVisible();
  await expect(page.getByText("gzip", { exact: true }).first()).toBeVisible();
});

test("runs the Archive Creator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/archive-creator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "archive-creator",
  );
  await page.getByLabel("Add files").setInputFiles({
    name: "offline.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("offline archive"),
  });
  await page.getByRole("button", { name: "Create archive" }).click();
  await expect(page.getByText("archive.zip")).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await page
    .getByRole("dialog", { name: "Continuous workspace" })
    .getByRole("button", { name: "Archive Entry Extractor" })
    .click();
  await expect(page).toHaveURL("/en/tools/archive-entry-extractor");
  await expect(page.getByText("archive.zip", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "List extractable files" }).click();
  await expect(page.getByLabel(/offline\.txt/u)).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Extract selected file" }).click();
  await expect(page.getByTestId("archive-extraction-result")).toContainText(
    "extracted-entry.bin",
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const extractedWorkspace = page.getByRole("dialog", {
    name: "Continuous workspace",
  });
  await extractedWorkspace
    .getByRole("button", { name: /All compatible tools/ })
    .click();
  await extractedWorkspace.getByRole("button", { name: "Hex Viewer" }).click();
  await expect(page).toHaveURL("/en/tools/hex-viewer");
  await expect(
    page.getByText("extracted-entry.bin", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View page" }).click();
  await expect(page.getByTestId("hex-row").first()).toContainText(
    "6F 66 66 6C 69 6E 65 20 61 72 63 68 69 76 65",
  );
});

test("runs the Archive Entry Extractor from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/archive-entry-extractor");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "archive-entry-extractor",
  );
  await page.getByLabel("Choose archive").setInputFiles({
    name: "offline.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({ "offline.txt": Buffer.from("offline entry") }),
    ),
  });
  await page.getByRole("button", { name: "List extractable files" }).click();
  await expect(page.getByLabel(/offline\.txt/u)).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Extract selected file" }).click();
  await expect(page.getByTestId("archive-extraction-result")).toContainText(
    "extracted-entry.bin",
    { timeout: 15_000 },
  );
});

test("runs the LLM Tokenizer from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/llm-tokenizer");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "llm-tokenizer",
  );
  await page.getByLabel("Text to count").fill("hello world");
  await page.getByRole("button", { name: "Count tokens" }).click();
  await expect(
    page.getByText("Tokens", { exact: true }).locator(".."),
  ).toContainText("2");
  await expect(page.getByText("o200k_base", { exact: true })).toBeVisible();
});

test("runs Prompt Diff from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/prompt-diff");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "prompt-diff",
  );
  await page.getByLabel("Original prompt").fill("Return JSON.\n");
  await page.getByLabel("Revised prompt").fill("Return valid JSON.\n");
  await page.getByRole("button", { name: "Compare prompts" }).click();
  await expect(
    page
      .getByRole("region", { name: "Focusable prompt difference" })
      .getByText("Return valid JSON.", { exact: true }),
  ).toBeVisible();
});

test("runs Prompt Variable Template from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/prompt-variable-template");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "prompt-variable-template",
  );
  await page.getByRole("button", { name: "Render prompt" }).click();
  await expect(
    page.getByRole("region", { name: "Rendered prompt" }),
  ).toContainText("TypeScript");
});

test("runs OpenAI definition generation from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/openai-definition");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "openai-definition",
  );
  await page
    .getByRole("button", { name: "Generate strict definition" })
    .click();
  await expect(
    page.getByRole("region", { name: "OpenAI definition" }),
  ).toContainText('"strict": true');
});

test("runs Token Cost Estimator from a cold offline tool shell", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.goto("/en/tools/token-cost-estimator");
  await expect(page.locator("[data-offline-tool-shell]")).toHaveAttribute(
    "data-tool-slug",
    "token-cost-estimator",
  );
  await page.getByRole("button", { name: "Estimate cost" }).click();
  await expect(
    page.getByRole("region", { name: "Cost estimates" }),
  ).toContainText("USD 0.58125000");
});

test("executes every worker family offline without uploading input", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name === "pwa-mobile");
  test.setTimeout(60_000);

  await installOfflinePack(page);
  const fontAssets = await page.evaluate(() => [
    ...new Set(
      performance
        .getEntriesByType("resource")
        .map((entry) => new URL(entry.name).pathname)
        .filter((pathname) =>
          /^\/_next\/static\/media\/.+\.(?:woff|woff2)$/u.test(pathname),
        ),
    ),
  ]);
  expect(fontAssets).toHaveLength(2);
  const warmUpAssets = [...onDemandOfflineAssets, ...fontAssets];
  await page.evaluate(async (assets) => {
    await Promise.all(
      assets.map(async (asset) => {
        const response = await fetch(asset);
        if (!response.ok) throw new Error(`Unable to cache ${asset}`);
      }),
    );
  }, warmUpAssets);
  await expect
    .poll(() =>
      page.evaluate(async (assets) => {
        const names = await caches.keys();
        const cachesByName = await Promise.all(
          names.map(async (name) => caches.open(name)),
        );
        const matches = await Promise.all(
          assets.map(async (asset) => {
            for (const cache of cachesByName) {
              if (await cache.match(asset)) return true;
            }
            return false;
          }),
        );
        return matches.every(Boolean);
      }, warmUpAssets),
    )
    .toBe(true);
  const marker = "PWA_PRIVATE_INPUT_7c93f1";
  const exposedRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes(marker) ||
      (request.postData() ?? "").includes(marker)
    ) {
      exposedRequests.push(request.url());
    }
  });
  await context.setOffline(true);
  expect(
    await page.evaluate(async (assets) => {
      const responses = await Promise.all(assets.map((asset) => fetch(asset)));
      return responses.every((response) => response.ok);
    }, warmUpAssets),
  ).toBe(true);

  await page.goto("/en/tools/hash-hmac");
  await chooseSelectOption(page, page.getByLabel("Algorithm"), "BLAKE3-256");
  await page.getByLabel("UTF-8 text").fill(marker);
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByLabel("Digest result")).toHaveFieldValue(
    /^[0-9a-f]{64}$/u,
  );

  await page.goto("/en/tools/aes-gcm");
  await page.getByRole("button", { name: "Generate new key" }).click();
  await page.getByLabel("Plaintext to encrypt").fill(marker);
  await page.getByRole("button", { name: "Encrypt", exact: true }).click();
  const envelope = await getFieldValue(
    page.getByLabel("Canonical JSON package"),
  );
  await chooseSelectOption(page, page.getByLabel("Operation"), "Decrypt");
  await page.getByLabel("AES-GCM JSON package").fill(envelope);
  await page.getByRole("button", { name: "Authenticate and decrypt" }).click();
  await expect(page.getByLabel("Result")).toHaveFieldValue(marker);

  await page.goto("/en/tools/password-strength");
  await page.getByLabel("Password to analyze").fill("password123");
  await expect(
    page.getByRole("heading", { name: "Strength score" }),
  ).toBeVisible();

  await page.goto("/en/tools/certificate-inspector");
  await page
    .getByRole("textbox", { name: "X.509 certificate" })
    .fill(sampleCertificatePem);
  await page.getByRole("button", { name: "Inspect certificate" }).click();
  await expect(
    page
      .getByText("CN=example.test, O=Example, O=Second", { exact: true })
      .first(),
  ).toBeVisible();

  await page.goto("/en/tools/pem-der-converter");
  await page.getByLabel("PEM object").fill(sampleCertificatePem);
  await page.getByRole("button", { name: "Inspect and convert" }).click();
  await expect(
    page.getByRole("heading", { name: "Envelope summary" }),
  ).toBeVisible();
  await expect(page.getByLabel("Normalized PEM")).toHaveFieldValue(
    /-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----/u,
  );

  await page.goto("/en/tools/csr-inspector");
  await page.getByRole("textbox", { name: "PKCS#10 CSR" }).fill(sampleCsrPem);
  await page.getByRole("button", { name: "Inspect CSR" }).click();
  await expect(
    page
      .getByText("CN=csr.example.test, O=Example, O=Second", { exact: true })
      .first(),
  ).toBeVisible();

  await page.goto("/en/tools/csr-generator");
  await page.getByLabel("Common name (CN)").fill("offline.example.test");
  await page.getByLabel("SAN value 1").fill("offline.example.test");
  await page.getByRole("button", { name: "Generate CSR" }).click();
  await expect(page.getByLabel("CSR PEM")).toHaveFieldValue(
    /BEGIN CERTIFICATE REQUEST/u,
  );

  await page.goto("/en/tools/self-signed-certificate-generator");
  await page.getByLabel("Common name (CN)").fill("offline-cert.example.test");
  await page.getByLabel("SAN value 1").fill("offline-cert.example.test");
  await page.getByRole("button", { name: "Generate certificate" }).click();
  await expect(page.getByLabel("Certificate PEM")).toHaveFieldValue(
    /BEGIN CERTIFICATE/u,
  );
  const offlineCertificate = await getFieldValue(
    page.getByLabel("Certificate PEM"),
  );
  await page
    .getByRole("button", { name: "Reveal private-key exports" })
    .click();
  const offlinePrivateKey = await getFieldValue(
    page.getByLabel("Private key PKCS#8 PEM"),
  );

  await page.goto("/en/tools/digital-signature");
  await page
    .getByLabel("Message to sign")
    .fill("offline certificate signature");
  await page.getByLabel("Private JWK or PKCS#8 PEM").fill(offlinePrivateKey);
  await page.getByRole("button", { name: "Generate signature" }).click();
  await expect(
    page.getByText("Signature generated and self-verified"),
  ).toBeVisible();
  await chooseSelectOption(page, page.getByLabel("Operation"), "Verify");
  await chooseSelectOption(
    page,
    page.getByLabel("Verification key source"),
    "X.509 certificate",
  );
  await page
    .getByRole("textbox", { name: "X.509 certificate", exact: true })
    .fill(offlineCertificate);
  await page.getByRole("button", { name: "Verify signature" }).click();
  await expect(page.getByText("Signature valid")).toBeVisible();
  await expect(page.getByText("CN=offline-cert.example.test")).toBeVisible();

  await page.goto("/en/tools/json-formatter");
  await page
    .getByRole("textbox", { name: /Input/ })
    .fill(`{"secret":"${marker}"}`);
  await page.getByRole("button", { name: "Format" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /Output/ }),
    new RegExp(marker),
  );

  await page.goto("/en/tools/data-diff");
  await page.getByRole("button", { name: "Example" }).click();
  await page.getByRole("button", { name: "Compare data" }).click();
  await expect(page.getByText("/app/enabled")).toBeVisible();

  await page.goto("/en/tools/csv-viewer");
  await page.getByRole("button", { name: "Example" }).click();
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByRole("button", { name: "Full table workspace" }).click();
  await page.getByRole("textbox").first().fill("name,age\nAda,36\n");
  await page.getByRole("button", { name: "Parse" }).click();
  await expect(page.getByRole("cell", { name: "Ada" })).toBeVisible();

  await page.goto("/en/tools/json-schema-mock");
  await page.getByRole("button", { name: "Example" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expect(page.getByText("Data matches the schema")).toBeVisible();

  await page.goto("/en/tools/query-transform-lab");
  await page.getByRole("button", { name: "JMESPATH" }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Output" }),
    /"Ada"/,
  );

  await page.goto("/en/tools/data-structure-generator");
  await page.getByRole("button", { name: "Generate" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: /Model code/ }),
    /export interface Root/,
  );

  await page.goto("/en/tools/text-case-converter");
  await page.getByRole("textbox", { name: "Input" }).fill(marker);
  await page.getByRole("button", { name: "lowercase" }).click();
  await expect(
    page.getByRole("textbox", { name: "lowercase" }),
  ).toHaveFieldValue(marker.toLowerCase());

  await page.goto("/en/tools/regex-tester");
  await page.getByLabel("Test text").fill(`${marker}@example.com`);
  await page.getByRole("button", { name: "Run regex" }).click();
  await expect(page.getByLabel("Replacement preview")).toHaveFieldValue(
    new RegExp(marker),
  );

  await page.goto("/en/tools/text-diff");
  await page.getByLabel("Original").fill(marker);
  await page.getByLabel("Changed").fill(`${marker}-changed`);
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByLabel("Diff result")).toContainText("changed");

  await page.goto("/en/tools/merge-conflict-resolver");
  await page
    .getByLabel("Conflicted text")
    .fill(
      `const privateValue = "${marker}";\n<<<<<<< HEAD\ncurrent\n=======\nincoming\n>>>>>>> feature\n`,
    );
  await page.getByRole("button", { name: "Parse conflicts" }).click();
  await page.getByRole("button", { name: "Incoming", exact: true }).click();
  await page.getByRole("button", { name: "Generate & validate" }).click();
  await expect(page.getByLabel("Resolved result")).toHaveFieldValue(
    new RegExp(marker),
  );

  await page.goto("/en/tools/code-formatter");
  const formatterInput = page.getByRole("textbox", { name: /Input/ });
  await formatterInput.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(`const secret="${marker}"`);
  await page.getByRole("button", { name: "Format" }).click();
  await expectEditorValue(
    page.getByRole("textbox", { name: "Formatted output" }),
    new RegExp(marker),
  );

  await page.goto("/en/tools/markdown-workbench");
  const markdownInput = page.getByRole("textbox", {
    name: /Markdown · example.md/,
  });
  await markdownInput.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(`# ${marker}\n\n- [x] offline`);
  await expect(page.getByRole("region", { name: "Rendered" })).toContainText(
    marker,
  );

  await page.goto("/en/tools/text-generator");
  await page.getByRole("textbox", { name: "Input", exact: true }).fill(marker);
  await page.getByRole("button", { name: "Generate" }).click();
  await expect(page.getByLabel("Generated output")).toHaveFieldValue(
    marker.toLowerCase().replaceAll("_", "-"),
  );

  await page.goto("/en/tools/unicode-inspector");
  await page.getByRole("button", { name: "Invisible characters" }).click();
  await page.getByLabel("Text to inspect").fill(`${marker}\u200b`);
  await page.getByRole("button", { name: "Analyze" }).click();
  await expect(page.getByLabel("Visible escaped text")).toHaveFieldValue(
    new RegExp(marker),
  );

  await page.goto("/en/tools/base-encoder");
  await page.getByRole("textbox", { name: "Input", exact: true }).fill(marker);
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).not.toHaveFieldValue(
    "",
  );

  await page.goto("/en/tools/mail-encoding");
  await page
    .getByRole("button", { name: "Quoted-printable", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Input", exact: true })
    .fill(`${marker} 世界`);
  await page.getByRole("button", { name: "MIME Header" }).click();
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    /=\?UTF-8\?Q\?/,
  );

  await page.goto("/en/tools/url-encoder");
  await page.getByLabel("Input").fill(`${marker} value`);
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    new RegExp(`${marker}%20value`),
  );

  await page.goto("/en/tools/text-escape");
  await page.getByLabel("Input").fill(`<${marker}>`);
  await page.getByRole("button", { name: "Escape", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    `&lt;${marker}&gt;`,
  );

  await page.goto("/en/tools/punycode-converter");
  await page.getByLabel("Domain or label").fill("你好.example");
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveFieldValue(
    "xn--6qq79v.example",
  );

  await page.goto("/en/tools/jose-inspector");
  const rawHeader = Buffer.from(
    JSON.stringify({ alg: "HS256", b64: false, crit: ["b64"] }),
  ).toString("base64url");
  await page
    .getByRole("textbox", { name: "JWT / JWS / JWE", exact: true })
    .fill(`${rawHeader}.${marker}.c2ln`);
  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await expect(page.getByText(marker, { exact: true })).toBeVisible();

  const compactJws =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";
  const joseInput = page.getByRole("textbox", {
    name: "JWT / JWS / JWE",
    exact: true,
  });
  await joseInput.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(compactJws);
  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Verification key", exact: true })
    .fill(
      JSON.stringify({
        kty: "oct",
        k: Buffer.from("your-256-bit-secret").toString("base64url"),
        alg: "HS256",
        use: "sig",
        key_ops: ["verify"],
      }),
    );
  await page.getByRole("button", { name: "Verify signatures" }).click();
  await expect(
    page.getByText(/1 valid · 0 invalid · 0 unresolved/i),
  ).toBeVisible();

  await chooseSelectOption(
    page,
    page.getByLabel("JOSE operation"),
    "Generate JWS",
  );
  await page.getByLabel("Signing payload text").fill(`${marker} generated`);
  await page.getByRole("textbox", { name: "Signing key", exact: true }).fill(
    JSON.stringify({
      kty: "oct",
      k: Buffer.alloc(32, 9).toString("base64url"),
      alg: "HS256",
      use: "sig",
      key_ops: ["sign"],
    }),
  );
  await page.getByRole("button", { name: "Generate and self-verify" }).click();
  await expect(
    page.getByText(/1 valid · 0 invalid · 0 unresolved/i),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy JWS" })).toBeEnabled();

  await page.goto("/en/tools/binary-serialization");
  await page.getByRole("button", { name: "MessagePack" }).click();
  await page
    .getByLabel("Extended JSON input")
    .fill(JSON.stringify({ private: marker }));
  await page.getByRole("button", { name: "Encode", exact: true }).click();
  await expect(page.getByLabel("Serialization output")).not.toHaveFieldValue(
    "",
  );

  await page.goto("/en/tools/compression");
  await page.getByRole("button", { name: "Brotli" }).click();
  await page.getByLabel("Text to compress").fill(marker);
  await page.getByRole("button", { name: "Compress", exact: true }).click();
  await expect(page.getByLabel("Compression output")).not.toHaveFieldValue("");

  await page.goto("/en/tools/key-pair-workbench");
  await chooseSelectOption(
    page,
    page.getByLabel("Operation"),
    "Import and inspect",
  );
  await page.getByLabel("JWK or PEM key").fill(marker);
  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  await expect(
    page.getByRole("button", { name: "Enable drafts" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Close" }).click();

  expect(exposedRequests).toEqual([]);
});

test("keeps the offline state and fallback visible on mobile", async ({
  page,
  context,
}, testInfo) => {
  test.skip(testInfo.project.name !== "pwa-mobile");

  await installOfflinePack(page);
  await context.setOffline(true);
  await page.reload();

  const status = page.getByRole("status");
  await expect(status).toHaveText("Offline");
  const box = await status.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(412);

  await page.goto("/en/tools/time-zone-converter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Time Zone Converter",
  );
  await page.getByRole("combobox", { name: "Source time zone" }).click();
  await page.getByPlaceholder("Search IANA time zones…").fill("Asia/Shanghai");
  await page
    .getByRole("option", { name: "Asia/Shanghai", exact: true })
    .click();
  await page.getByLabel("Local date and time").fill("2024-01-01T08:30");
  await page.getByRole("button", { name: "Convert" }).click();
  await expect(
    page.getByRole("textbox", { name: "Absolute instant (ISO 8601)" }),
  ).toHaveFieldValue("2024-01-01T00:30:00.000Z");

  await page.goto("/en/tools/date-difference");
  await chooseSelectOption(page, page.getByLabel("Calculation type"), "Age");
  await page.getByLabel("Birth date").fill("2000-02-29");
  await page.getByLabel("As-of date").fill("2001-02-28");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Complete age" }),
  ).toHaveFieldValue("1 years, 0 months, 0 days");
  await expect(
    page.getByRole("textbox", { name: "Total days" }),
  ).toHaveFieldValue("365");

  await page.goto("/en/tools/business-day");
  await chooseSelectOption(
    page,
    page.getByLabel("Calculation type"),
    "Date shift",
  );
  await page.getByLabel("Start date").fill("2024-07-05");
  await page.getByLabel("Business days to shift").fill("2");
  await page.getByLabel("Holidays").fill("2024-07-08");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(
    page.getByRole("textbox", { name: "Result date" }),
  ).toHaveFieldValue("2024-07-10");
  await expect(
    page.getByRole("textbox", { name: "Skipped weekend days" }),
  ).toHaveFieldValue("2");
  await expect(
    page.getByRole("textbox", { name: "Skipped holiday days" }),
  ).toHaveFieldValue("1");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  await page.goto("/mobile-page-not-cached");
  await expect(page.getByText("当前页面尚未缓存")).toBeVisible();
  await expect(page.getByText("This page is not cached yet")).toBeVisible();
});
