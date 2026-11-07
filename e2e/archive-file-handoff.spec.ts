import { expect, test } from "@playwright/test";

test("continues a created archive through extraction into binary inspection", async ({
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

  await page.getByRole("button", { name: "Open continuous workspace" }).click();
  const extractedWorkspace = page.getByRole("dialog", {
    name: "Continuous workspace",
  });
  await extractedWorkspace
    .getByRole("button", { name: /All compatible tools/ })
    .click();
  await expect(
    extractedWorkspace.getByRole("button", { name: "File Type Inspector" }),
  ).toBeVisible();
  await expect(
    extractedWorkspace.getByRole("button", {
      name: "Text Encoding Inspector",
    }),
  ).toBeVisible();
  await extractedWorkspace.getByRole("button", { name: "Hex Viewer" }).click();

  await expect(page).toHaveURL("/en/tools/hex-viewer");
  await expect(
    page.getByText("extracted-entry.bin", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View page" }).click();
  await expect(page.getByTestId("hex-row").first()).toContainText(
    "50 52 49 56 41 54 45 5F 41 52 43 48 49 56 45 5F",
  );

  const externalized = `${requests.join("\n")} ${await page.evaluate(
    () =>
      `${JSON.stringify({ ...localStorage })} ${JSON.stringify({ ...sessionStorage })}`,
  )}`;
  expect(externalized).not.toContain(marker);
  expect(externalized).not.toContain("archive.zip");
  expect(externalized).not.toContain("extracted-entry.bin");
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});
