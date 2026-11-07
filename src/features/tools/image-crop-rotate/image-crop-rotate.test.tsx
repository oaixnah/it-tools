import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ImageCropBatchArchiveResult,
  ImageCropBatchArchiveWorkerRequest,
  ImageCropResult,
  ImageCropWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutionResult, ToolExecutor } from "@/lib/tools/types";
import { ImageCropRotate } from "./image-crop-rotate";

function file(name = "private-世界.jpg") {
  return new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], name, {
    type: "image/jpeg",
  });
}

function declaredSize(value: File, size: number) {
  Object.defineProperty(value, "size", { value: size });
  return value;
}

function result(contents = "png-output"): ImageCropResult {
  const blob = new Blob([contents], { type: "image/png" });
  return {
    schemaVersion: 1,
    blob,
    sourceMimeType: "image/jpeg",
    sourceWidth: 1600,
    sourceHeight: 900,
    outputMimeType: "image/png",
    crop: { x: 10, y: 20, width: 400, height: 300 },
    rotation: 90,
    outputWidth: 300,
    outputHeight: 400,
    outputBytes: blob.size,
    fileName: "cropped-image.png",
  };
}

function archiveResult(): ImageCropBatchArchiveResult {
  const blob = new Blob(["zip"], { type: "application/zip" });
  return {
    schemaVersion: 1,
    blob,
    entries: [],
    outputBytes: blob.size,
    fileName: "cropped-images.zip",
  };
}

function archiveExecutor(
  execute = vi.fn(async () => ({ ok: true as const, value: archiveResult() })),
): ToolExecutor<
  ImageCropBatchArchiveWorkerRequest,
  ImageCropBatchArchiveResult
> {
  return { execute };
}

