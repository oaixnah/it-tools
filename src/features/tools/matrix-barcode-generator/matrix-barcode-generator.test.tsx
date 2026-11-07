import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { generateMatrixBarcode } from "@/lib/tools/barcode/matrix-transform";
import { bwipMatrixBarcodeRenderer } from "@/lib/tools/barcode/render";
import type {
  GeneratedMatrixBarcode,
  MatrixBarcodeRequest,
} from "@/lib/tools/barcode/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { MatrixBarcodeGenerator } from "./matrix-barcode-generator";

const hooks = vi.hoisted(() => ({ output: "", toastSuccess: vi.fn() }));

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
  MatrixBarcodeRequest,
  GeneratedMatrixBarcode
> {
  return {
    execute: async (request) =>
      generateMatrixBarcode(request, bwipMatrixBarcodeRenderer),
  };
}

beforeEach(() => {
  hooks.output = "";
  hooks.toastSuccess.mockClear();
  vi.restoreAllMocks();
  vi.spyOn(URL, "createObjectURL")
    .mockReturnValueOnce("blob:matrix-preview")
    .mockReturnValue("blob:matrix-download");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("MatrixBarcodeGenerator", () => {
  it("generates a Unicode Data Matrix sample and publishes SVG", async () => {
    const user = userEvent.setup();
    render(<MatrixBarcodeGenerator locale="en" executor={localExecutor()} />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate matrix barcode" }),
    );
    await expect(
      screen.findByAltText("Generated matrix barcode preview"),
    ).resolves.toHaveAttribute("src", "blob:matrix-preview");
    expect(screen.getAllByText("Data Matrix")).toHaveLength(2);
    expect(hooks.output).toMatch(/^<svg/u);
  });

  it("switches to PDF417 and resets stale output", async () => {
    const user = userEvent.setup();
    render(<MatrixBarcodeGenerator locale="en" executor={localExecutor()} />);
    await user.click(screen.getByLabelText("Barcode standard"));
    await user.click(screen.getByRole("option", { name: "PDF417" }));
    await user.type(screen.getByLabelText("Barcode text"), "PDF417 payload");
    await user.click(
      screen.getByRole("button", { name: "Generate matrix barcode" }),
    );
    await screen.findByAltText("Generated matrix barcode preview");
    expect(screen.getAllByText("PDF417")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByLabelText("Barcode text")).toHaveValue("");
    expect(hooks.output).toBe("");
  });

  it("localizes invalid NUL input", async () => {
    const executor: ToolExecutor<MatrixBarcodeRequest, GeneratedMatrixBarcode> =
      {
        execute: async () => ({
          ok: false,
          error: { code: "INVALID_INPUT", message: "NUL", path: "text" },
        }),
      };
    const user = userEvent.setup();
    render(<MatrixBarcodeGenerator locale="zh" executor={executor} />);
    await user.type(screen.getByLabelText("条码文本"), "bad");
    await user.click(screen.getByRole("button", { name: "生成矩阵条码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入不含 NUL、Unicode 有效且不超过 1500 个 UTF-8 字节的文本。",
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
    const pngDownloader = vi.fn(async (barcode: GeneratedMatrixBarcode) => {
      downloads.push({ href: "blob:png", name: barcode.pngFileName });
    });
    render(
      <MatrixBarcodeGenerator
        locale="en"
        executor={localExecutor()}
        pngDownloader={pngDownloader}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate matrix barcode" }),
    );
    await screen.findByAltText("Generated matrix barcode preview");
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    await user.click(screen.getByRole("button", { name: "Download PNG" }));
    expect(downloads).toEqual([
      { href: "blob:matrix-download", name: "matrix-barcode.svg" },
      { href: "blob:png", name: "matrix-barcode.png" },
    ]);
  });
});
