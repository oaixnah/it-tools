import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as ToolPresetAdapter | null,
  output: "",
  recordSuccess: vi.fn(async () => undefined),
  copyText: vi.fn(async (_text: string) => undefined),
  downloadText: vi.fn(),
}));

vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: hooks.recordSuccess,
    registerRestore: (adapter: typeof hooks.historyAdapter) => {
      hooks.historyAdapter = adapter;
      return () => {
        hooks.historyAdapter = null;
      };
    },
  }),
}));
vi.mock(
  "@/components/layout/tool-workspace-provider",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/components/layout/tool-workspace-provider")
      >();
    return {
      ...actual,
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
      useToolPresetAdapter: (adapter: ToolPresetAdapter) => {
        hooks.presetAdapter = adapter;
      },
    };
  },
);
vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));
vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
    historyControls,
    ariaInvalid,
    placeholder,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    historyControls?: { label: string };
    ariaInvalid?: boolean;
    placeholder?: string;
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-labelledby={ariaLabelledBy}
      aria-invalid={ariaInvalid}
      data-history-controls={historyControls?.label}
      placeholder={placeholder}
    />
  ),
}));

import { ConventionalCommitValidator } from "./conventional-commit-validator";

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
});

describe("ConventionalCommitValidator", () => {
  it("loads a valid sample, copies, and downloads its fixed JSON report", async () => {
    const user = userEvent.setup();
    render(<ConventionalCommitValidator locale="en" />);
    expect(
      screen.getByLabelText("Conventional Commit message"),
    ).toHaveAttribute("data-history-controls", "Edit history");
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Validate commit message" }),
    );
    const result = screen.getByTestId("conventional-commit-result");
    expect(result).toHaveTextContent("Valid");
    expect(result).toHaveTextContent("feat");
    expect(result).toHaveTextContent("parser");
    expect(hooks.output).toContain('"valid": true');
    await user.click(screen.getByRole("button", { name: "Copy JSON" }));
    await waitFor(() => expect(hooks.copyText).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Download JSON" }));
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"schemaVersion": 1'),
      "conventional-commit-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("localizes malformed messages and resource errors", async () => {
    const user = userEvent.setup();
    render(<ConventionalCommitValidator locale="zh" />);
    await user.type(
      screen.getByLabelText("Conventional Commit 消息"),
      "Feat no colon",
    );
    await user.click(screen.getByRole("button", { name: "校验提交消息" }));
    expect(screen.getByTestId("conventional-commit-result")).toHaveTextContent(
      "首行必须使用",
    );
    await user.click(screen.getByRole("button", { name: "重置" }));
    await user.click(screen.getByRole("button", { name: "校验提交消息" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "请输入提交消息",
    );
  });

  it("keeps message text in explicit history but out of safe presets", async () => {
    const user = userEvent.setup();
    render(<ConventionalCommitValidator locale="en" />);
    const message = "fix(private-scope): preserve local behavior";
    await user.type(
      screen.getByLabelText("Conventional Commit message"),
      message,
    );
    await user.click(
      screen.getByRole("button", { name: "Validate commit message" }),
    );
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0] as {
      snapshot: ToolHistorySnapshot;
    };
    expect(JSON.stringify(event.snapshot)).toContain(message);
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toContain(
      "private-scope",
    );
    await user.clear(screen.getByLabelText("Conventional Commit message"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Conventional Commit message")).toHaveValue(
      message,
    );
    expect(hooks.output).toContain('"type": "fix"');
  });
});
