import { gzipSync } from "node:zlib";
import { render, screen, waitFor } from "@testing-library/react";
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

describe("CompressionWorkbench", () => {
  it("compresses empty or populated UTF-8 text and exposes byte outputs", async () => {
    const user = userEvent.setup();
    render(<CompressionWorkbench locale="en" executor={executor} />);

    const run = screen.getByRole("button", { name: "Compress" });
    expect(run).toBeEnabled();
    await user.type(screen.getByLabelText("Text to compress"), "Hello 世界");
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
    await user.type(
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
