import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PromptVariableTemplate } from "./prompt-variable-template";

const hooks = vi.hoisted(() => ({
  copyText: vi.fn(async () => undefined),
  downloadText: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess },
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
});

describe("PromptVariableTemplate", () => {
  it("renders the sample and exposes a focusable local result", async () => {
    const user = userEvent.setup();
    render(<PromptVariableTemplate locale="en" />);

    await user.click(screen.getByRole("button", { name: "Render prompt" }));

    const region = screen.getByRole("region", { name: "Rendered prompt" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveTextContent(
      "You are a concise coding assistant. Complete this task in TypeScript:",
    );
    expect(screen.getByText("4 Variables used")).toBeVisible();
    expect(screen.getByText("4 References")).toBeVisible();
  });

  it("renders empty values and reports unused definitions without persisting them", async () => {
    const user = userEvent.setup();
    render(<PromptVariableTemplate locale="en" />);

    await user.click(screen.getByRole("button", { name: "Add variable" }));
    await user.type(
      screen.getByRole("textbox", { name: "Variable name 5" }),
      "unused_secret",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Variable value 5" }),
      "PRIVATE_VALUE",
    );
    await user.clear(screen.getByRole("textbox", { name: "Variable value 4" }));
    await user.click(screen.getByRole("button", { name: "Render prompt" }));

    expect(screen.getByText(/Unused variables: unused_secret/u)).toBeVisible();
    expect(screen.getByText("1 Empty values")).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Rendered prompt" }),
    ).not.toHaveTextContent("PRIVATE_VALUE");
  });

  it("copies and downloads a content-free report", async () => {
    const user = userEvent.setup();
    render(<PromptVariableTemplate locale="en" />);

    await user.click(screen.getByRole("button", { name: "Render prompt" }));
    await user.click(
      screen.getByRole("button", { name: "Copy redacted report" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Download redacted report" }),
    );

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.not.stringContaining("TypeScript"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"contentIncluded": false'),
      "prompt-variable-template-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("localizes missing values and clears all secret inputs", async () => {
    const user = userEvent.setup();
    render(<PromptVariableTemplate locale="zh" />);

    await user.click(screen.getByRole("button", { name: "删除变量 1" }));
    await user.click(screen.getByRole("button", { name: "渲染 Prompt" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "模板中有变量缺少对应值",
    );

    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(screen.getByRole("textbox", { name: "Prompt 模板" })).toHaveValue(
      "",
    );
    expect(
      screen.queryByRole("textbox", { name: /变量值 \d+/u }),
    ).not.toBeInTheDocument();
  });
});
