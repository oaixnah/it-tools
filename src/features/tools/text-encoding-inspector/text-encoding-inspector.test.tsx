import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { inspectTextEncoding } from "@/lib/tools/file-inspection/text-encoding";
import type {
  TextEncodingInspectionResult,
  TextEncodingWorkerRequest,
} from "@/lib/tools/file-inspection/text-encoding-types";
import type { ToolExecutor } from "@/lib/tools/types";
import { TextEncodingInspector } from "./text-encoding-inspector";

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

function bomResult(): TextEncodingInspectionResult {
  const text = "Hello 世界";
  const body = new Uint8Array(text.length * 2);
  const view = new DataView(body.buffer);
  for (let index = 0; index < text.length; index += 1)
    view.setUint16(index * 2, text.charCodeAt(index), true);
  const sample = Uint8Array.from([0xff, 0xfe, ...body]);
  const next = inspectTextEncoding({ fileSize: sample.length, sample });
  if (!next.ok) throw new Error(next.error.message);
  return next.value;
}

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
});

describe("TextEncodingInspector", () => {
  it("selects a file and displays BOM evidence with a preview", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true, value: bomResult() }));
    const executor = { execute } as ToolExecutor<
      TextEncodingWorkerRequest,
      TextEncodingInspectionResult
    >;
    render(<TextEncodingInspector locale="en" executor={executor} />);

    const file = new File(["local"], "private-client-name.txt");
    await user.upload(screen.getByLabelText("Choose file"), file);
    expect(screen.getByText("private-client-name.txt")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Inspect text encoding" }),
    );

    expect(execute).toHaveBeenCalledWith(
      { task: "text-encoding", file },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getAllByText("UTF-16LE").length).toBeGreaterThan(0);
    expect(screen.getAllByText("BOM evidence").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Read-only preview")).toHaveValue(
      "Hello 世界",
    );
  });

  it("copies and downloads only the fixed-name report, then clears", async () => {
    const user = userEvent.setup();
    const executor = {
      execute: vi.fn(async () => ({ ok: true, value: bomResult() })),
    } as ToolExecutor<TextEncodingWorkerRequest, TextEncodingInspectionResult>;
    render(<TextEncodingInspector locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Choose file"),
      new File(["local"], "private-client-name.txt"),
    );
    await user.click(
      screen.getByRole("button", { name: "Inspect text encoding" }),
    );
    await user.click(screen.getByRole("button", { name: "Copy JSON report" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.not.stringContaining("Hello 世界"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"bom": "UTF-16LE"'),
      "text-encoding-report.json",
      "application/json;charset=utf-8",
    );
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(
      screen.queryByText("private-client-name.txt"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Read-only preview"),
    ).not.toBeInTheDocument();
  });

  it("cancels an in-flight inspection", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor = {
      execute: vi.fn(
        (
          _request: TextEncodingWorkerRequest,
          options?: { signal?: AbortSignal },
        ) =>
          new Promise<never>(() => {
            signal = options?.signal;
          }),
      ),
    } as ToolExecutor<TextEncodingWorkerRequest, TextEncodingInspectionResult>;
    render(<TextEncodingInspector locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Choose file"),
      new File(["x"], "x.txt"),
    );
    await user.click(
      screen.getByRole("button", { name: "Inspect text encoding" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    expect(
      screen.getByRole("button", { name: "Inspect text encoding" }),
    ).toBeEnabled();
  });

  it("localizes stable read and timeout errors", async () => {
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
      <TextEncodingInspector
        locale="zh"
        executor={
          { execute } as ToolExecutor<
            TextEncodingWorkerRequest,
            TextEncodingInspectionResult
          >
        }
      />,
    );
    await user.upload(
      screen.getByLabelText("选择文件"),
      new File(["x"], "x.txt"),
    );
    await user.click(screen.getByRole("button", { name: "检查文本编码" }));
    expect(screen.getByRole("alert")).toHaveTextContent("无法读取所选文件");
    await user.click(screen.getByRole("button", { name: "检查文本编码" }));
    expect(screen.getByRole("alert")).toHaveTextContent("超过 30 秒");
  });
});
