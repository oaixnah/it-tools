import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  PdfMergeResult,
  PdfMergeWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { PdfMerger } from "./pdf-merger";

function pdf(name: string) {
  return new File(["%PDF-1.7\n"], name, { type: "application/pdf" });
}

function result(): PdfMergeResult {
  const blob = new Blob(["%PDF-output"], { type: "application/pdf" });
  return {
    schemaVersion: 1,
    blob,
    sourceFileCount: 2,
    pageCount: 3,
    outputBytes: blob.size,
    fileName: "merged.pdf",
  };
}

describe("PdfMerger", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:pdf");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("adds, reorders, merges, reports, and downloads a fixed PDF", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<PdfMergeWorkerRequest, PdfMergeResult> = {
      execute,
    };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<PdfMerger locale="en" executor={executor} />);

    await user.upload(screen.getByLabelText("Add PDFs"), [
      pdf("first.pdf"),
      pdf("second.pdf"),
    ]);
    await user.click(
      screen.getByRole("button", { name: "Move up: second.pdf" }),
    );
    await user.click(screen.getByRole("button", { name: "Merge PDFs" }));

    expect(execute).toHaveBeenCalledWith(
      {
        task: "merge",
        files: [
          expect.objectContaining({ name: "second.pdf" }),
          expect.objectContaining({ name: "first.pdf" }),
        ],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("merged.pdf")).toBeVisible();
    expect(screen.getByText("3 pages")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download merged PDF" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "merged.pdf",
    );
  });

  it("removes, clears, and cancels without persistence", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<PdfMergeWorkerRequest, PdfMergeResult> = {
      execute: vi.fn((_input, options) => {
        signal = options?.signal;
        return new Promise(() => undefined);
      }),
    };
    render(<PdfMerger locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Add PDFs"), [
      pdf("first.pdf"),
      pdf("second.pdf"),
      pdf("third.pdf"),
    ]);
    await user.click(screen.getByRole("button", { name: "Remove: third.pdf" }));
    expect(screen.queryByText("third.pdf")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Merge PDFs" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("first.pdf")).not.toBeInTheDocument();
  });

  it("localizes worker and selection errors", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<PdfMergeWorkerRequest, PdfMergeResult> = {
      execute: vi.fn(async () => ({
        ok: false as const,
        error: {
          code: "LIMIT_EXCEEDED" as const,
          message: "Too many pages.",
          path: "pages",
        },
      })),
    };
    render(<PdfMerger locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("添加 PDF"), [
      pdf("一.pdf"),
      pdf("二.pdf"),
    ]);
    await user.click(screen.getByRole("button", { name: "合并 PDF" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("超过 2,000 页");
  });
});
