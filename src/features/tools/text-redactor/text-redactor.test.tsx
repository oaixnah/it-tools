import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const helpers = vi.hoisted(() => ({
  copyText: vi.fn(async (_text: string) => undefined),
  downloadText: vi.fn(),
}));
vi.mock("../text/text-tool-shared", () => helpers);

import { TextRedactor } from "./text-redactor";

beforeEach(() => {
  helpers.copyText.mockClear();
  helpers.downloadText.mockClear();
});

describe("TextRedactor", () => {
  it("replaces sample values, copies, and downloads fixed-name text", async () => {
    const user = userEvent.setup();
    render(<TextRedactor locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Redact text" }));
    const result = screen.getByTestId("text-redactor-result");
    const output = within(result).getByLabelText(
      "Redacted text",
    ) as HTMLTextAreaElement;
    expect(output.value).toContain("[REDACTED_BEARER_TOKEN]");
    expect(output.value).toContain("[REDACTED_EMAIL]");
    expect(result).not.toHaveTextContent("demo-bearer-token-123456");
    await user.click(
      screen.getByRole("button", { name: "Copy redacted text" }),
    );
    await waitFor(() => expect(helpers.copyText).toHaveBeenCalledOnce());
    expect(helpers.copyText.mock.calls[0]?.[0]).not.toContain(
      "demo.person@example.test",
    );
    await user.click(
      screen.getByRole("button", { name: "Download redacted text" }),
    );
    expect(helpers.downloadText).toHaveBeenCalledWith(
      expect.stringContaining("[REDACTED_SECRET]"),
      "redacted.txt",
      "text/plain;charset=utf-8",
    );
  });

  it("imports strict UTF-8, explains limits in Chinese, and resets", async () => {
    const user = userEvent.setup();
    render(<TextRedactor locale="zh" />);
    expect(screen.getByText(/仍可能包含未支持的敏感内容/)).toBeVisible();
    fireEvent.change(screen.getByLabelText("导入文本文件"), {
      target: {
        files: [
          new File(["person@example.com"], "private.txt", {
            type: "text/plain",
          }),
        ],
      },
    });
    expect(await screen.findByDisplayValue("person@example.com")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "脱敏文本" }));
    expect(await screen.findByDisplayValue("[REDACTED_EMAIL]")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "重置" }));
    expect(screen.getByLabelText("源文本")).toHaveValue("");
    expect(
      screen.queryByTestId("text-redactor-result"),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "脱敏文本" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入待脱敏文本。",
    );
  });

  it("confirms overwrite and rejects binary-looking text", async () => {
    const user = userEvent.setup();
    render(<TextRedactor locale="en" />);
    const source = screen.getByLabelText("Source text");
    await user.type(source, "manual@example.test");

    await user.upload(
      screen.getByLabelText("Upload text file"),
      new File(["imported@example.test"], "private.yaml", {
        type: "application/yaml",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(source).toHaveValue("imported@example.test");

    await user.upload(
      screen.getByLabelText("Upload text file"),
      new File(["before\0after"], "binary.txt", { type: "text/plain" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "valid UTF-8 text within 1 MiB",
    );
    expect(source).toHaveValue("imported@example.test");
  });
});
