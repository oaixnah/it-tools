import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ImageCompressionBatchArchiveResult,
  ImageCompressionBatchArchiveWorkerRequest,
  ImageCompressionResult,
  ImageCompressionWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutionResult, ToolExecutor } from "@/lib/tools/types";
import { ImageCompressor } from "./image-compressor";

function file(name = "private-世界.png") {
  return new File(
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    name,
    { type: "image/png" },
  );
}

function declaredSize(value: File, size: number) {
  Object.defineProperty(value, "size", { value: size });
  return value;
}

function result(contents = "png"): ImageCompressionResult {
  const blob = new Blob([contents], { type: "image/png" });
  return {
    schemaVersion: 1,
    blob,
    mimeType: "image/png",
    width: 640,
    height: 480,
    inputBytes: 8,
    outputBytes: blob.size,
    sizeChangeBytes: blob.size - 8,
    sizeChangePercent: ((blob.size - 8) / 8) * 100,
    fileName: "compressed-image.png",
  };
}

function archiveResult(): ImageCompressionBatchArchiveResult {
  const blob = new Blob(["zip"], { type: "application/zip" });
  return {
    schemaVersion: 1,
    blob,
    entries: [],
    outputBytes: blob.size,
    fileName: "compressed-images.zip",
  };
}

function archiveExecutor(
  execute = vi.fn(async () => ({
    ok: true as const,
    value: archiveResult(),
  })),
): ToolExecutor<
  ImageCompressionBatchArchiveWorkerRequest,
  ImageCompressionBatchArchiveResult
> {
  return { execute };
}

describe("ImageCompressor", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:result");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("preserves the single-image preview, measured result, fixed download, and release flow", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: result("png"),
    }));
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
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        onProgress: expect.any(Function),
      }),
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
    await user.click(
      screen.getByRole("button", {
        name: "Release result for private-世界.png",
      }),
    );
    expect(
      screen.queryByRole("img", { name: "Compressed result" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Result released")).toBeVisible();
  });

  it("keeps partial batch successes, downloads numbered ZIP inputs, and releases retained results", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(
      async (
        input: ImageCompressionWorkerRequest,
      ): Promise<ToolExecutionResult<ImageCompressionResult>> =>
        input.file.name === "broken.png"
          ? {
              ok: false,
              error: {
                code: "INVALID_INPUT",
                message: "Invalid image.",
                path: "file",
              },
            }
          : { ok: true, value: result(input.file.name) },
    );
    const archiveExecute = vi.fn(async () => ({
      ok: true as const,
      value: archiveResult(),
    }));
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(
      <ImageCompressor
        locale="en"
        executor={{ execute }}
        archiveExecutor={archiveExecutor(archiveExecute)}
      />,
    );

    await user.upload(screen.getByLabelText("Choose image"), [
      file("first.png"),
      file("broken.png"),
      file("third.png"),
    ]);
    expect(screen.getByText("3 selected · 24 bytes")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Compress 3 images" }));

    expect(
      await screen.findByText("2 succeeded · 1 failed · 0 cancelled"),
    ).toBeVisible();
    expect(execute).toHaveBeenCalledTimes(3);
    expect(screen.getByText("Invalid image.")).toBeVisible();
    await user.click(
      screen.getByRole("button", {
        name: "Download result for third.png",
      }),
    );
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "compressed-image-003.png",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Download 2 successful results (ZIP)",
      }),
    );
    expect(archiveExecute).toHaveBeenCalledWith(
      {
        task: "compression-batch-archive",
        outputs: [
          expect.objectContaining({ ordinal: 1, mimeType: "image/png" }),
          expect.objectContaining({ ordinal: 3, mimeType: "image/png" }),
        ],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect((click.mock.instances[1] as HTMLAnchorElement).download).toBe(
      "compressed-images.zip",
    );

    await user.click(
      screen.getByRole("button", { name: "Release result for first.png" }),
    );
    expect(
      screen.queryByRole("button", {
        name: /Download .* successful results \(ZIP\)/,
      }),
    ).not.toBeInTheDocument();
  });

  it("cancels queued and running items independently without starting queued work", async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    const execute = vi.fn(
      (
        _input: ImageCompressionWorkerRequest,
        options = {},
      ): Promise<ToolExecutionResult<ImageCompressionResult>> => {
        return new Promise((resolve) => {
          const signal = options.signal!;
          signals.push(signal);
          const cancel = () =>
            resolve({
              ok: false,
              error: { code: "CANCELLED", message: "Cancelled." },
            });
          if (signal.aborted) cancel();
          else signal.addEventListener("abort", cancel, { once: true });
        });
      },
    );
    render(<ImageCompressor locale="en" executor={{ execute }} />);
    await user.upload(screen.getByLabelText("Choose image"), [
      file("first.png"),
      file("second.png"),
      file("queued.png"),
    ]);
    await user.click(screen.getByRole("button", { name: "Compress 3 images" }));
    await vi.waitFor(() => expect(execute).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole("button", { name: "Cancel queued.png" }));
    expect(execute).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("button", { name: "Cancel all" }));
    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(
      await screen.findByText("0 succeeded · 0 failed · 3 cancelled"),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("first.png")).not.toBeInTheDocument();
  });

  it("localizes processor errors and rejects item, total, and count limits before execution", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message: "Invalid quality.",
        path: "quality",
      },
    }));
    render(<ImageCompressor locale="zh" executor={{ execute }} />);
    await user.upload(screen.getByLabelText("选择图片"), file());
    await user.click(screen.getByRole("button", { name: "压缩图片" }));
    expect(await screen.findByText("质量必须为 1–100 的整数。")).toBeVisible();

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: [declaredSize(file("large.png"), 25 * 1024 * 1024 + 1)],
      },
    });
    expect(screen.getByText("每张图片不能超过 25 MiB。")).toBeVisible();

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: Array.from({ length: 5 }, (_, index) =>
          declaredSize(file(`${index}.png`), 25 * 1024 * 1024),
        ),
      },
    });
    expect(screen.getByText("所选图片总计不能超过 100 MiB。")).toBeVisible();

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: Array.from({ length: 101 }, (_, index) => file(`${index}.png`)),
      },
    });
    expect(screen.getByText("一次最多选择 100 张图片。")).toBeVisible();
  });
});
