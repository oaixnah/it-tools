import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({
  copyText: vi.fn(async (_text: string) => undefined),
  downloadText: vi.fn(),
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));

import { SvgFormatterMinifier } from "./svg-formatter-minifier";

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  localStorage.clear();
  sessionStorage.clear();
});

describe("SvgFormatterMinifier", () => {
  it("formats, minifies, copies, and downloads stable artifacts", async () => {
    const user = userEvent.setup();
    render(<SvgFormatterMinifier locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Process SVG" }));
    const result = screen.getByTestId("svg-formatter-result");
    expect(result).toHaveTextContent("Source matched the allowlist");
    expect(screen.getByLabelText("Output SVG").textContent).toContain(
      "\n  <defs>",
    );
    await user.click(screen.getByRole("button", { name: "Copy SVG" }));
    await waitFor(() => expect(hooks.copyText).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    expect(hooks.downloadText).toHaveBeenLastCalledWith(
      expect.stringContaining("<svg"),
      "formatted.svg",
      "image/svg+xml;charset=utf-8",
    );

    await user.click(screen.getByRole("button", { name: "Minified" }));
    await user.click(screen.getByRole("button", { name: "Process SVG" }));
    expect(screen.getByLabelText("Output SVG").textContent).not.toContain(
      "\n  <defs>",
    );
    await user.click(screen.getByRole("button", { name: "Download SVG" }));
    expect(hooks.downloadText).toHaveBeenLastCalledWith(
      expect.any(String),
      "minified.svg",
      "image/svg+xml;charset=utf-8",
    );
  });

  it("removes unsafe source without displaying private values", async () => {
    const user = userEvent.setup();
    render(<SvgFormatterMinifier locale="zh" />);
    const marker = "PRIVATE_FORMAT_UI_78a1";
    await user.type(
      screen.getByLabelText("SVG 原文"),
      `<svg xmlns="http://www.w3.org/2000/svg"><script>${marker}</script><rect onclick="${marker}" width="1"/></svg>`,
    );
    await user.click(screen.getByRole("button", { name: "处理 SVG" }));
    const result = screen.getByTestId("svg-formatter-result");
    expect(result).toHaveTextContent("已移除不允许内容");
    expect(result).toHaveTextContent("ELEMENT_REMOVED");
    expect(result).not.toHaveTextContent(marker);
    await user.click(screen.getByRole("button", { name: "重置" }));
    await user.click(screen.getByRole("button", { name: "处理 SVG" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("请输入 SVG");
  });

  it("confirms strict SVG replacement and rejects binary text without persistence", async () => {
    const user = userEvent.setup();
    render(<SvgFormatterMinifier locale="en" />);
    const input = screen.getByLabelText("SVG source");
    await user.type(input, "<svg>existing</svg>");
    const source =
      '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>';
    await user.upload(
      screen.getByLabelText("Upload SVG file"),
      new File([source], "private.svg", { type: "image/svg+xml" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Replace “SVG source”?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(input).toHaveValue(source);
    await user.upload(
      screen.getByLabelText("Upload SVG file"),
      new File(["<svg>\0</svg>"], "binary.svg", {
        type: "image/svg+xml",
      }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The file appears to contain binary data.",
    );
    expect(input).toHaveValue(source);
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });
});
