import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { bwipRetailBarcodeRenderer } from "@/lib/tools/barcode/render";
import { generateRetailBarcode } from "@/lib/tools/barcode/retail-transform";
import type {
  GeneratedRetailBarcode,
  RetailBarcodeRequest,
} from "@/lib/tools/barcode/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { RetailBarcodeGenerator } from "./retail-barcode-generator";

const hooks = vi.hoisted(() => ({
  output: "",
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: vi.fn() },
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

function localExecutor(): ToolExecutor<
  RetailBarcodeRequest,
  GeneratedRetailBarcode
> {
  return {
    execute: async (request) =>
      generateRetailBarcode(request, bwipRetailBarcodeRenderer),
  };
}

beforeEach(() => {
  hooks.output = "";
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:retail-preview")
    .mockReturnValue("blob:retail-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("RetailBarcodeGenerator", () => {
  it("calculates a sample EAN-13 check digit and publishes SVG", async () => {
    const user = userEvent.setup();
    render(<RetailBarcodeGenerator locale="en" executor={localExecutor()} />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate retail barcode" }),
    );
    await expect(
      screen.findByAltText("Generated retail barcode preview"),
    ).resolves.toHaveAttribute("src", "blob:retail-preview");
    expect(screen.getByText("4006381333931")).toBeVisible();
    expect(screen.getByText("Calculated")).toBeVisible();
    expect(hooks.output).toMatch(/^<svg/u);
  });

  it("switches standards, validates a supplied UPC-A check digit, and resets", async () => {
    const user = userEvent.setup();
    render(<RetailBarcodeGenerator locale="en" executor={localExecutor()} />);
    await user.click(screen.getByLabelText("Barcode standard"));
    await user.click(screen.getByRole("option", { name: "UPC-A" }));
    await user.type(screen.getByLabelText("Retail digits"), "036000291452");
    await user.click(
      screen.getByRole("button", { name: "Generate retail barcode" }),
    );
    await screen.findByAltText("Generated retail barcode preview");
    expect(screen.getByText("Validated")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByLabelText("Retail digits")).toHaveValue("");
    expect(hooks.output).toBe("");
  });

  it("localizes invalid digits and check digits", async () => {
    const user = userEvent.setup();
    render(<RetailBarcodeGenerator locale="zh" executor={localExecutor()} />);
    await user.type(screen.getByLabelText("商品数字"), "4006381333932");
    await user.click(screen.getByRole("button", { name: "生成零售条码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入所选制式要求的纯 ASCII 数字，并确保显式校验位正确。",
    );
  });

  it("exports fixed SVG and PNG filenames", async () => {
    const user = userEvent.setup();
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    const pngDownloader = vi.fn(async (barcode: GeneratedRetailBarcode) => {
      downloads.push({ href: "blob:png", name: barcode.pngFileName });
    });
    render(
      <RetailBarcodeGenerator
        locale="en"
        executor={localExecutor()}
        pngDownloader={pngDownloader}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate retail barcode" }),
    );
    await screen.findByAltText("Generated retail barcode preview");
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));
    expect(downloads).toEqual([
      { href: "blob:retail-download", name: "retail-barcode.svg" },
      { href: "blob:png", name: "retail-barcode.png" },
    ]);
  });
});
