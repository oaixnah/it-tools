import { expect, test } from "@playwright/test";

test("continues a created archive into entry extraction in memory", async ({
  page,
}) => {
  const marker = "PRIVATE_ARCHIVE_HANDOFF_91a7";
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(
      `${request.method()} ${request.url()} ${request.postData() ?? ""}`,
    );
  });

  await page.goto("/en/tools/archive-creator");
  await page.getByLabel("Add files").setInputFiles({
    name: "handoff.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(marker),
  });
  await page.getByRole("button", { name: "Create archive" }).click();
  await expect(page.getByText("archive.zip")).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const workspace = page.getByRole("dialog", { name: "Continuous workspace" });
  await expect(workspace.getByText("archive.zip")).toBeVisible();
  await expect(workspace.getByText(/Current app memory only/)).toBeVisible();
  await expect(
    workspace.getByRole("button", { name: "Image Compressor" }),
  ).toHaveCount(0);
  await workspace
    .getByRole("button", { name: "Archive Entry Extractor" })
    .click();

  await expect(page).toHaveURL("/en/tools/archive-entry-extractor");
  await expect(page.getByText("archive.zip", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "List extractable files" }).click();
  await expect(page.getByLabel(/handoff\.txt/u)).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Extract selected file" }).click();
  await expect(page.getByTestId("archive-extraction-result")).toContainText(
    "extracted-entry.bin",
    { timeout: 15_000 },
  );

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  expect(externalized).not.toContain("archive.zip");
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});
