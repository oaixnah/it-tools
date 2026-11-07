import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({
  copyText: vi.fn(async (_text: string) => undefined),
  downloadText: vi.fn(),
  createObjectURL: vi.fn(() => "blob:safe-svg-preview"),
  revokeObjectURL: vi.fn(),
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));

import { SvgSanitizer } from "./svg-sanitizer";

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.createObjectURL.mockClear();
  hooks.revokeObjectURL.mockClear();
  vi.stubGlobal("URL", {
    createObjectURL: hooks.createObjectURL,
    revokeObjectURL: hooks.revokeObjectURL,
  });
  localStorage.clear();
  sessionStorage.clear();
});

describe("SvgSanitizer", () => {
  it("loads, previews, copies, and downloads the fixed safe artifacts", async () => {
    const user = userEvent.setup();
    render(<SvgSanitizer locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Sanitize SVG" }));
    const result = screen.getByTestId("svg-sanitizer-result");
    expect(result).toHaveTextContent("Sanitized by the version-one policy");
    expect(result).toHaveTextContent("No removals were required");
    expect(screen.getByRole("img", { name: "Safe preview" })).toHaveAttribute(
      "src",
      "blob:safe-svg-preview",
    );
    await user.click(screen.getByRole("button", { name: "Copy SVG" }));
    await waitFor(() => expect(hooks.copyText).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining("<svg"),
      "sanitized.svg",
      "image/svg+xml;charset=utf-8",
    );
    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(hooks.downloadText).toHaveBeenLastCalledWith(
      expect.stringContaining('"safe": true'),
      "svg-sanitization-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("removes active source without echoing it in diagnostics", async () => {
    const user = userEvent.setup();
    render(<SvgSanitizer locale="zh" />);
    const marker = "PRIVATE_COMPONENT_SVG_72a4";
    await user.type(
      screen.getByLabelText("SVG 原文"),
      `<svg xmlns="http://www.w3.org/2000/svg"><script>${marker}</script><path onclick="x()" d="M0 0"/></svg>`,
    );
    await user.click(screen.getByRole("button", { name: "净化 SVG" }));
    const result = screen.getByTestId("svg-sanitizer-result");
    expect(result).toHaveTextContent("已移除不允许内容");
    expect(result).toHaveTextContent("ELEMENT_REMOVED");
    expect(result).toHaveTextContent("ATTRIBUTE_REMOVED");
    expect(result).not.toHaveTextContent(marker);
    await user.click(screen.getByRole("button", { name: "重置" }));
    await user.click(screen.getByRole("button", { name: "净化 SVG" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("请输入 SVG");
  });

  it("confirms strict SVG replacement and rejects unsupported files without persistence", async () => {
    const user = userEvent.setup();
    render(<SvgSanitizer locale="en" />);
    const input = screen.getByLabelText("SVG source");
    await user.type(input, "<svg>existing</svg>");
    const source =
      '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="5" r="4"/></svg>';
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
    await user.upload(
      screen.getByLabelText("Upload SVG file"),
      new File([source], "private.xml", { type: "image/svg+xml" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a file type supported by this input.",
    );
    expect(input).toHaveValue(source);
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });
});
