import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { inspectFileType } from "@/lib/tools/file-inspection/transform";
import type {
  FileTypeInspectionResult,
  FileTypeWorkerRequest,
} from "@/lib/tools/file-inspection/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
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

function resultForFile(file: File): FileTypeInspectionResult {
  const next = inspectFileType({
    fileName: file.name,
    declaredMime: file.type,
    fileSize: file.size,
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

  it("inspects a bounded batch with conflicts, partial failure, and deterministic exports", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<
      FileTypeWorkerRequest,
      FileTypeInspectionResult
    > = {
      execute: vi.fn(async (request) =>
        request.file.name === "broken.bin"
          ? {
              ok: false as const,
              error: {
                code: "INTERNAL_ERROR" as const,
                message: "Synthetic item failure.",
              },
            }
          : { ok: true as const, value: resultForFile(request.file) },
      ),
    };
    render(<FileTypeInspector locale="en" executor={executor} />);

    await chooseSelectOption(user, "Input type", "File batch");
    await user.upload(screen.getByLabelText("Choose file type batch"), [
      new File(["png-data"], "matched.png", { type: "image/png" }),
      new File(["png-data"], "conflict.jpg", { type: "image/jpeg" }),
      new File(["bad-data"], "broken.bin"),
    ]);
    await user.click(
      screen.getByRole("button", { name: "Inspect file type batch" }),
    );

    await expect(
      screen.findByText("2 succeeded · 1 failed · 0 cancelled"),
    ).resolves.toBeVisible();
    expect(screen.getByText("Claims match")).toBeVisible();
    expect(screen.getAllByText("Claims conflict")).toHaveLength(1);
    expect(screen.getByText("Synthetic item failure.")).toBeVisible();
    expect(screen.getByText("1 claim conflict")).toBeVisible();

    await user.click(
      screen.getByRole("button", {
        name: "Download JSON report for matched.png",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Copy manifest" }));
    await user.click(screen.getByRole("button", { name: "Download manifest" }));
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('"consistency": "matched"'),
      "it-tools-file-type-batch-001.json",
      "application/json;charset=utf-8",
    );
    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.stringContaining('"fileName": "conflict.jpg"'),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('"failed": 1'),
      "it-tools-file-type-batch.json",
    );
  });

  it("rejects one-file batches and cancels all active batch items", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(
      (_request: FileTypeWorkerRequest, options?: ToolExecutionOptions) =>
        new Promise<ToolExecutionResult<FileTypeInspectionResult>>(
          (resolve) => {
            options?.signal?.addEventListener(
              "abort",
              () =>
                resolve({
                  ok: false,
                  error: { code: "CANCELLED", message: "cancelled" },
                }),
              { once: true },
            );
          },
        ),
    );
    render(<FileTypeInspector locale="en" executor={{ execute }} />);

    await chooseSelectOption(user, "Input type", "File batch");
    const input = screen.getByLabelText("Choose file type batch");
    await user.upload(input, new File(["one"], "one.bin"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Batch mode needs at least 2 files",
    );

    await user.upload(input, [
      new File(["first"], "first.bin"),
      new File(["second"], "second.bin"),
    ]);
    await user.click(
      screen.getByRole("button", { name: "Inspect file type batch" }),
    );
    await waitFor(() => expect(execute).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole("button", { name: "Cancel all" }));
    await expect(
      screen.findByText("0 succeeded · 0 failed · 2 cancelled"),
    ).resolves.toBeVisible();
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
