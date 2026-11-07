import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ArchiveInspectionResult,
  ArchiveWorkerRequest,
} from "@/lib/tools/file-inspection/archive-types";
import type { ToolExecutor } from "@/lib/tools/types";
import { ArchiveInspector } from "./archive-inspector";

const hooks = vi.hoisted(() => ({
  copyText: vi.fn(async () => undefined),
  downloadText: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: vi.fn() },
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));

function archiveResult(): ArchiveInspectionResult {
  const report = {
    version: 1 as const,
    format: "zip" as const,
    fileSize: 128,
    inspectedBytes: 80,
    declaredEntryCount: 1,
    listedEntryCount: 1,
    encryptedEntryCount: 1,
    entriesTruncated: false,
    entries: [
      {
        index: 0,
        path: "docs/readme.txt",
        kind: "file" as const,
        compressedSize: 5,
        uncompressedSize: 5,
        modifiedAt: "2024-01-01T00:00:00.000Z",
        method: "stored",
        encrypted: true,
      },
    ],
    diagnostics: [
      {
        code: "ENCRYPTED_ENTRY" as const,
        severity: "warning" as const,
        path: "entries" as const,
        entryIndex: 0,
      },
    ],
  };
  return { report, reportJson: JSON.stringify(report, null, 2) };
}

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
});

describe("ArchiveInspector", () => {
  it("selects an archive and displays structural metadata", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: archiveResult(),
    }));
    const executor = { execute } as ToolExecutor<
      ArchiveWorkerRequest,
      ArchiveInspectionResult
    >;
    render(<ArchiveInspector locale="en" executor={executor} />);
    const file = new File(["zip"], "private-client.zip", {
      type: "application/zip",
    });

    await user.upload(screen.getByLabelText("Choose archive"), file);
    await user.click(screen.getByRole("button", { name: "Inspect archive" }));

    expect(execute).toHaveBeenCalledWith(
      { task: "archive", file },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("docs/readme.txt")).toBeVisible();
    expect(screen.getByText("ENCRYPTED_ENTRY")).toBeVisible();
    expect(
      screen.getByText(/This tool never decrypts or cracks/u),
    ).toBeVisible();
    expect(
      screen.getByRole("region", {
        name: "Scrollable archive entry table",
      }),
    ).toHaveAttribute("tabindex", "0");
  });

  it("copies and downloads a fixed-name report without the selected name", async () => {
    const user = userEvent.setup();
    const executor = {
      execute: vi.fn(async () => ({
        ok: true as const,
        value: archiveResult(),
      })),
    } as ToolExecutor<ArchiveWorkerRequest, ArchiveInspectionResult>;
    render(<ArchiveInspector locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Choose archive"),
      new File(["zip"], "private-client.zip", { type: "application/zip" }),
    );
    await user.click(screen.getByRole("button", { name: "Inspect archive" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON report" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.not.stringContaining("private-client"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"format": "zip"'),
      "archive-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("cancels an in-flight inspection", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor = {
      execute: vi.fn(
        (_request: ArchiveWorkerRequest, options?: { signal?: AbortSignal }) =>
          new Promise<never>(() => {
            signal = options?.signal;
          }),
      ),
    } as ToolExecutor<ArchiveWorkerRequest, ArchiveInspectionResult>;
    render(<ArchiveInspector locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Choose archive"),
      new File(["zip"], "x.zip", { type: "application/zip" }),
    );
    await user.click(screen.getByRole("button", { name: "Inspect archive" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    expect(
      screen.getByRole("button", { name: "Inspect archive" }),
    ).toBeEnabled();
  });

  it("localizes file, metadata, and timeout errors", async () => {
    const user = userEvent.setup();
    const execute = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "read failed",
          path: "file",
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        error: {
          code: "LIMIT_EXCEEDED",
          message: "too much metadata",
          path: "metadata",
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
      <ArchiveInspector
        locale="zh"
        executor={
          { execute } as ToolExecutor<
            ArchiveWorkerRequest,
            ArchiveInspectionResult
          >
        }
      />,
    );
    await user.upload(
      screen.getByLabelText("选择归档文件"),
      new File(["zip"], "x.zip", { type: "application/zip" }),
    );
    await user.click(screen.getByRole("button", { name: "检查归档" }));
    expect(screen.getByRole("alert")).toHaveTextContent("无法读取所选归档文件");
    await user.click(screen.getByRole("button", { name: "检查归档" }));
    expect(screen.getByRole("alert")).toHaveTextContent("超过 8 MiB");
    await user.click(screen.getByRole("button", { name: "检查归档" }));
    expect(screen.getByRole("alert")).toHaveTextContent("超过 30 秒");
  });
});
