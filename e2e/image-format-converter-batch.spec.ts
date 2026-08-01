import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { createJpeg, createTransparentPng } from "./image-fixture";

test("batch converts mixed image formats with same-format partial failure, numbered ZIP, release, and mobile fit", async ({
  page,
}) => {
  const marker = "BATCH_PRIVATE_CONVERT_NAME_2f84";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  await page.goto("/en/tools/image-format-converter");
  const png = await createTransparentPng(page);
  const jpeg = await createJpeg(page, 1, 1);
  await page.getByLabel("Choose image").setInputFiles([
    {
      name: `${marker}-first.png`,
      mimeType: "image/png",
      buffer: png,
    },
    {
      name: `${marker}-same.jpg`,
      mimeType: "image/jpeg",
      buffer: jpeg,
    },
    {
      name: `${marker}-third.png`,
      mimeType: "image/png",
      buffer: png,
    },
  ]);
  await page.getByLabel("Output format").click();
  await page.getByRole("option", { name: "JPEG" }).click();
  await page.getByLabel("JPEG / WebP quality").fill("80");
  await page.getByRole("button", { name: "Convert 3 images" }).click();

  await expect(
    page.getByText("2 succeeded · 1 failed · 0 cancelled"),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Overall progress" }),
  ).toHaveAttribute("value", "1");
  await expect(page.getByText(/must differ from.*source format/)).toBeVisible();
  await expect(page.getByText("image/png → image/jpeg").first()).toBeVisible();

  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download 2 successful results (ZIP)" })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("converted-images.zip");
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const files = unzipSync(new Uint8Array(Buffer.concat(chunks)));
  expect(Object.keys(files)).toEqual([
    "converted-image-001.jpg",
    "converted-image-003.jpg",
  ]);
  for (const fileName of Object.keys(files)) {
    expect([...files[fileName]!.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  }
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
    [...files["converted-image-001.jpg"]!],
  );
  expect(decoded).toMatchObject({ width: 1, height: 1 });
  expect(decoded.pixel.slice(0, 3).every((value) => value >= 245)).toBe(true);

  await page
    .getByRole("button", {
      name: `Release result for ${marker}-first.png`,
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
