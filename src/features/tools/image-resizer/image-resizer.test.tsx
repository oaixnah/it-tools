import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ImageResizeBatchArchiveResult,
  ImageResizeBatchArchiveWorkerRequest,
  ImageResizeResult,
  ImageResizeWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutionResult, ToolExecutor } from "@/lib/tools/types";
import { ImageResizer } from "./image-resizer";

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

function result(contents = "jpeg-output"): ImageResizeResult {
  const blob = new Blob([contents], { type: "image/jpeg" });
  return {
    schemaVersion: 1,
    blob,
    sourceMimeType: "image/png",
    sourceWidth: 1600,
    sourceHeight: 900,
    outputMimeType: "image/jpeg",
    outputWidth: 800,
    outputHeight: 450,
    outputBytes: blob.size,
    fileName: "resized-image.jpg",
  };
}

function archiveResult(): ImageResizeBatchArchiveResult {
  const blob = new Blob(["zip"], { type: "application/zip" });
  return {
    schemaVersion: 1,
    blob,
    entries: [],
    outputBytes: blob.size,
    fileName: "resized-images.zip",
  };
}

function archiveExecutor(
  execute = vi.fn(async () => ({
    ok: true as const,
    value: archiveResult(),
  })),
): ToolExecutor<
  ImageResizeBatchArchiveWorkerRequest,
  ImageResizeBatchArchiveResult
> {
  return { execute };
}

describe("ImageResizer", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:result");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("preserves the single-image configuration, preview, fixed download, and release flow", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<ImageResizeWorkerRequest, ImageResizeResult> =
      { execute };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<ImageResizer locale="en" executor={executor} />);

    await user.upload(screen.getByLabelText("Choose image"), file());
    expect(screen.getByText("private-世界.png")).toBeVisible();
    await user.clear(screen.getByLabelText("Target width"));
    await user.type(screen.getByLabelText("Target width"), "400");
    await user.click(screen.getByLabelText("Resize mode"));
    await user.click(
      screen.getByRole("option", { name: "Stretch to exact size" }),
    );
    await user.click(screen.getByLabelText("Output format"));
    await user.click(screen.getByRole("option", { name: "JPEG" }));
    await user.clear(screen.getByLabelText("Lossy quality"));
    await user.type(screen.getByLabelText("Lossy quality"), "72");
    await user.click(screen.getByRole("button", { name: "Resize image" }));

    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        task: "resize",
        file: expect.any(File),
        options: {
          width: 400,
          height: 600,
          mode: "exact",
          outputFormat: "jpeg",
          quality: 72,
        },
      }),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        onProgress: expect.any(Function),
      }),
    );
    expect(await screen.findByText("800 × 450")).toBeVisible();
    expect(screen.getByRole("img", { name: "Resized result" })).toHaveAttribute(
      "src",
      "blob:result",
    );
    await user.click(
      screen.getByRole("button", { name: "Download resized image" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "resized-image.jpg",
    );
    await user.click(screen.getByRole("button", { name: "Release result" }));
    expect(
      screen.queryByRole("img", { name: "Resized result" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Result released")).toBeVisible();
  });

  it("keeps partial batch successes, downloads numbered outputs and ZIP, and releases results", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(
      async (
        input: ImageResizeWorkerRequest,
      ): Promise<ToolExecutionResult<ImageResizeResult>> =>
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
      <ImageResizer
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
    await user.click(screen.getByRole("button", { name: "Resize 3 images" }));

    expect(
      await screen.findByText("2 succeeded · 1 failed · 0 cancelled"),
    ).toBeVisible();
    expect(execute).toHaveBeenCalledTimes(3);
    expect(screen.getByText("Invalid image.")).toBeVisible();
    expect(screen.getAllByText(/Source size 1600 × 900/)).toHaveLength(2);
    await user.click(
      screen.getByRole("button", { name: "Download result for third.png" }),
    );
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "resized-image-003.jpg",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Download 2 successful results (ZIP)",
      }),
    );
    expect(archiveExecute).toHaveBeenCalledWith(
      {
        task: "resize-batch-archive",
        outputs: [
          expect.objectContaining({ ordinal: 1, mimeType: "image/jpeg" }),
          expect.objectContaining({ ordinal: 3, mimeType: "image/jpeg" }),
        ],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect((click.mock.instances[1] as HTMLAnchorElement).download).toBe(
      "resized-images.zip",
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
        _input: ImageResizeWorkerRequest,
        options = {},
      ): Promise<ToolExecutionResult<ImageResizeResult>> =>
        new Promise((resolve) => {
          const signal = options.signal!;
          signals.push(signal);
          const cancel = () =>
            resolve({
              ok: false,
              error: { code: "CANCELLED", message: "Cancelled." },
            });
          if (signal.aborted) cancel();
          else signal.addEventListener("abort", cancel, { once: true });
        }),
    );
    render(<ImageResizer locale="en" executor={{ execute }} />);
    await user.upload(screen.getByLabelText("Choose image"), [
      file("first.png"),
      file("second.png"),
      file("queued.png"),
    ]);
    await user.click(screen.getByRole("button", { name: "Resize 3 images" }));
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

  it("localizes errors and rejects invalid options, item, total, and count limits before execution", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message: "Invalid width.",
        path: "width",
      },
    }));
    render(<ImageResizer locale="zh" executor={{ execute }} />);
    await user.upload(screen.getByLabelText("选择图片"), file());
    await user.click(screen.getByRole("button", { name: "缩放图片" }));
    expect(
      await screen.findByText("宽度和高度必须为 1–8192 的整数。"),
    ).toBeVisible();

    await user.clear(screen.getByLabelText("目标宽度"));
    await user.type(screen.getByLabelText("目标宽度"), "0");
    await user.click(screen.getByRole("button", { name: "缩放图片" }));
    expect(execute).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "宽度和高度必须为 1–8192 的整数。",
    );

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

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
  });
});
