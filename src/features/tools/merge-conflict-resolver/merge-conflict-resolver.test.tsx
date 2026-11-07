import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { executeMergeConflict } from "@/lib/tools/merge-conflict/transform";
import type {
  MergeConflictRequest,
  MergeConflictResponse,
} from "@/lib/tools/merge-conflict/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { MergeConflictResolver } from "./merge-conflict-resolver";

const history = vi.hoisted(() => ({
  adapter: null as null | { restore: (snapshot: unknown) => void },
  recordSuccess: vi.fn(async () => undefined),
}));

vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: history.recordSuccess,
    registerRestore: (adapter: { restore: (snapshot: unknown) => void }) => {
      history.adapter = adapter;
      return () => undefined;
    },
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    readOnly,
    ariaLabelledBy,
    historyControls,
  }: {
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    ariaLabelledBy: string;
    historyControls?: { label: string };
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      readOnly={readOnly}
      aria-labelledby={ariaLabelledBy}
      data-history-controls={historyControls?.label}
    />
  ),
}));

const executor: ToolExecutor<MergeConflictRequest, MergeConflictResponse> = {
  execute: async (input) => executeMergeConflict(input),
};

afterEach(() => {
  vi.restoreAllMocks();
  history.recordSuccess.mockClear();
  history.adapter = null;
});

describe("MergeConflictResolver", () => {
  it("parses diff3, resolves a block, and records a restorable snapshot", async () => {
    const user = userEvent.setup();
    render(<MergeConflictResolver locale="en" executor={executor} />);

    expect(screen.getByLabelText("Conflicted text")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );

    await user.click(screen.getByRole("button", { name: "Parse conflicts" }));
    expect(await screen.findByText("1 conflict blocks")).toBeVisible();
    expect(screen.getByText("base", { exact: true })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Incoming" }));
    const generate = screen.getByRole("button", {
      name: "Generate & validate",
    });
    expect(generate).toBeEnabled();
    await user.click(generate);
    await waitFor(() =>
      expect(
        screen.getByLabelText<HTMLTextAreaElement>("Resolved result").value,
      ).toContain("Hello, ${name}!"),
    );
    expect(screen.getByText("Conflict-free")).toBeVisible();
    expect(history.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "resolve",
        snapshot: expect.objectContaining({
          kind: "merge-conflict-resolver",
        }),
      }),
    );

    const snapshot = history.recordSuccess.mock.calls.at(-1)?.[0].snapshot;
    await user.clear(screen.getByLabelText("Conflicted text"));
    act(() => history.adapter?.restore(snapshot));
    expect(
      screen.getByLabelText<HTMLTextAreaElement>("Resolved result").value,
    ).toContain("Hello, ${name}!");
  });

  it("supports bulk choices, clearing, and custom block content", async () => {
    const user = userEvent.setup();
    render(<MergeConflictResolver locale="en" executor={executor} />);
    await user.click(screen.getByRole("button", { name: "Parse conflicts" }));

    await user.click(screen.getByRole("button", { name: "All current" }));
    expect(
      screen.getByRole("button", { name: "Generate & validate" }),
    ).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Clear choices" }));
    expect(
      screen.getByRole("button", { name: "Generate & validate" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Custom" }));
    await user.type(
      screen.getByLabelText("Custom content for conflict 1"),
      "  return custom(name);\n",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate & validate" }),
    );
    await waitFor(() =>
      expect(
        screen.getByLabelText<HTMLTextAreaElement>("Resolved result").value,
      ).toContain("return custom(name)"),
    );
  });

  it("accepts a clean upload and downloads with a resolved file name", async () => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:resolved");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<MergeConflictResolver locale="en" executor={executor} />);

    const file = new File(["const clean = true;\n"], "app.ts", {
      type: "text/typescript",
    });
    await user.upload(screen.getByLabelText("Upload conflicted file"), file);
    expect(
      screen.getByRole("dialog", { name: "Replace “Conflicted text”?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await user.click(screen.getByRole("button", { name: "Parse conflicts" }));
    expect(await screen.findByText("No conflicts found")).toBeVisible();
    expect(history.recordSuccess).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(click).toHaveBeenCalledOnce();
    expect(click.mock.instances[0]?.getAttribute("download")).toBe(
      "app.resolved.ts",
    );
  });

  it("cancels an in-flight parse", async () => {
    const user = userEvent.setup();
    const pending: ToolExecutor<MergeConflictRequest, MergeConflictResponse> = {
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
    render(<MergeConflictResolver locale="en" executor={pending} />);
    await user.click(screen.getByRole("button", { name: "Parse conflicts" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.queryByRole("button", { name: "Cancel" }),
    ).not.toBeInTheDocument();
  });
});
