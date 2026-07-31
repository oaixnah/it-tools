import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ImageResizeResult,
  ImageResizeWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { ImageResizer } from "./image-resizer";

function file() {
  return new File(
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    "private-世界.png",
    { type: "image/png" },
  );
}

function result(): ImageResizeResult {
  const blob = new Blob(["jpeg-output"], { type: "image/jpeg" });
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

describe("ImageResizer", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:result");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("uploads, configures, resizes, previews, and downloads a fixed name", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<ImageResizeWorkerRequest, ImageResizeResult> =
      {
        execute,
      };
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
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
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
    const anchor = click.mock.instances[0] as HTMLAnchorElement;
    expect(anchor.download).toBe("resized-image.jpg");
  });

  it("cancels work and clears file state", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<ImageResizeWorkerRequest, ImageResizeResult> =
      {
        execute: vi.fn((_input, options) => {
          signal = options?.signal;
          return new Promise(() => undefined);
        }),
      };
    render(<ImageResizer locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose image"), file());
    await user.click(screen.getByRole("button", { name: "Resize image" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private-世界.png")).not.toBeInTheDocument();
  });

  it("localizes stable errors and rejects oversized selection early", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<ImageResizeWorkerRequest, ImageResizeResult> =
      {
        execute: vi.fn(async () => ({
          ok: false as const,
          error: {
            code: "INVALID_INPUT" as const,
            message: "Invalid width.",
            path: "width",
          },
        })),
      };
    render(<ImageResizer locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择图片"), file());
    await user.click(screen.getByRole("button", { name: "缩放图片" }));
    expect(
      await screen.findByText("宽度和高度必须为 1–8192 的整数。"),
    ).toBeVisible();

    const oversized = new File(
      [new Uint8Array(25 * 1024 * 1024 + 1)],
      "large.png",
      { type: "image/png" },
    );
    await user.upload(screen.getByLabelText("选择图片"), oversized);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "图片不能超过 25 MiB。",
      ),
    );
  });
});
