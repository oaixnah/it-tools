import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { createJpeg } from "./image-fixture";

test("batch compresses images locally with partial failure, numbered ZIP, release, and mobile fit", async ({
  page,
}) => {
  const marker = "BATCH_PRIVATE_IMAGE_NAME_91f2";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/image-compressor");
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
  await page.getByLabel("JPEG / WebP quality").fill("40");
  await page.getByRole("button", { name: "Compress 3 images" }).click();

  await expect(
    page.getByText("2 succeeded · 1 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Overall progress" }),
  ).toHaveAttribute("value", "1");
  await expect(
    page.getByText(/recognizable PNG, JPEG, or WebP image/),
  ).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download 2 successful results (ZIP)" })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("compressed-images.zip");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const files = unzipSync(new Uint8Array(Buffer.concat(chunks)));
  expect(Object.keys(files)).toEqual([
    "compressed-image-001.jpg",
    "compressed-image-003.jpg",
  ]);
  expect([...files["compressed-image-001.jpg"]!.subarray(0, 3)]).toEqual([
    0xff, 0xd8, 0xff,
  ]);
  expect([...files["compressed-image-003.jpg"]!.subarray(0, 3)]).toEqual([
    0xff, 0xd8, 0xff,
  ]);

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
