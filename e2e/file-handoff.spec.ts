import { expect, test } from "@playwright/test";

import { createTransparentPng } from "./image-fixture";

test("continues a processed image into a compatible tool in memory", async ({
  page,
}) => {
  const marker = "PRIVATE_FILE_HANDOFF_SOURCE_42bd";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/image-resizer");
  await page.getByLabel("Choose image").setInputFiles({
    name: `${marker}.png`,
    mimeType: "image/png",
    buffer: await createTransparentPng(page),
  });
  await page.getByLabel("Target width").fill("4");
  await page.getByLabel("Target height").fill("2");
  await page.getByLabel("Resize mode").click();
  await page.getByRole("option", { name: "Stretch to exact size" }).click();
  await page.getByRole("button", { name: "Resize image" }).click();
  await expect(page.getByText("4 × 2", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("resized-image.png")).toBeVisible();
  await expect(workspace.getByText(/Current app memory only/)).toBeVisible();
  await expect(
    workspace.getByRole("button", { name: "PDF Merger" }),
  ).toHaveCount(0);
  await workspace.getByRole("button", { name: "Image Compressor" }).click();

  await expect(page).toHaveURL("/en/tools/image-compressor");
  await expect(
    page.getByText("resized-image.png", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Compress image" }).click();
  await expect(
    page.getByRole("img", { name: "Compressed result" }),
  ).toBeVisible();

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  expect(externalized).not.toContain("resized-image.png");
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});
