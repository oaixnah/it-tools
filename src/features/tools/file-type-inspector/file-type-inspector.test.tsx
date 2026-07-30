import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { inspectFileType } from "@/lib/tools/file-inspection/transform";
import type {
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { FileTypeInspector } from "./file-type-inspector";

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

function pngResult(): FileTypeInspectionResult {
  const next = inspectFileType({
    fileName: "private.jpg",
    declaredMime: "image/jpeg",
    fileSize: 8,
    head: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  });
  if (!next.ok) throw new Error(next.error.message);
  return next.value;
}

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
});

describe("FileTypeInspector", () => {
  it("selects a file and displays a conflicting Magic report", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true, value: pngResult() }));
    const executor = { execute } as ToolExecutor<
      FileTypeWorkerRequest,
      FileTypeInspectionResult
    >;
    render(<FileTypeInspector locale="en" executor={executor} />);

    const file = new File(["png-data"], "private.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByLabelText("Choose file"), file);
    expect(screen.getByText("private.jpg")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Inspect file type" }));

    expect(execute).toHaveBeenCalledWith(
      { task: "file-type", file },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("Claims conflict")).toBeVisible();
    expect(screen.getByText("PNG image")).toBeVisible();
    expect(
      screen.getByText(
        "The extension or browser MIME conflicts with Magic Number.",
      ),
    ).toBeVisible();
  });

  it("copies and downloads the fixed-name report, then clears", async () => {
    const user = userEvent.setup();
    const executor = {
      execute: vi.fn(async () => ({ ok: true, value: pngResult() })),
    } as ToolExecutor<FileTypeWorkerRequest, FileTypeInspectionResult>;
    render(<FileTypeInspector locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Choose file"),
      new File(["png-data"], "private.jpg", { type: "image/jpeg" }),
    );
    await user.click(screen.getByRole("button", { name: "Inspect file type" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON report" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));
    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.not.stringContaining("private.jpg"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"consistency": "conflict"'),
      "file-type-report.json",
      "application/json;charset=utf-8",
    );

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private.jpg")).not.toBeInTheDocument();
    expect(screen.queryByText("PNG image")).not.toBeInTheDocument();
  });

  it("cancels an in-flight inspection", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor = {
      execute: vi.fn(
        (_request: FileTypeWorkerRequest, options?: { signal?: AbortSignal }) =>
          new Promise<never>(() => {
            signal = options?.signal;
          }),
      ),
    } as ToolExecutor<FileTypeWorkerRequest, FileTypeInspectionResult>;
    render(<FileTypeInspector locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Choose file"),
      new File(["x"], "x.bin"),
    );
    await user.click(screen.getByRole("button", { name: "Inspect file type" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    expect(
      screen.getByRole("button", { name: "Inspect file type" }),
    ).toBeEnabled();
  });

  it("localizes stable file and timeout errors", async () => {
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
          message: "timeout",
          path: "timeout",
        },
      });
    render(
      <FileTypeInspector
        locale="zh"
        executor={
          { execute } as ToolExecutor<
            FileTypeWorkerRequest,
            FileTypeInspectionResult
          >
        }
      />,
    );
    await user.upload(
      screen.getByLabelText("选择文件"),
      new File(["x"], "x.bin"),
    );
    await user.click(screen.getByRole("button", { name: "检查文件类型" }));
    expect(screen.getByRole("alert")).toHaveTextContent("无法读取所选文件");
    await user.click(screen.getByRole("button", { name: "检查文件类型" }));
    expect(screen.getByRole("alert")).toHaveTextContent("超过 30 秒");
  });
});
