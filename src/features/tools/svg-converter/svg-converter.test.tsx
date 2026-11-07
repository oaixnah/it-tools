import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  SvgPngResult,
  SvgPngWorkerRequest,
} from "@/lib/tools/image-transformation/types";
import type { ToolExecutor } from "@/lib/tools/types";

const hooks = vi.hoisted(() => ({
  copyText: vi.fn(async (_text: string) => undefined),
  downloadText: vi.fn(),
  downloadImageBlob: vi.fn(),
  createObjectURL: vi.fn(() => "blob:converted-svg"),
  revokeObjectURL: vi.fn(),
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));
vi.mock("../image-workbench-shared", async () => {
  const React = await import("react");
  return {
    downloadImageBlob: hooks.downloadImageBlob,
    useImageObjectUrl(value: Blob | null) {
      return React.useMemo(
        () => (value ? "blob:converted-svg" : null),
        [value],
      );
    },
  };
});

import { SvgConverter } from "./svg-converter";

beforeEach(() => {
  Object.values(hooks).forEach((hook) => hook.mockClear());
  localStorage.clear();
  sessionStorage.clear();
});

function pngExecutor() {
  return {
    execute: vi.fn(async (input: SvgPngWorkerRequest) => ({
      ok: true as const,
      value: {
        schemaVersion: 1,
        blob: new Blob(["png"], { type: "image/png" }),
        outputMimeType: "image/png",
        outputWidth: input.width,
        outputHeight: input.height,
        outputBytes: 3,
        fileName: "converted-svg.png",
      } satisfies SvgPngResult,
    })),
  } satisfies ToolExecutor<SvgPngWorkerRequest, SvgPngResult>;
}

const bitmap = {
  width: 2,
  height: 2,
  close: vi.fn(),
} as unknown as ImageBitmap;

describe("SvgConverter", () => {
  it("creates, copies, downloads, and previews a safe Data URI", async () => {
    const user = userEvent.setup();
    render(
      <SvgConverter
        locale="en"
        executor={pngExecutor()}
        decodeBitmap={async () => bitmap}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Convert SVG" }));
    const result = screen.getByTestId("svg-converter-result");
    expect(result).toHaveTextContent("Source matched the allowlist");
    expect(
      (screen.getByLabelText("Data URI output") as HTMLTextAreaElement).value,
    ).toMatch(/^data:image\/svg\+xml;base64,/u);
    expect(screen.getByRole("img", { name: "Result preview" })).toHaveAttribute(
      "src",
      expect.stringMatching(/^data:image\/svg\+xml;base64,/u),
    );
    await user.click(screen.getByRole("button", { name: "Copy Data URI" }));
    await waitFor(() => expect(hooks.copyText).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Download result" }));
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.any(String),
      "svg-data-uri.txt",
      "text/plain;charset=utf-8",
    );
  });

  it("passes only sanitized SVG and controlled dimensions to the PNG worker", async () => {
    const user = userEvent.setup();
    const executor = pngExecutor();
    render(
      <SvgConverter
        locale="zh"
        executor={executor}
        decodeBitmap={async () => bitmap}
      />,
    );
    const marker = "PRIVATE_CONVERTER_UI_93f1";
    await user.type(
      screen.getByLabelText("SVG 原文"),
      `<svg xmlns="http://www.w3.org/2000/svg"><script>${marker}</script><rect width="2" height="2"/></svg>`,
    );
    await user.click(screen.getByRole("button", { name: "PNG" }));
    await user.clear(screen.getByLabelText("PNG 宽度"));
    await user.type(screen.getByLabelText("PNG 宽度"), "320");
    await user.clear(screen.getByLabelText("PNG 高度"));
    await user.type(screen.getByLabelText("PNG 高度"), "240");
    await user.click(screen.getByRole("button", { name: "转换 SVG" }));
    await waitFor(() => expect(executor.execute).toHaveBeenCalledOnce());
    const request = executor.execute.mock.calls[0]![0];
    expect(request).toMatchObject({
      task: "svg-png",
      bitmap,
      width: 320,
      height: 240,
    });
    expect(screen.getByTestId("svg-converter-result")).not.toHaveTextContent(
      marker,
    );
    await user.click(screen.getByRole("button", { name: "下载结果" }));
    expect(hooks.downloadImageBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "converted-svg.png",
    );
  });

  it("confirms strict SVG replacement without persistence", async () => {
    const user = userEvent.setup();
    render(
      <SvgConverter
        locale="en"
        executor={pngExecutor()}
        decodeBitmap={async () => bitmap}
      />,
    );
    const input = screen.getByLabelText("SVG source");
    await user.type(input, "<svg>existing</svg>");
    const source =
      '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>';
    await user.upload(
      screen.getByLabelText("Upload SVG file"),
      new File([source], "private.svg", { type: "image/svg+xml" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Replace “SVG source”?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(input).toHaveValue("<svg>existing</svg>");
    await user.upload(
      screen.getByLabelText("Upload SVG file"),
      new File([source], "private.svg", { type: "image/svg+xml" }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(input).toHaveValue(source);
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });
});
