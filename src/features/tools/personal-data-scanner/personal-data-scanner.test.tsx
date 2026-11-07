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

import { PersonalDataScanner } from "./personal-data-scanner";

beforeEach(() => {
  helpers.copyText.mockClear();
  helpers.downloadText.mockClear();
});

describe("PersonalDataScanner", () => {
  it("loads a sample, exposes only candidate metadata, copies, and downloads", async () => {
    const user = userEvent.setup();
    render(<PersonalDataScanner locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Scan personal data candidates" }),
    );
    const result = screen.getByTestId("personal-data-scan-result");
    expect(within(result).getByText("Email candidate")).toBeVisible();
    expect(within(result).getByText("Payment card candidate")).toBeVisible();
    expect(
      within(result).getByText("International phone candidate"),
    ).toBeVisible();
    expect(within(result).getByText("IPv4 candidate")).toBeVisible();
    expect(result).not.toHaveTextContent("demo.person@example.test");
    await user.click(screen.getByRole("button", { name: "Copy JSON report" }));
    await waitFor(() => expect(helpers.copyText).toHaveBeenCalledOnce());
    expect(helpers.copyText.mock.calls[0]?.[0]).not.toContain(
      "4111 1111 1111 1111",
    );
    await user.click(
      screen.getByRole("button", { name: "Download JSON report" }),
    );
    expect(helpers.downloadText).toHaveBeenCalledWith(
      expect.any(String),
      "personal-data-scan-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("imports strict UTF-8, localizes candidate boundaries, and resets", async () => {
    const user = userEvent.setup();
    render(<PersonalDataScanner locale="zh" />);
    expect(screen.getByText(/不推断身份、所有权、合规状态/)).toBeVisible();
    fireEvent.change(screen.getByLabelText("导入文本文件"), {
      target: {
        files: [
          new File(["person@example.com"], "contacts.txt", {
            type: "text/plain",
          }),
        ],
      },
    });
    expect(await screen.findByDisplayValue("person@example.com")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "扫描个人数据候选" }));
    expect(await screen.findByText("电子邮箱候选")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "重置" }));
    expect(screen.getByLabelText("待扫描文本")).toHaveValue("");
    expect(
      screen.queryByTestId("personal-data-scan-result"),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "扫描个人数据候选" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入待扫描文本。",
    );
  });

  it("enforces the personal-data file policy", async () => {
    const user = userEvent.setup();
    render(<PersonalDataScanner locale="en" />);
    await user.upload(
      screen.getByLabelText("Upload text file"),
      new File(["person@example.test"], "contacts.env", {
        type: "text/plain",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "valid UTF-8 text within 1 MiB",
    );
    expect(screen.getByLabelText("Text to scan")).toHaveValue("");
  });
});
