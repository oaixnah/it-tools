import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  FaviconPackageResult,
  FaviconPackageWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { FaviconPackageGenerator } from "./favicon-package-generator";

function file() {
  return new File(
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    "private-logo.png",
    { type: "image/png" },
  );
}

function result(): FaviconPackageResult {
  const blob = new Blob(["zip"], { type: "application/zip" });
  const previewBlob = new Blob(["png"], { type: "image/png" });
  return {
    schemaVersion: 1,
    blob,
    previewBlob,
    sourceMimeType: "image/png",
    sourceWidth: 1200,
    sourceHeight: 600,
    entries: [
      {
        fileName: "favicon.ico",
        width: null,
        height: null,
        bytes: 100,
        format: "ICO",
      },
      {
        fileName: "favicon-16x16.png",
        width: 16,
        height: 16,
        bytes: 20,
        format: "PNG",
      },
      {
        fileName: "favicon-32x32.png",
        width: 32,
        height: 32,
        bytes: 30,
        format: "PNG",
      },
      {
        fileName: "apple-touch-icon.png",
        width: 180,
        height: 180,
        bytes: 40,
        format: "PNG",
      },
    ],
    outputBytes: blob.size,
    fileName: "favicon-package.zip",
  };
}

describe("FaviconPackageGenerator", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:preview");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("uploads, generates, previews, lists files, and downloads a fixed ZIP", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<
      FaviconPackageWorkerRequest,
      FaviconPackageResult
    > = { execute };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<FaviconPackageGenerator locale="en" executor={executor} />);

    await user.upload(screen.getByLabelText("Choose image"), file());
    expect(screen.getByText("private-logo.png")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Generate favicon package" }),
    );

    expect(execute).toHaveBeenCalledWith(
      { task: "favicon-package", file: expect.any(File) },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("favicon.ico")).toBeVisible();
    expect(screen.getByText("apple-touch-icon.png")).toBeVisible();
    expect(
      screen.getByRole("img", { name: "Favicon package" }),
    ).toHaveAttribute("src", "blob:preview");
    await user.click(
      screen.getByRole("button", { name: "Download favicon ZIP" }),
    );
    expect(click).toHaveBeenCalledOnce();
    const anchor = click.mock.instances[0] as HTMLAnchorElement;
    expect(anchor.download).toBe("favicon-package.zip");
  });

  it("cancels work and clears source state", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<
      FaviconPackageWorkerRequest,
      FaviconPackageResult
    > = {
      execute: vi.fn((_input, options) => {
        signal = options?.signal;
        return new Promise(() => undefined);
      }),
    };
    render(<FaviconPackageGenerator locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose image"), file());
    await user.click(
      screen.getByRole("button", { name: "Generate favicon package" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private-logo.png")).not.toBeInTheDocument();
  });

  it("localizes errors and rejects oversized selections early", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<
      FaviconPackageWorkerRequest,
      FaviconPackageResult
    > = {
      execute: vi.fn(async () => ({
        ok: false as const,
        error: {
          code: "LIMIT_EXCEEDED" as const,
          message: "Output too large.",
          path: "output",
        },
      })),
    };
    render(<FaviconPackageGenerator locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择图片"), file());
    await user.click(screen.getByRole("button", { name: "生成 Favicon 包" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Favicon ZIP 超过 32 MiB",
    );

    const oversized = new File(
      [new Uint8Array(25 * 1024 * 1024 + 1)],
      "large.png",
      { type: "image/png" },
    );
    await user.upload(screen.getByLabelText("选择图片"), oversized);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "图片不能超过 25 MiB",
      ),
    );
  });
});
