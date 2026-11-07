import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  PdfExtractResult,
  PdfExtractWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { PdfPageExtractor } from "./pdf-page-extractor";

function pdf() {
  return new File(["%PDF-1.7"], "private.pdf", {
    type: "application/pdf",
  });
}

function result(): PdfExtractResult {
  const blob = new Blob(["%PDF-output"], { type: "application/pdf" });
  return {
    schemaVersion: 1,
    blob,
    sourcePageCount: 5,
    extractedPageCount: 5,
    selectedPages: [5, 4, 3, 1, 1],
    outputBytes: blob.size,
    fileName: "extracted-pages.pdf",
  };
}

describe("PdfPageExtractor", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:pdf");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("extracts declared pages, reports order, and downloads a fixed PDF", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<PdfExtractWorkerRequest, PdfExtractResult> = {
      execute,
    };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<PdfPageExtractor locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose PDF"), pdf());
    await user.clear(screen.getByLabelText("Pages and ranges"));
    await user.type(screen.getByLabelText("Pages and ranges"), "5-3,1,1");
    await user.click(screen.getByRole("button", { name: "Extract pages" }));
    expect(execute).toHaveBeenCalledWith(
      { task: "extract", file: expect.any(File), selection: "5-3,1,1" },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("5, 4, 3, 1, 1")).toBeVisible();
    expect(screen.getByText("extracted-pages.pdf")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download extracted PDF" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "extracted-pages.pdf",
    );
  });

  it("cancels and clears source data", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<PdfExtractWorkerRequest, PdfExtractResult> = {
      execute: vi.fn((_input, options) => {
        signal = options?.signal;
        return new Promise(() => undefined);
      }),
    };
    render(<PdfPageExtractor locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose PDF"), pdf());
    await user.click(screen.getByRole("button", { name: "Extract pages" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private.pdf")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Pages and ranges")).toHaveValue("1");
  });

  it("localizes page-selection failures", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<PdfExtractWorkerRequest, PdfExtractResult> = {
      execute: vi.fn(async () => ({
        ok: false as const,
        error: {
          code: "INVALID_INPUT" as const,
          message: "Out of range.",
          path: "selection.0",
        },
      })),
    };
    render(<PdfPageExtractor locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择 PDF"), pdf());
    await user.click(screen.getByRole("button", { name: "提取页面" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("页范围无效");
  });
});
