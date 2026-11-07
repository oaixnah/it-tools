import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatHexPage } from "@/lib/tools/file-inspection/hex";
import { hexPageBytes } from "@/lib/tools/file-inspection/hex-types";
import type {
  HexPageResult,
  HexPageWorkerRequest,
} from "@/lib/tools/file-inspection/hex-types";
import type { ToolExecutor } from "@/lib/tools/types";
import { HexViewer } from "./hex-viewer";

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

function pageResult(fileSize: number, offset: number): HexPageResult {
  const length = Math.min(hexPageBytes, Math.max(0, fileSize - offset));
  const bytes = Uint8Array.from(
    { length },
    (_, index) => (offset + index) % 256,
  );
  const next = formatHexPage({ fileSize, offset, bytes });
  if (!next.ok) throw new Error(next.error.message);
  return next.value;
}

function executorFor(fileSize: number) {
  return {
    execute: vi.fn(async (request: HexPageWorkerRequest) => ({
      ok: true as const,
      value: pageResult(fileSize, request.offset),
    })),
  } as ToolExecutor<HexPageWorkerRequest, HexPageResult>;
}

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
});

describe("HexViewer", () => {
  it("views, jumps, and paginates arbitrary offsets", async () => {
    const user = userEvent.setup();
    const executor = executorFor(1_000);
    render(<HexViewer locale="en" executor={executor} />);
    const file = new File([new Uint8Array(1_000)], "private-client.bin");

    await user.upload(screen.getByLabelText("Choose file"), file);
    await user.click(screen.getByRole("button", { name: "View page" }));
    expect(screen.getAllByTestId("hex-row")).toHaveLength(16);
    expect(screen.getByText("00000000")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("00000100")).toBeVisible();

    const offset = screen.getByLabelText("Start offset (decimal or 0x Hex)");
    await user.clear(offset);
    await user.type(offset, "0x11");
    await user.click(screen.getByRole("button", { name: "View page" }));
    expect(screen.getByText("00000011")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Last page" }));
    expect(screen.getByText("000002E8")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("copies and downloads only the current page with a fixed name", async () => {
    const user = userEvent.setup();
    render(<HexViewer locale="en" executor={executorFor(32)} />);
    await user.upload(
      screen.getByLabelText("Choose file"),
      new File([new Uint8Array(32)], "private-client.bin"),
    );
    await user.click(screen.getByRole("button", { name: "View page" }));
    await user.click(screen.getByRole("button", { name: "Copy current page" }));
    await user.click(
      screen.getByRole("button", { name: "Download current page" }),
    );

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.not.stringContaining("private-client"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining("00000000  00 01 02"),
      "hex-page.txt",
      "text/plain;charset=utf-8",
    );
  });

  it("validates offsets before dispatch and localizes read errors", async () => {
    const user = userEvent.setup();
    const execute = vi.fn().mockResolvedValueOnce({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "read failed",
        path: "file",
      },
    });
    render(
      <HexViewer
        locale="zh"
        executor={
          { execute } as ToolExecutor<HexPageWorkerRequest, HexPageResult>
        }
      />,
    );
    await user.upload(
      screen.getByLabelText("选择文件"),
      new File([new Uint8Array(8)], "x.bin"),
    );
    const offset = screen.getByLabelText("起始偏移（十进制或 0x Hex）");
    await user.clear(offset);
    await user.type(offset, "8");
    await user.click(screen.getByRole("button", { name: "查看页面" }));
    expect(screen.getByRole("alert")).toHaveTextContent("偏移必须");
    expect(execute).not.toHaveBeenCalled();

    await user.clear(offset);
    await user.type(offset, "0");
    await user.click(screen.getByRole("button", { name: "查看页面" }));
    expect(screen.getByRole("alert")).toHaveTextContent("无法读取所选文件");
  });

  it("cancels active work and clears the selected file", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor = {
      execute: vi.fn(
        (_request: HexPageWorkerRequest, options?: { signal?: AbortSignal }) =>
          new Promise<never>(() => {
            signal = options?.signal;
          }),
      ),
    } as ToolExecutor<HexPageWorkerRequest, HexPageResult>;
    render(<HexViewer locale="en" executor={executor} />);
    await user.upload(
      screen.getByLabelText("Choose file"),
      new File(["x"], "x.bin"),
    );
    await user.click(screen.getByRole("button", { name: "View page" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("x.bin")).not.toBeInTheDocument();
  });
});
