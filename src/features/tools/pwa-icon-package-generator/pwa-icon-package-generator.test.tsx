import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  PwaIconPackageResult,
  PwaIconPackageWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { PwaIconPackageGenerator } from "./pwa-icon-package-generator";

function file() {
  return new File(
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    "private-app-icon.png",
    { type: "image/png" },
  );
}

function result(): PwaIconPackageResult {
  const blob = new Blob(["zip"], { type: "application/zip" });
  return {
    schemaVersion: 1,
    blob,
    previewBlob: new Blob(["png"], { type: "image/png" }),
    sourceMimeType: "image/png",
    sourceWidth: 800,
    sourceHeight: 600,
    backgroundColor: "#336699",
    maskableSafeZoneDiameter: 410,
    maskableArtworkBox: 289,
    entries: [
      {
        fileName: "icon-192.png",
        width: 192,
        height: 192,
        purpose: "any",
        bytes: 20,
      },
      {
        fileName: "icon-512.png",
        width: 512,
        height: 512,
        purpose: "any",
        bytes: 30,
      },
      {
        fileName: "icon-maskable-512.png",
        width: 512,
        height: 512,
        purpose: "maskable",
        bytes: 40,
      },
    ],
    outputBytes: blob.size,
    fileName: "pwa-icon-package.zip",
  };
}

describe("PwaIconPackageGenerator", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:source")
      .mockReturnValue("blob:preview");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("configures, generates, previews, lists, and downloads the fixed ZIP", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<
      PwaIconPackageWorkerRequest,
      PwaIconPackageResult
    > = { execute };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<PwaIconPackageGenerator locale="en" executor={executor} />);

    await user.upload(screen.getByLabelText("Choose image"), file());
    await user.clear(screen.getByLabelText("Maskable background color"));
    await user.type(
      screen.getByLabelText("Maskable background color"),
      "#336699",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate PWA icon package" }),
    );
    expect(execute).toHaveBeenCalledWith(
      {
        task: "pwa-icon-package",
        file: expect.any(File),
        options: { backgroundColor: "#336699" },
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText("icon-maskable-512.png")).toBeVisible();
    expect(screen.getByTestId("maskable-safe-zone")).toBeVisible();
    expect(screen.getByText(/410px.*289px/u)).toBeVisible();
    expect(
      screen.getByRole("img", { name: "PWA icon package" }),
    ).toHaveAttribute("src", "blob:preview");

    await user.click(
      screen.getByRole("button", { name: "Download PWA icon ZIP" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "pwa-icon-package.zip",
    );
  });

  it("invalidates stale output, cancels, and clears", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<
      PwaIconPackageWorkerRequest,
      PwaIconPackageResult
    > = {
      execute: vi
        .fn()
        .mockResolvedValueOnce({ ok: true as const, value: result() })
        .mockImplementationOnce((_input, options) => {
          signal = options?.signal;
          return new Promise(() => undefined);
        }),
    };
    render(<PwaIconPackageGenerator locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose image"), file());
    await user.click(
      screen.getByRole("button", { name: "Generate PWA icon package" }),
    );
    expect(await screen.findByText("icon-192.png")).toBeVisible();
    await user.type(screen.getByLabelText("Maskable background color"), "0");
    expect(screen.queryByText("icon-192.png")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Generate PWA icon package" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private-app-icon.png")).not.toBeInTheDocument();
  });

  it("localizes background validation errors", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<
      PwaIconPackageWorkerRequest,
      PwaIconPackageResult
    > = {
      execute: vi.fn(async () => ({
        ok: false as const,
        error: {
          code: "INVALID_INPUT" as const,
          message: "Bad color.",
          path: "backgroundColor",
        },
      })),
    };
    render(<PwaIconPackageGenerator locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择图片"), file());
    await user.click(screen.getByRole("button", { name: "生成 PWA 图标包" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Maskable 背景必须是六位不透明 HEX",
    );
  });
});
