import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { bwipLinearBarcodeRenderer } from "@/lib/tools/barcode/render";
import { generateLinearBarcode } from "@/lib/tools/barcode/transform";
import type {
  GeneratedBarcode,
  LinearBarcodeRequest,
} from "@/lib/tools/barcode/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { LinearBarcodeGenerator } from "./linear-barcode-generator";

const hooks = vi.hoisted(() => ({
  output: "",
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: hooks.toastError },
}));
vi.mock(
  "@/components/layout/tool-workspace-provider",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/components/layout/tool-workspace-provider")
      >();
    return {
      ...actual,
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
    };
  },
);

function localExecutor(): ToolExecutor<LinearBarcodeRequest, GeneratedBarcode> {
  return {
    execute: async (request) =>
      generateLinearBarcode(request, bwipLinearBarcodeRenderer),
  };
}

beforeEach(() => {
  hooks.output = "";
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:barcode-preview")
    .mockReturnValue("blob:barcode-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("LinearBarcodeGenerator", () => {
  it("loads a sample, generates Code 128, and publishes SVG to the workspace", async () => {
    const user = userEvent.setup();
    render(<LinearBarcodeGenerator locale="en" executor={localExecutor()} />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    expect(screen.getByLabelText("Barcode value")).toHaveValue(
      "CODE-128 SAMPLE",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate linear barcode" }),
    );
    await expect(
      screen.findByAltText("Generated linear barcode preview"),
    ).resolves.toHaveAttribute("src", "blob:barcode-preview");
    expect(screen.getAllByText("Code 128")).toHaveLength(2);
    expect(hooks.output).toMatch(/^<svg/u);
  });

  it("localizes unsupported Code 39 content and invalidates stale output", async () => {
    const user = userEvent.setup();
    render(<LinearBarcodeGenerator locale="zh" executor={localExecutor()} />);
    await user.type(screen.getByLabelText("条码内容"), "lowercase");
    await user.click(screen.getByLabelText("条码制式"));
    await user.click(screen.getByRole("option", { name: "Code 39" }));
    await user.click(screen.getByRole("button", { name: "生成线性条码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入符合所选条码制式的内容。",
    );
    expect(hooks.output).toBe("");
  });

  it("exports fixed SVG and PNG filenames", async () => {
    const user = userEvent.setup();
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    const pngDownloader = vi.fn(async (barcode: GeneratedBarcode) => {
      downloads.push({ href: "blob:png", name: barcode.pngFileName });
    });
    render(
      <LinearBarcodeGenerator
        locale="en"
        executor={localExecutor()}
        pngDownloader={pngDownloader}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate linear barcode" }),
    );
    await screen.findByAltText("Generated linear barcode preview");
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));
    expect(downloads).toEqual([
      { href: "blob:barcode-download", name: "linear-barcode.svg" },
      { href: "blob:png", name: "linear-barcode.png" },
    ]);
    expect(hooks.toastSuccess).toHaveBeenCalledTimes(2);
  });

  it("resets generated content without retaining it", async () => {
    const user = userEvent.setup();
    render(<LinearBarcodeGenerator locale="en" executor={localExecutor()} />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate linear barcode" }),
    );
    await screen.findByAltText("Generated linear barcode preview");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByLabelText("Barcode value")).toHaveValue("");
    expect(
      screen.queryByAltText("Generated linear barcode preview"),
    ).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("aborts an in-flight worker request", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<LinearBarcodeRequest, GeneratedBarcode> = {
      execute: (_request, options) => {
        signal = options?.signal;
        return new Promise((resolve) => {
          signal?.addEventListener("abort", () =>
            resolve({
              ok: false,
              error: { code: "CANCELLED", message: "Cancelled." },
            }),
          );
        });
      },
    };
    render(<LinearBarcodeGenerator locale="en" executor={executor} />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate linear barcode" }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
