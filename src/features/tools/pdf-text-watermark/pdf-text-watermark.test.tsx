import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolExecutor } from "@/lib/tools/types";
import type {
  PdfTextWatermarkResult,
  PdfTextWatermarkWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import { PdfTextWatermark } from "./pdf-text-watermark";

const execute = vi.fn();
const executor = {
  execute,
} as ToolExecutor<PdfTextWatermarkWorkerRequest, PdfTextWatermarkResult>;

beforeEach(() => {
  execute.mockReset();
  URL.createObjectURL = vi.fn(() => "blob:watermarked");
  URL.revokeObjectURL = vi.fn();
  HTMLAnchorElement.prototype.click = vi.fn();
});

describe("PdfTextWatermark", () => {
  it("submits the selected style and downloads the fixed result", async () => {
    const user = userEvent.setup();
    execute.mockResolvedValue({
      ok: true,
      value: {
        schemaVersion: 1,
        blob: new Blob(["pdf"], { type: "application/pdf" }),
        pageCount: 2,
        outputBytes: 3,
        fileName: "watermarked.pdf",
      },
    });
    render(<PdfTextWatermark locale="en" executor={executor} />);
    await user.upload(
      screen.getByLabelText("Choose PDF"),
      new File(["%PDF-source"], "source.pdf", { type: "application/pdf" }),
    );
    await user.clear(screen.getByLabelText("Watermark text"));
    await user.type(screen.getByLabelText("Watermark text"), "DRAFT 42");
    await user.click(screen.getByLabelText("Font size"));
    await user.click(screen.getByRole("option", { name: "72 pt" }));
    await user.click(screen.getByLabelText("Opacity"));
    await user.click(screen.getByRole("option", { name: "30%" }));
    await user.clear(screen.getByLabelText("Color (six-digit HEX)"));
    await user.type(screen.getByLabelText("Color (six-digit HEX)"), "#112233");
    await user.click(screen.getByLabelText("Rotation"));
    await user.click(screen.getByRole("option", { name: "45°" }));
    await user.click(
      screen.getByRole("button", { name: "Add text watermark" }),
    );
    await waitFor(() => expect(execute).toHaveBeenCalledTimes(1));
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      task: "watermark-text",
      text: "DRAFT 42",
      fontSize: 72,
      opacity: 0.3,
      color: "#112233",
      rotation: 45,
    });
    expect(await screen.findByText("watermarked.pdf")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download watermarked PDF" }),
    );
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce();
  });

  it("localizes field errors, invalidates results, and resets defaults", async () => {
    const user = userEvent.setup();
    execute.mockResolvedValue({
      ok: false,
      error: { code: "INVALID_INPUT", message: "bad text", path: "text" },
    });
    render(<PdfTextWatermark locale="zh" executor={executor} />);
    fireEvent.change(screen.getByLabelText("选择 PDF"), {
      target: {
        files: [
          new File(["%PDF-source"], "source.pdf", {
            type: "application/pdf",
          }),
        ],
      },
    });
    await user.click(screen.getByRole("button", { name: "添加文字水印" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "水印必须是 1–120 个可打印 ASCII 字符。",
    );
    await user.clear(screen.getByLabelText("水印文字"));
    await user.type(screen.getByLabelText("水印文字"), "TEMP");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "重置" }));
    expect(screen.getByLabelText("水印文字")).toHaveValue("CONFIDENTIAL");
    expect(screen.getByRole("button", { name: "添加文字水印" })).toBeDisabled();
  });
});
