import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ArchiveExtractionRequest,
  ArchiveExtractionResult,
} from "@/lib/tools/archive-workflows/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { ArchiveEntryExtractor } from "./archive-entry-extractor";

const hooks = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  createObjectUrl: vi.fn(() => "blob:extracted"),
  revokeObjectUrl: vi.fn(),
  click: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: vi.fn() },
}));

beforeEach(() => {
  hooks.toastSuccess.mockClear();
  hooks.createObjectUrl.mockClear();
  hooks.revokeObjectUrl.mockClear();
  hooks.click.mockClear();
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: hooks.createObjectUrl,
    revokeObjectURL: hooks.revokeObjectUrl,
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    hooks.click,
  );
});

describe("ArchiveEntryExtractor", () => {
  it("lists, selects, extracts, and downloads a fixed-name entry", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async (request: ArchiveExtractionRequest) =>
      request.action === "list"
        ? {
            ok: true as const,
            value: {
              schemaVersion: 1 as const,
              kind: "listing" as const,
              format: "zip" as const,
              archiveBytes: 120,
              entryCount: 2,
              entries: [
                { index: 0, path: "a.txt", bytes: 5 },
                { index: 2, path: "docs/b.txt", bytes: 4 },
              ],
            },
          }
        : {
            ok: true as const,
            value: {
              schemaVersion: 1 as const,
              kind: "extracted" as const,
              format: "zip" as const,
              entryIndex: 2,
              sourcePath: "docs/b.txt",
              blob: new Blob(["beta"]),
              fileName: "extracted-entry.bin" as const,
              mimeType: "application/octet-stream" as const,
              archiveBytes: 120,
              outputBytes: 4,
            },
          },
    );
    render(
      <ArchiveEntryExtractor
        locale="en"
        executor={
          { execute } as ToolExecutor<
            ArchiveExtractionRequest,
            ArchiveExtractionResult
          >
        }
      />,
    );
    const file = new File(["zip"], "private.zip", {
      type: "application/zip",
    });
    await user.upload(screen.getByLabelText("Choose archive"), file);
    await user.click(
      screen.getByRole("button", { name: "List extractable files" }),
    );
    expect(execute).toHaveBeenNthCalledWith(
      1,
      { task: "archive-extract", action: "list", file },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(
      screen.getByRole("region", { name: "Extractable regular files" }),
    ).toHaveAttribute("tabindex", "0");
    await user.click(screen.getByLabelText(/docs\/b\.txt/u));
    await user.click(
      screen.getByRole("button", { name: "Extract selected file" }),
    );
    expect(execute).toHaveBeenNthCalledWith(
      2,
      { task: "archive-extract", action: "extract", file, entryIndex: 2 },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("extracted-entry.bin")).toBeVisible();
    expect(screen.getByTestId("archive-extraction-result")).toHaveTextContent(
      "docs/b.txt",
    );
    await user.click(
      screen.getByRole("button", { name: "Download extracted file" }),
    );
    expect(hooks.createObjectUrl).toHaveBeenCalledWith(expect.any(Blob));
    expect(hooks.click).toHaveBeenCalledOnce();
    expect(hooks.revokeObjectUrl).toHaveBeenCalledWith("blob:extracted");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });

  it("cancels in-flight listing and clears session-only state", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor = {
      execute: vi.fn(
        (
          _request: ArchiveExtractionRequest,
          options?: { signal?: AbortSignal },
        ) =>
          new Promise<never>(() => {
            signal = options?.signal;
          }),
      ),
    } as ToolExecutor<ArchiveExtractionRequest, ArchiveExtractionResult>;
    render(<ArchiveEntryExtractor locale="en" executor={executor} />);
    await user.upload(
      screen.getByLabelText("Choose archive"),
      new File(["zip"], "private.zip"),
    );
    await user.click(
      screen.getByRole("button", { name: "List extractable files" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByText("Choose a supported archive file.")).toBeVisible();
  });

  it("localizes unsafe-entry and timeout errors", async () => {
    const user = userEvent.setup();
    const execute = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "unsafe path",
          path: "entries",
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "LIMIT_EXCEEDED",
          message: "timeout",
          path: "timeout",
        },
      });
    render(
      <ArchiveEntryExtractor
        locale="zh"
        executor={
          { execute } as ToolExecutor<
            ArchiveExtractionRequest,
            ArchiveExtractionResult
          >
        }
      />,
    );
    await user.upload(
      screen.getByLabelText("选择归档文件"),
      new File(["zip"], "x.zip"),
    );
    await user.click(screen.getByRole("button", { name: "列出可提取文件" }));
    expect(screen.getByRole("alert")).toHaveTextContent("危险路径");
    await user.click(screen.getByRole("button", { name: "列出可提取文件" }));
    expect(screen.getByRole("alert")).toHaveTextContent("超过 60 秒");
  });
});
