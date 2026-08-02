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

import { SecretScanner } from "./secret-scanner";

beforeEach(() => {
  helpers.copyText.mockClear();
  helpers.downloadText.mockClear();
});

describe("SecretScanner", () => {
  it("loads a sample, shows only type and location, copies, and downloads", async () => {
    const user = userEvent.setup();
    render(<SecretScanner locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Scan for secrets" }));
    const result = screen.getByTestId("secret-scan-result");
    expect(within(result).getByText("Bearer token")).toBeVisible();
    expect(within(result).getByText("Sensitive assignment")).toBeVisible();
    expect(within(result).getByText("URI password")).toBeVisible();
    expect(within(result).getByText("Compact JWT candidate")).toBeVisible();
    expect(result).not.toHaveTextContent("demo-bearer-token-123456");
    await user.click(screen.getByRole("button", { name: "Copy JSON report" }));
    await waitFor(() => expect(helpers.copyText).toHaveBeenCalledOnce());
    const copied = helpers.copyText.mock.calls[0]?.[0];
    expect(copied).not.toContain("demo-assigned-secret-456");
    await user.click(
      screen.getByRole("button", { name: "Download JSON report" }),
    );
    expect(helpers.downloadText).toHaveBeenCalledWith(
      expect.any(String),
      "secret-scan-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("imports strict UTF-8, localizes errors, and resets source and result", async () => {
    const user = userEvent.setup();
    render(<SecretScanner locale="zh" />);
    fireEvent.change(screen.getByLabelText("导入文本文件"), {
      target: {
        files: [
          new File(["API_TOKEN=uploaded-secret"], "input.env", {
            type: "text/plain",
          }),
        ],
      },
    });
    expect(
      await screen.findByDisplayValue("API_TOKEN=uploaded-secret"),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "扫描 Secret" }));
    expect(await screen.findByText("敏感名称赋值")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "重置" }));
    expect(screen.getByLabelText("待扫描文本")).toHaveValue("");
    expect(screen.queryByTestId("secret-scan-result")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "扫描 Secret" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入待扫描文本。",
    );
  });

  it("confirms before replacing non-empty text and rejects mismatched files", async () => {
    const user = userEvent.setup();
    render(<SecretScanner locale="en" />);
    const source = screen.getByLabelText("Text to scan");
    await user.type(source, "API_TOKEN=manual-secret");
    const file = new File(["API_TOKEN=imported-secret"], "input.yaml", {
      type: "application/yaml",
    });

    await user.upload(screen.getByLabelText("Upload text file"), file);
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Replace “Text to scan”?",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(source).toHaveValue("API_TOKEN=manual-secret");

    await user.upload(screen.getByLabelText("Upload text file"), file);
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(source).toHaveValue("API_TOKEN=imported-secret");

    await user.upload(
      screen.getByLabelText("Upload text file"),
      new File(["ignored"], "input.exe", { type: "text/plain" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "valid UTF-8 text within 1 MiB",
    );
    expect(source).toHaveValue("API_TOKEN=imported-secret");
  });
});
