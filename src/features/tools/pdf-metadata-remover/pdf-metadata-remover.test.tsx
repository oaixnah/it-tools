import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  PdfMetadataRemoveResult,
  PdfMetadataRemoveWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { PdfMetadataRemover } from "./pdf-metadata-remover";

const pdf = () =>
  new File(["%PDF-1.7"], "private.pdf", { type: "application/pdf" });
function result(): PdfMetadataRemoveResult {
  const blob = new Blob(["%PDF-clear"], { type: "application/pdf" });
  return {
    schemaVersion: 1,
    blob,
    pageCount: 2,
    removedInfo: true,
    removedXmpMetadata: true,
    outputBytes: blob.size,
    fileName: "metadata-cleared.pdf",
  };
}

describe("PdfMetadataRemover", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:clear");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });
  it("removes metadata and downloads a fixed PDF", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<
      PdfMetadataRemoveWorkerRequest,
      PdfMetadataRemoveResult
    > = { execute };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<PdfMetadataRemover locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose PDF"), pdf());
    await user.click(screen.getByRole("button", { name: "Remove metadata" }));
    expect(await screen.findByText("Info removed")).toBeVisible();
    expect(screen.getByText("XMP removed")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download cleared PDF" }),
    );
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "metadata-cleared.pdf",
    );
  });
  it("cancels and clears input", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<
      PdfMetadataRemoveWorkerRequest,
      PdfMetadataRemoveResult
    > = {
      execute: vi.fn((_input, options) => {
        signal = options?.signal;
        return new Promise(() => undefined);
      }),
    };
    render(<PdfMetadataRemover locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择 PDF"), pdf());
    await user.click(screen.getByRole("button", { name: "清除元数据" }));
    await user.click(screen.getByRole("button", { name: "取消" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(screen.queryByText("private.pdf")).not.toBeInTheDocument();
  });
});
