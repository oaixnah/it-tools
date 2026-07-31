import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ImageConversionResult,
  ImageConversionWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { ImageFormatConverter } from "./image-format-converter";

const source = () =>
  new File(
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    "private-世界.png",
    { type: "image/png" },
  );

function result(): ImageConversionResult {
  const blob = new Blob(["jpeg"], { type: "image/jpeg" });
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

describe("ImageFormatConverter", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:result");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("selects format and quality, previews, and downloads a fixed name", async () => {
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
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("640 × 480")).toBeVisible();
    expect(screen.getByText("image/png → image/jpeg")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download converted image" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "converted-image.jpg",
    );
  });

  it("cancels work and clears local state", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<
      ImageConversionWorkerRequest,
      ImageConversionResult
    > = {
      execute: vi.fn((_input, options) => {
        signal = options?.signal;
        return new Promise(() => undefined);
      }),
    };
    render(<ImageFormatConverter locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose image"), source());
    await user.click(screen.getByRole("button", { name: "Convert image" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private-世界.png")).not.toBeInTheDocument();
  });

  it("localizes same-format errors and rejects oversized files early", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<
      ImageConversionWorkerRequest,
      ImageConversionResult
    > = {
      execute: vi.fn(async () => ({
        ok: false as const,
        error: {
          code: "INVALID_INPUT" as const,
          message: "Same format.",
          path: "outputFormat",
        },
      })),
    };
    render(<ImageFormatConverter locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择图片"), source());
    await user.click(screen.getByRole("button", { name: "转换图片" }));
    expect(
      await screen.findByText(
        "请选择与检测到的源格式不同、且浏览器支持的输出格式。",
      ),
    ).toBeVisible();

    await user.upload(
      screen.getByLabelText("选择图片"),
      new File([new Uint8Array(25 * 1024 * 1024 + 1)], "large.png", {
        type: "image/png",
      }),
    );
    expect(screen.getByText("图片不能超过 25 MiB。")).toBeVisible();
  });
});
