import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ImageCompressionResult,
  ImageCompressionWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { ImageCompressor } from "./image-compressor";

function file() {
  return new File(
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    "private-世界.png",
    { type: "image/png" },
  );
}

function result(): ImageCompressionResult {
  const blob = new Blob(["png"], { type: "image/png" });
  return {
    schemaVersion: 1,
    blob,
    mimeType: "image/png",
    width: 640,
    height: 480,
    inputBytes: 8,
    outputBytes: blob.size,
    sizeChangeBytes: -5,
    sizeChangePercent: -62.5,
    fileName: "compressed-image.png",
  };
}

describe("ImageCompressor", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:result");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("uploads, configures, reports measured savings, and downloads a fixed name", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<
      ImageCompressionWorkerRequest,
      ImageCompressionResult
    > = { execute };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<ImageCompressor locale="en" executor={executor} />);

    await user.upload(screen.getByLabelText("Choose image"), file());
    await user.clear(screen.getByLabelText("JPEG / WebP quality"));
    await user.type(screen.getByLabelText("JPEG / WebP quality"), "72");
    await user.click(screen.getByRole("button", { name: "Compress image" }));

    expect(execute).toHaveBeenCalledWith(
      {
        task: "compress",
        file: expect.any(File),
        options: { quality: 72 },
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("640 × 480")).toBeVisible();
    expect(screen.getByText("Reduced 5 bytes (62.5%)")).toBeVisible();
    expect(screen.getByText(/not guaranteed to reduce size/)).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download compressed image" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "compressed-image.png",
    );
  });

  it("cancels work and clears file state", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<
      ImageCompressionWorkerRequest,
      ImageCompressionResult
    > = {
      execute: vi.fn((_input, options) => {
        signal = options?.signal;
        return new Promise(() => undefined);
      }),
    };
    render(<ImageCompressor locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose image"), file());
    await user.click(screen.getByRole("button", { name: "Compress image" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private-世界.png")).not.toBeInTheDocument();
  });

  it("localizes errors and rejects oversized selection early", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<
      ImageCompressionWorkerRequest,
      ImageCompressionResult
    > = {
      execute: vi.fn(async () => ({
        ok: false as const,
        error: {
          code: "INVALID_INPUT" as const,
          message: "Invalid quality.",
          path: "quality",
        },
      })),
    };
    render(<ImageCompressor locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择图片"), file());
    await user.click(screen.getByRole("button", { name: "压缩图片" }));
    expect(await screen.findByText("质量必须为 1–100 的整数。")).toBeVisible();

    const oversized = new File(
      [new Uint8Array(25 * 1024 * 1024 + 1)],
      "large.png",
      { type: "image/png" },
    );
    await user.upload(screen.getByLabelText("选择图片"), oversized);
    expect(screen.getByText("图片不能超过 25 MiB。")).toBeVisible();
  });
});
