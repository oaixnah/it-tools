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

import { GitCommandBuilder } from "./git-command-builder";

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
});

async function selectWorkflow(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.click(screen.getByRole("combobox", { name: "Workflow" }));
  await user.click(screen.getByRole("option", { name }));
}

describe("GitCommandBuilder", () => {
  it("builds, copies, and downloads a fixed safe script", async () => {
    const user = userEvent.setup();
    render(<GitCommandBuilder locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Build Git commands" }),
    );
    expect(screen.getByTestId("git-command-result")).toHaveTextContent(
      "git switch --create 'feat/local-tools' 'main'",
    );
    expect(hooks.output).not.toMatch(/--force|git reset|git clean/u);
    await user.click(screen.getByRole("button", { name: "Copy commands" }));
    await waitFor(() => expect(hooks.copyText).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Download script" }));
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining("#!/bin/sh"),
      "git-commands.sh",
      "text/x-shellscript;charset=utf-8",
    );
  });

  it("switches workflows and localizes path errors", async () => {
    const user = userEvent.setup();
    render(<GitCommandBuilder locale="en" />);
    expect(screen.queryByRole("textbox", { name: /Pathspecs/u })).toBeNull();
    await selectWorkflow(user, "Stage and commit");
    expect(
      screen.getByLabelText("Conventional Commit message"),
    ).toHaveAttribute("data-history-controls", "Edit history");
    expect(screen.getByLabelText("Pathspecs (one per line)")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    await user.type(
      screen.getByLabelText("Conventional Commit message"),
      "feat(git): add safe staging",
    );
    await user.type(
      screen.getByLabelText("Pathspecs (one per line)"),
      "../secret",
    );
    await user.click(
      screen.getByRole("button", { name: "Build Git commands" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "repository-relative",
    );
  });

  it("keeps command fields in explicit history but out of safe presets", async () => {
    const user = userEvent.setup();
    render(<GitCommandBuilder locale="en" />);
    const branch = "feat/private-marker";
    await user.type(screen.getByLabelText("Branch name"), branch);
    await user.click(
      screen.getByRole("button", { name: "Build Git commands" }),
    );
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0] as {
      snapshot: ToolHistorySnapshot;
    };
    expect(JSON.stringify(event.snapshot)).toContain(branch);
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toContain(
      "private-marker",
    );
    await user.clear(screen.getByLabelText("Branch name"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Branch name")).toHaveValue(branch);
    expect(hooks.output).toContain(branch);
  });
});
