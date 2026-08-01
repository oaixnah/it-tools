import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { createJpeg } from "./image-fixture";

test("batch resizes images locally with shared options, partial failure, numbered ZIP, release, and mobile fit", async ({
  page,
}) => {
  const marker = "BATCH_PRIVATE_RESIZE_NAME_7c31";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/image-resizer");
  const jpeg = await createJpeg(page, 8, 6);
  await page.getByLabel("Choose image").setInputFiles([
    {
      name: `${marker}-first.jpg`,
      mimeType: "image/jpeg",
      buffer: jpeg,
    },
    {
      name: `${marker}-broken.jpg`,
      mimeType: "image/jpeg",
      buffer: Buffer.from("not an image"),
    },
    {
      name: `${marker}-third.jpg`,
      mimeType: "image/jpeg",
      buffer: jpeg,
    },
  ]);
  await expect(page.getByText(/3 selected · .* bytes/)).toBeVisible();
  await page.getByLabel("Target width").fill("4");
  await page.getByLabel("Target height").fill("2");
  await page.getByLabel("Resize mode").click();
  await page.getByRole("option", { name: "Stretch to exact size" }).click();
  await page.getByLabel("Output format").click();
  await page.getByRole("option", { name: "JPEG" }).click();
  await page.getByLabel("Lossy quality").fill("80");
  await page.getByRole("button", { name: "Resize 3 images" }).click();

  await expect(
    page.getByText("2 succeeded · 1 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Overall progress" }),
  ).toHaveAttribute("value", "1");
  await expect(page.getByText(/Output size 4 × 2/).first()).toBeVisible();
  await expect(
    page.getByText(/recognizable PNG, JPEG, or WebP image/),
  ).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download 2 successful results (ZIP)" })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("resized-images.zip");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const files = unzipSync(new Uint8Array(Buffer.concat(chunks)));
  expect(Object.keys(files)).toEqual([
    "resized-image-001.jpg",
    "resized-image-003.jpg",
  ]);
  for (const fileName of Object.keys(files)) {
    expect([...files[fileName]!.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  }
  const dimensions = await page.evaluate(
    async (bytes) => {
      const blob = new Blob([new Uint8Array(bytes)], { type: "image/jpeg" });
      const bitmap = await createImageBitmap(blob);
      const result = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return result;
    },
    [...files["resized-image-001.jpg"]!],
  );
  expect(dimensions).toEqual({ width: 4, height: 2 });

  await page
    .getByRole("button", {
      name: `Release result for ${marker}-first.jpg`,
    })
    .click();
  await expect(page.getByText("Result released")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /successful results \(ZIP\)/ }),
  ).toHaveCount(0);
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
});
