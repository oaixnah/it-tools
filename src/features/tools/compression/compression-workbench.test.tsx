import { gzipSync } from "node:zlib";
import { EditorView } from "@codemirror/view";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { bytesToHex } from "@/lib/tools/binary";
import { executeCompression } from "@/lib/tools/compression/transform";
import type {
  CompressionRequest,
  CompressionResponse,
} from "@/lib/tools/compression/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import { CompressionWorkbench } from "./compression-workbench";

const executor: ToolExecutor<CompressionRequest, CompressionResponse> = {
  execute(input) {
    return executeCompression(input);
  },
};

function editorViewFor(element: HTMLElement) {
  const view = EditorView.findFromDOM(element);
  if (!view) throw new Error("Expected CodeMirror editor view");
  return view;
}

function replaceEditor(element: HTMLElement, value: string) {
  const view = editorViewFor(element);
  act(() => {
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
    });
  });
}

function editorValue(element: HTMLElement) {
  return editorViewFor(element).state.doc.toString();
}

describe("CompressionWorkbench", () => {
  it("compresses empty or populated UTF-8 text and exposes byte outputs", async () => {
    const user = userEvent.setup();
    render(<CompressionWorkbench locale="en" executor={executor} />);

    const run = screen.getByRole("button", { name: "Compress" });
    expect(run).toBeEnabled();
    replaceEditor(screen.getByLabelText("Text to compress"), "Hello 世界");
    await user.click(run);

    await waitFor(() =>
      expect(screen.getByLabelText("Compression output")).not.toHaveValue(""),
    );
    expect(screen.getByRole("button", { name: "Gzip" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Copy output" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Download output" }),
    ).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Base64" }));
    expect(
      screen.getByLabelText<HTMLInputElement>("Compression output").value,
    ).toMatch(/^[A-Za-z0-9+/]+=*$/);
  });

  it("decompresses Hex input to strict UTF-8 text", async () => {
    const user = userEvent.setup();
    render(<CompressionWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Operation", "Decompress");
    const compressed = gzipSync(new TextEncoder().encode("restored text"));
    replaceEditor(
      screen.getByLabelText("HEX compressed input"),
      bytesToHex(compressed),
    );
    await user.click(screen.getByRole("button", { name: "Decompress" }));

    await waitFor(() =>
      expect(screen.getByLabelText("Compression output")).toHaveValue(
        "restored text",
      ),
    );
    expect(screen.getByRole("button", { name: "UTF-8" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("isolates text history across operations and file input", async () => {
    const user = userEvent.setup();
    render(<CompressionWorkbench locale="en" executor={executor} />);

    const source = screen.getByLabelText("Text to compress");
    expect(screen.getByRole("toolbar", { name: "Edit history" })).toBeVisible();
    replaceEditor(source, "source text");
    await user.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(editorValue(source)).toBe(""));
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(editorValue(source)).toBe("source text");

    await chooseSelectOption(user, "Operation", "Decompress");
    const binary = screen.getByLabelText("HEX compressed input");
    expect(screen.getByRole("toolbar", { name: "Edit history" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    replaceEditor(binary, "1f8b");

    await chooseSelectOption(user, "Input mode", "Base64");
    expect(editorValue(screen.getByLabelText("BASE64 compressed input"))).toBe(
      "1f8b",
    );
    expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();

    await chooseSelectOption(user, "Input mode", "File");
    expect(
      screen.queryByRole("toolbar", { name: "Edit history" }),
    ).not.toBeInTheDocument();
    await chooseSelectOption(user, "Input mode", "Hex");
    expect(editorValue(screen.getByLabelText("HEX compressed input"))).toBe(
      "1f8b",
    );
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();

    await chooseSelectOption(user, "Operation", "Compress");
    expect(editorValue(screen.getByLabelText("Text to compress"))).toBe(
      "source text",
    );
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  it("switches quality ranges and accepts a zero-byte file", async () => {
    const user = userEvent.setup();
    render(<CompressionWorkbench locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Brotli" }));
    const quality = screen.getByLabelText("Brotli quality");
    expect(quality).toHaveValue(5);
    expect(quality).toHaveAttribute("min", "1");
    expect(quality).toHaveAttribute("max", "11");

    await user.clear(quality);
    await user.type(quality, "0");
    expect(screen.getByRole("button", { name: "Compress" })).toBeDisabled();
    await user.clear(quality);
    await user.type(quality, "5");

    await user.upload(
      screen.getByLabelText("Choose input file"),
      new File([], "empty.bin"),
    );
    expect(screen.getByText("empty.bin")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Compress" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Compression output")).not.toHaveValue(""),
    );
  });

  it("cancels an in-flight worker execution", async () => {
    const user = userEvent.setup();
    const pending: ToolExecutor<CompressionRequest, CompressionResponse> = {
      execute(_input, options) {
        return new Promise((resolve) => {
          options?.signal?.addEventListener("abort", () =>
            resolve({
              ok: false,
              error: { code: "CANCELLED", message: "Cancelled" },
            }),
          );
        });
      },
    };
    render(<CompressionWorkbench locale="en" executor={pending} />);

    await user.click(screen.getByRole("button", { name: "Compress" }));
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(cancel).toBeVisible();
    await user.click(cancel);
    expect(
      screen.queryByRole("button", { name: "Cancel" }),
    ).not.toBeInTheDocument();
  });

  it("downloads the exact binary result", async () => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:compression");
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => undefined);
    render(<CompressionWorkbench locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Compress" }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Download output" }),
      ).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Download output" }));
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:compression");

    click.mockRestore();
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
  });
});
