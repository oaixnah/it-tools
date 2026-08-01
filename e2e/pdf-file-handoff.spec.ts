import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

test("continues a cleared PDF into metadata inspection in memory", async ({
  page,
}) => {
  const marker = "PRIVATE_PDF_HANDOFF_72C9";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });
  const source = await PDFDocument.create({ updateMetadata: false });
  source.addPage([240, 320]);
  source.setTitle(marker);

  await page.goto("/en/tools/pdf-metadata-remover");
  await page.getByLabel("Choose PDF").setInputFiles({
    name: `${marker}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(await source.save()),
  });
  await page.getByRole("button", { name: "Remove metadata" }).click();
  await expect(page.getByText("Info removed")).toBeVisible();

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("metadata-cleared.pdf")).toBeVisible();
  await expect(workspace.getByText(/Current app memory only/)).toBeVisible();
  await expect(
    workspace.getByRole("button", { name: "Image Compressor" }),
  ).toHaveCount(0);
  await workspace
    .getByRole("button", { name: "PDF Metadata Inspector" })
    .click();

  await expect(page).toHaveURL("/en/tools/pdf-metadata-inspector");
  await expect(
    page.getByText("metadata-cleared.pdf", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Inspect metadata" }).click();
  const report = page.getByTestId("pdf-metadata-report");
  await expect(report).toContainText("Catalog XMP: not found");
  await expect(report).not.toContainText(marker);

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
});
