import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { createJpeg } from "./image-fixture";

test("batch crops with isolated bounds failure, numbered ZIP, release, privacy, and mobile fit", async ({
  page,
}) => {
  const marker = "BATCH_PRIVATE_CROP_NAME_8f32";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/image-crop-rotate");
  const large = await createJpeg(page, 8, 6);
  const small = await createJpeg(page, 3, 3);
  await page.getByLabel("Choose image").setInputFiles([
    {
      name: `${marker}-first.jpg`,
      mimeType: "image/jpeg",
      buffer: large,
    },
    {
      name: `${marker}-small.jpg`,
      mimeType: "image/jpeg",
      buffer: small,
    },
    {
      name: `${marker}-third.jpg`,
      mimeType: "image/jpeg",
      buffer: large,
    },
  ]);
  await page.getByLabel("Crop X").fill("1");
  await page.getByLabel("Crop Y").fill("1");
  await page.getByLabel("Crop width").fill("4");
  await page.getByLabel("Crop height").fill("3");
  await page.getByLabel("Clockwise rotation").click();
  await page.getByRole("option", { name: "90°" }).click();
  await page.getByLabel("Output format").click();
  await page.getByRole("option", { name: "PNG" }).click();
  await page.getByRole("button", { name: "Crop and rotate 3 images" }).click();

  await expect(
    page.getByText("2 succeeded · 1 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Overall progress" }),
  ).toHaveAttribute("value", "1");
  await expect(page.getByText(/extends beyond the source width/)).toBeVisible();
  await expect(page.getByText(/Output size 3 × 4/).first()).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download 2 successful results (ZIP)" })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("cropped-images.zip");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const files = unzipSync(new Uint8Array(Buffer.concat(chunks)));
  expect(Object.keys(files)).toEqual([
    "cropped-image-001.png",
    "cropped-image-003.png",
  ]);
  for (const fileName of Object.keys(files)) {
    expect([...files[fileName]!.subarray(0, 8)]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
  }
  const decoded = await page.evaluate(
    async (bytes) => {
      const bitmap = await createImageBitmap(
        new Blob([new Uint8Array(bytes)], { type: "image/png" }),
      );
      const dimensions = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return dimensions;
    },
    [...files["cropped-image-001.png"]!],
  );
  expect(decoded).toEqual({ width: 3, height: 4 });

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
