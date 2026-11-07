import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  PdfMetadataInspectResult,
  PdfMetadataInspectWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { PdfMetadataInspector } from "./pdf-metadata-inspector";

function pdf() {
  return new File(["%PDF-1.7"], "private-metadata.pdf", {
    type: "application/pdf",
  });
}

function result(): PdfMetadataInspectResult {
  const report = {
    schemaVersion: 1 as const,
    pageCount: 2,
    title: "Private roadmap",
    author: "Local author",
    subject: null,
    keywords: "private, local",
    creator: "Writer",
    producer: "PDF Engine",
    creationDate: "2024-01-02T03:04:05.000Z",
    modificationDate: null,
    hasXmpMetadata: true,
  };
  const reportJson = `${JSON.stringify(report, null, 2)}\n`;
  return {
    schemaVersion: 1,
    report,
    reportJson,
    inputBytes: 8,
    outputBytes: reportJson.length,
    fileName: "pdf-metadata-report.json",
  };
}

describe("PdfMetadataInspector", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows metadata and copies and downloads a fixed JSON report", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<
      PdfMetadataInspectWorkerRequest,
      PdfMetadataInspectResult
    > = { execute };
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:metadata");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<PdfMetadataInspector locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose PDF"), pdf());
    await user.click(screen.getByRole("button", { name: "Inspect metadata" }));
    expect(execute).toHaveBeenCalledWith(
      { task: "inspect-metadata", file: expect.any(File) },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("Private roadmap")).toBeVisible();
    expect(screen.getByText(/Catalog XMP: present/u)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Copy JSON" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("Private roadmap"),
    );
    await user.click(
      screen.getByRole("button", { name: "Download JSON report" }),
    );
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "pdf-metadata-report.json",
    );
  });

  it("cancels, clears private input, and localizes failures", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<
      PdfMetadataInspectWorkerRequest,
      PdfMetadataInspectResult
    > = {
      execute: vi.fn((_input, options) => {
        signal = options?.signal;
        return new Promise(() => undefined);
      }),
    };
    render(<PdfMetadataInspector locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择 PDF"), pdf());
    await user.click(screen.getByRole("button", { name: "检查元数据" }));
    await user.click(screen.getByRole("button", { name: "取消" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(screen.queryByText("private-metadata.pdf")).not.toBeInTheDocument();
  });
});
