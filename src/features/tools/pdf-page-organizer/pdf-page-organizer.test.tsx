import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  PdfOrganizeResult,
  PdfOrganizeWorkerRequest,
} from "@/lib/tools/pdf-pages/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { PdfPageOrganizer } from "./pdf-page-organizer";

function pdf() {
  return new File(["%PDF-1.7"], "private.pdf", { type: "application/pdf" });
}

function result(): PdfOrganizeResult {
  const blob = new Blob(["%PDF-output"], { type: "application/pdf" });
  return {
    schemaVersion: 1,
    blob,
    sourcePageCount: 3,
    outputPageCount: 4,
    pages: [
      { sourcePage: 3, rotation: 90, outputRotation: 90 },
      { sourcePage: 1, rotation: 180, outputRotation: 180 },
      { sourcePage: 2, rotation: 180, outputRotation: 270 },
      { sourcePage: 1, rotation: 0, outputRotation: 0 },
    ],
    outputBytes: blob.size,
    fileName: "organized-pages.pdf",
  };
}

describe("PdfPageOrganizer", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:pdf");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("organizes declared pages, reports mappings, and downloads a fixed PDF", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result() }));
    const executor: ToolExecutor<PdfOrganizeWorkerRequest, PdfOrganizeResult> =
      { execute };
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<PdfPageOrganizer locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose PDF"), pdf());
    await user.clear(screen.getByLabelText("Page instructions"));
    await user.type(
      screen.getByLabelText("Page instructions"),
      "3@90,1-2@180,1",
    );
    await user.click(screen.getByRole("button", { name: "Organize pages" }));
    expect(execute).toHaveBeenCalledWith(
      {
        task: "organize",
        file: expect.any(File),
        instructions: "3@90,1-2@180,1",
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(
      await screen.findByText(/Output 3.*source 2.*final 270/),
    ).toBeVisible();
    expect(screen.getByText("organized-pages.pdf")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Download organized PDF" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "organized-pages.pdf",
    );
  });

  it("cancels and clears source data", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor: ToolExecutor<PdfOrganizeWorkerRequest, PdfOrganizeResult> =
      {
        execute: vi.fn((_input, options) => {
          signal = options?.signal;
          return new Promise(() => undefined);
        }),
      };
    render(<PdfPageOrganizer locale="en" executor={executor} />);
    await user.upload(screen.getByLabelText("Choose PDF"), pdf());
    await user.click(screen.getByRole("button", { name: "Organize pages" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByText("private.pdf")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Page instructions")).toHaveValue("1");
  });

  it("localizes instruction failures", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<PdfOrganizeWorkerRequest, PdfOrganizeResult> =
      {
        execute: vi.fn(async () => ({
          ok: false as const,
          error: {
            code: "INVALID_INPUT" as const,
            message: "Out of range.",
            path: "instructions.0",
          },
        })),
      };
    render(<PdfPageOrganizer locale="zh" executor={executor} />);
    await user.upload(screen.getByLabelText("选择 PDF"), pdf());
    await user.click(screen.getByRole("button", { name: "整理页面" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("页面指令无效");
  });
});