describe("ImageCropRotate", () => {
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
    const executor: ToolExecutor<ImageCropWorkerRequest, ImageCropResult> = {
      execute,
    };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<ImageCropRotate locale="en" executor={executor} />);

    await user.upload(screen.getByLabelText("Choose image"), file());
    for (const [label, value] of [
      ["Crop X", "10"],
      ["Crop Y", "20"],
      ["Crop width", "400"],
      ["Crop height", "300"],
    ]) {
      await user.clear(screen.getByLabelText(label));
      await user.type(screen.getByLabelText(label), value);
    }
    await user.click(screen.getByLabelText("Clockwise rotation"));
    await user.click(screen.getByRole("option", { name: "90°" }));
    await user.click(screen.getByLabelText("Output format"));
    await user.click(screen.getByRole("option", { name: "PNG" }));
    await user.click(screen.getByRole("button", { name: "Crop and rotate" }));

    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        task: "crop",
        options: {
          x: 10,
          y: 20,
          width: 400,
          height: 300,
          rotation: 90,
          outputFormat: "png",
          quality: 85,
        },
      }),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        onProgress: expect.any(Function),
      }),
    );
    expect(await screen.findByText("300 × 400")).toBeVisible();
    expect(screen.getByRole("img", { name: "Cropped result" })).toHaveAttribute(
      "src",
      "blob:result",
    );
    await user.click(
      screen.getByRole("button", { name: "Download cropped image" }),
    );
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "cropped-image.png",
    );
    await user.click(screen.getByRole("button", { name: "Release result" }));
    expect(
      screen.queryByRole("img", { name: "Cropped result" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Result released")).toBeVisible();
  });

  it("keeps crop-bound failures isolated and downloads numbered outputs and ZIP", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(
      async (
        input: ImageCropWorkerRequest,
      ): Promise<ToolExecutionResult<ImageCropResult>> =>
        input.file.name === "small.jpg"
          ? {
              ok: false,
              error: {
                code: "INVALID_INPUT",
                message: "The crop extends beyond the source width.",
                path: "width",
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
      <ImageCropRotate
        locale="en"
        executor={{ execute }}
        archiveExecutor={archiveExecutor(archiveExecute)}
      />,
    );

    await user.upload(screen.getByLabelText("Choose image"), [
      file("first.jpg"),
      file("small.jpg"),
      file("third.jpg"),
    ]);
    await user.click(
      screen.getByRole("button", { name: "Crop and rotate 3 images" }),
    );

    expect(
      await screen.findByText("2 succeeded · 1 failed · 0 cancelled"),
    ).toBeVisible();
    expect(
      screen.getByText("The crop extends beyond the source width."),
    ).toBeVisible();
    expect(screen.getAllByText(/Source size 1600 × 900/)).toHaveLength(2);
    await user.click(
      screen.getByRole("button", { name: "Download result for third.jpg" }),
    );
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "cropped-image-003.png",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Download 2 successful results (ZIP)",
      }),
    );
    expect(archiveExecute).toHaveBeenCalledWith(
      {
        task: "crop-batch-archive",
        outputs: [
          expect.objectContaining({ ordinal: 1, mimeType: "image/png" }),
          expect.objectContaining({ ordinal: 3, mimeType: "image/png" }),
        ],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect((click.mock.instances[1] as HTMLAnchorElement).download).toBe(
      "cropped-images.zip",
    );

    await user.click(
      screen.getByRole("button", { name: "Release result for first.jpg" }),
    );
    expect(
      screen.queryByRole("button", {
        name: /Download .* successful results \(ZIP\)/,
      }),
    ).not.toBeInTheDocument();
  });

  it("cancels queued and running items without starting queued work", async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    const execute = vi.fn(
      (
        _input: ImageCropWorkerRequest,
        options = {},
      ): Promise<ToolExecutionResult<ImageCropResult>> =>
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
    render(<ImageCropRotate locale="en" executor={{ execute }} />);
    await user.upload(screen.getByLabelText("Choose image"), [
      file("first.jpg"),
      file("second.jpg"),
      file("queued.jpg"),
    ]);
    await user.click(
      screen.getByRole("button", { name: "Crop and rotate 3 images" }),
    );
    await vi.waitFor(() => expect(execute).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole("button", { name: "Cancel queued.jpg" }));
    await user.click(screen.getByRole("button", { name: "Cancel all" }));
    expect(execute).toHaveBeenCalledTimes(2);
    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(
      await screen.findByText("0 succeeded · 0 failed · 3 cancelled"),
    ).toBeVisible();
  });

  it("localizes item errors and rejects invalid options and resource limits early", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message: "Outside image.",
        path: "width",
      },
    }));
    render(<ImageCropRotate locale="zh" executor={{ execute }} />);
    await user.upload(screen.getByLabelText("选择图片"), file());
    await user.click(screen.getByRole("button", { name: "裁剪并旋转" }));
    expect(
      await screen.findByText(
        "裁剪坐标和尺寸必须是有效整数，且裁剪框必须完全位于源图片内。",
      ),
    ).toBeVisible();

    await user.clear(screen.getByLabelText("裁剪 X"));
    await user.type(screen.getByLabelText("裁剪 X"), "-1");
    await user.click(screen.getByRole("button", { name: "裁剪并旋转" }));
    expect(execute).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "X、Y 必须为 0–8192 的整数，宽度和高度必须为 1–8192 的整数。",
    );

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: [declaredSize(file("large.jpg"), 25 * 1024 * 1024 + 1)],
      },
    });
    expect(screen.getByText("每张图片不能超过 25 MiB。")).toBeVisible();

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: Array.from({ length: 5 }, (_, index) =>
          declaredSize(file(`${index}.jpg`), 25 * 1024 * 1024),
        ),
      },
    });
    expect(screen.getByText("所选图片总计不能超过 100 MiB。")).toBeVisible();

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: Array.from({ length: 101 }, (_, index) => file(`${index}.jpg`)),
      },
    });
    expect(screen.getByText("一次最多选择 100 张图片。")).toBeVisible();
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
  });
});
