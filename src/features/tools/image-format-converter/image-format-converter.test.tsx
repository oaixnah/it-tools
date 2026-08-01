import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ImageConversionBatchArchiveResult,
  ImageConversionBatchArchiveWorkerRequest,
  ImageConversionResult,
  ImageConversionWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutionResult, ToolExecutor } from "@/lib/tools/types";
import { ImageFormatConverter } from "./image-format-converter";

function source(name = "private-世界.png") {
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

function result(contents = "jpeg"): ImageConversionResult {
  const blob = new Blob([contents], { type: "image/jpeg" });
  return {
    schemaVersion: 1,
    blob,
    sourceMimeType: "image/png",
    outputMimeType: "image/jpeg",
    width: 640,
    height: 480,
    inputBytes: 8,
    outputBytes: blob.size,
    fileName: "converted-image.jpg",
  };
}

function archiveResult(): ImageConversionBatchArchiveResult {
  const blob = new Blob(["zip"], { type: "application/zip" });
  return {
    schemaVersion: 1,
    blob,
    entries: [],
    outputBytes: blob.size,
    fileName: "converted-images.zip",
  };
}

function archiveExecutor(
  execute = vi.fn(async () => ({
    ok: true as const,
    value: archiveResult(),
  })),
): ToolExecutor<
  ImageConversionBatchArchiveWorkerRequest,
  ImageConversionBatchArchiveResult
> {
  return { execute };
}

describe("ImageFormatConverter", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:result");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("preserves the single-image format, quality, preview, fixed download, and release flow", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<
      ImageConversionWorkerRequest,
      ImageConversionResult
    > = { execute };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<ImageFormatConverter locale="en" executor={executor} />);

    await user.upload(screen.getByLabelText("Choose image"), source());
    await user.click(screen.getByLabelText("Output format"));
    await user.click(screen.getByRole("option", { name: "JPEG" }));
    await user.clear(screen.getByLabelText("JPEG / WebP quality"));
    await user.type(screen.getByLabelText("JPEG / WebP quality"), "74");
    await user.click(screen.getByRole("button", { name: "Convert image" }));
    expect(execute).toHaveBeenCalledWith(
      {
        task: "convert",
        file: expect.any(File),
        options: { outputFormat: "jpeg", quality: 74 },
      },
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        onProgress: expect.any(Function),
      }),
    );
    expect(await screen.findByText("640 × 480")).toBeVisible();
    expect(screen.getByText("image/png → image/jpeg")).toBeVisible();
    expect(
      screen.getByRole("img", { name: "Converted result" }),
    ).toHaveAttribute("src", "blob:result");
    await user.click(
      screen.getByRole("button", { name: "Download converted image" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "converted-image.jpg",
    );
    await user.click(screen.getByRole("button", { name: "Release result" }));
    expect(
      screen.queryByRole("img", { name: "Converted result" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Result released")).toBeVisible();
  });

  it("keeps partial batch successes when same-format items fail, then downloads numbered outputs and ZIP", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(
      async (
        input: ImageConversionWorkerRequest,
      ): Promise<ToolExecutionResult<ImageConversionResult>> =>
        input.file.name === "same.jpg"
          ? {
              ok: false,
              error: {
                code: "INVALID_INPUT",
                message: "The target format matches the source format.",
                path: "outputFormat",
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
      <ImageFormatConverter
        locale="en"
        executor={{ execute }}
        archiveExecutor={archiveExecutor(archiveExecute)}
      />,
    );

    await user.upload(screen.getByLabelText("Choose image"), [
      source("first.png"),
      source("same.jpg"),
      source("third.png"),
    ]);
    await user.click(screen.getByLabelText("Output format"));
    await user.click(screen.getByRole("option", { name: "JPEG" }));
    await user.click(screen.getByRole("button", { name: "Convert 3 images" }));

    expect(
      await screen.findByText("2 succeeded · 1 failed · 0 cancelled"),
    ).toBeVisible();
    expect(execute).toHaveBeenCalledTimes(3);
    expect(
      screen.getByText("The target format matches the source format."),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download result for third.png" }),
    );
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "converted-image-003.jpg",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Download 2 successful results (ZIP)",
      }),
    );
    expect(archiveExecute).toHaveBeenCalledWith(
      {
        task: "conversion-batch-archive",
        outputs: [
          expect.objectContaining({ ordinal: 1, mimeType: "image/jpeg" }),
          expect.objectContaining({ ordinal: 3, mimeType: "image/jpeg" }),
        ],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect((click.mock.instances[1] as HTMLAnchorElement).download).toBe(
      "converted-images.zip",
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
        _input: ImageConversionWorkerRequest,
        options = {},
      ): Promise<ToolExecutionResult<ImageConversionResult>> =>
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
    render(<ImageFormatConverter locale="en" executor={{ execute }} />);
    await user.upload(screen.getByLabelText("Choose image"), [
      source("first.png"),
      source("second.png"),
      source("queued.png"),
    ]);
    await user.click(screen.getByRole("button", { name: "Convert 3 images" }));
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

  it("localizes same-format errors and rejects invalid quality, item, total, and count limits", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message: "Same format.",
        path: "outputFormat",
      },
    }));
    render(<ImageFormatConverter locale="zh" executor={{ execute }} />);
    await user.upload(screen.getByLabelText("选择图片"), source());
    await user.click(screen.getByRole("button", { name: "转换图片" }));
    expect(
      await screen.findByText(
        "请选择与检测到的源格式不同、且浏览器支持的输出格式。",
      ),
    ).toBeVisible();

    await user.clear(screen.getByLabelText("JPEG / WebP 质量"));
    await user.type(screen.getByLabelText("JPEG / WebP 质量"), "0");
    await user.click(screen.getByRole("button", { name: "转换图片" }));
    expect(execute).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "质量必须为 1–100 的整数。",
    );

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: [declaredSize(source("large.png"), 25 * 1024 * 1024 + 1)],
      },
    });
    expect(screen.getByText("每张图片不能超过 25 MiB。")).toBeVisible();

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: Array.from({ length: 5 }, (_, index) =>
          declaredSize(source(`${index}.png`), 25 * 1024 * 1024),
        ),
      },
    });
    expect(screen.getByText("所选图片总计不能超过 100 MiB。")).toBeVisible();

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: {
        files: Array.from({ length: 101 }, (_, index) =>
          source(`${index}.png`),
        ),
      },
    });
    expect(screen.getByText("一次最多选择 100 张图片。")).toBeVisible();
  });
});
