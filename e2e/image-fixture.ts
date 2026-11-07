import type { Page } from "@playwright/test";

export async function createTransparentPng(page: Page) {
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error("PNG failed"))),
        "image/png",
      ),
    );
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  return Buffer.from(bytes);
}

export async function createJpeg(page: Page, width = 8, height = 6) {
  const bytes = await page.evaluate(
    async ({ width, height }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d")!;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          context.fillStyle = `rgb(${(x * 53 + y * 17) % 256}, ${(x * 11 + y * 71) % 256}, ${(x * 97 + y * 29) % 256})`;
          context.fillRect(x, y, 1, 1);
        }
      }
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (value) =>
            value ? resolve(value) : reject(new Error("JPEG failed")),
          "image/jpeg",
          0.95,
        ),
      );
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    { width, height },
  );
  return Buffer.from(bytes);
}
