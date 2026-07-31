import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ImageCropResult,
  ImageCropWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { ImageCropRotate } from "./image-crop-rotate";

const source = () =>
  new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "private-世界.jpg", {
    type: "image/jpeg",
  });

function result(): ImageCropResult {
  const blob = new Blob(["png"], { type: "image/png" });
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

describe("ImageCropRotate", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:result");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("configures crop, rotation, format, and fixed-name download", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<ImageCropWorkerRequest, ImageCropResult> = {
      execute,
    };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<ImageCropRotate locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose image"), source());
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
        options: expect.objectContaining({
          x: 10,
          y: 20,
          width: 400,
          height: 300,
          rotation: 90,
          outputFormat: "png",
        }),
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("300 × 400")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download cropped image" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "cropped-image.png",
    );
  });

  it("cancels work and clears local state", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<ImageCropWorkerRequest, ImageCropResult> = {
      execute: vi.fn((_input, options) => {
        signal = options?.signal;
        return new Promise(() => undefined);
      }),
    };
    render(<ImageCropRotate locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose image"), source());
    await user.click(screen.getByRole("button", { name: "Crop and rotate" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private-世界.jpg")).not.toBeInTheDocument();
  });

  it("localizes crop errors and rejects oversized files early", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<ImageCropWorkerRequest, ImageCropResult> = {
      execute: vi.fn(async () => ({
        ok: false as const,
        error: {
          code: "INVALID_INPUT" as const,
          message: "Outside image.",
          path: "width",
        },
      })),
    };
    render(<ImageCropRotate locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择图片"), source());
    await user.click(screen.getByRole("button", { name: "裁剪并旋转" }));
    expect(
      await screen.findByText(
        "裁剪坐标和尺寸必须是有效整数，且裁剪框必须完全位于源图片内。",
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
