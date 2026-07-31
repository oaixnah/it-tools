import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { executeTabularTask } from "@/lib/tools/tabular/transform";
import type { TabularTask } from "@/lib/tools/tabular/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { DataToSql } from "./data-to-sql";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as null | {
    kind: string;
    version: number;
    capture: () => unknown;
    apply: (value: unknown) => boolean;
  },
  output: "",
  recordSuccess: vi.fn(async (_input: unknown) => undefined),
  execute: vi.fn((task: TabularTask) => executeTabularTask(task)),
  copyText: vi.fn(async () => undefined),
  downloadText: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: hooks.toastError },
}));

vi.mock("../delimited-data/advanced-worker-executor", () => ({
  advancedTableWorkerExecutor: { execute: hooks.execute },
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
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
      useToolPresetAdapter: (adapter: typeof hooks.presetAdapter) => {
        hooks.presetAdapter = adapter;
      },
    };
  },
);

vi.mock("@/features/tools/workspace-fields", () => ({
  WorkspaceCodeEditor: ({
    value,
    readOnly,
    onChange,
    ariaLabelledBy,
  }: {
    value: string;
    readOnly?: boolean;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
  }) => (
    <textarea
      value={value}
      readOnly={readOnly}
      aria-labelledby={ariaLabelledBy}
      onChange={(event) => onChange?.(event.target.value)}
    />
  ),
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.execute.mockClear();
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
});

describe("DataToSql", () => {
  it("generates a typed CSV sample and publishes SQL to the workspace", async () => {
    const user = userEvent.setup();
    render(<DataToSql locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate SQL" }));

    const output = screen.getByRole("textbox", {
      name: "Generated SQL INSERT",
    });
    await waitFor(() =>
      expect((output as HTMLTextAreaElement).value).toContain(
        'INSERT INTO "people"',
      ),
    );
    expect((output as HTMLTextAreaElement).value).toContain(
      "('Ada', TRUE, 98.5)",
    );
    expect(hooks.output).toBe((output as HTMLTextAreaElement).value);
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    expect(hooks.recordSuccess.mock.calls[0]![0]).toMatchObject({
      input: { dialect: "postgresql", inputFormat: "csv" },
      output: { rowCount: 2, columnCount: 3, statementCount: 1 },
    });
  });

  it("switches format and dialect, imports UTF-8, and localizes errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DataToSql locale="en" />);

    await user.click(screen.getByLabelText("Input format"));
    await user.click(screen.getByRole("option", { name: "JSON" }));
    await user.click(screen.getByLabelText("Database dialect"));
    await user.click(screen.getByRole("option", { name: "SQL Server" }));
    await user.upload(
      screen.getByLabelText("Upload data file"),
      new File(['[{"name":"世界","active":true}]'], "data.json", {
        type: "application/json",
      }),
    );
    await user.type(screen.getByLabelText("Table name"), "people");
    await user.click(screen.getByRole("button", { name: "Generate SQL" }));
    await waitFor(() =>
      expect(
        (
          screen.getByRole("textbox", {
            name: "Generated SQL INSERT",
          }) as HTMLTextAreaElement
        ).value,
      ).toContain("N'世界', 1"),
    );

    rerender(<DataToSql locale="zh" />);
    await user.click(screen.getByRole("button", { name: "重置" }));
    await user.click(screen.getByRole("button", { name: "生成 SQL" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "请输入至少一行结构化数据。",
      ),
    );
  });

  it("copies, downloads, captures a safe preset, and restores session history", async () => {
    const user = userEvent.setup();
    render(<DataToSql locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate SQL" }));
    await waitFor(() => expect(hooks.recordSuccess).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Copy SQL" }));
    await user.click(screen.getByRole("button", { name: "Download SQL" }));

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.any(String),
      "data-inserts.sql",
      "application/sql;charset=utf-8",
    );
    expect(hooks.presetAdapter?.capture()).toEqual({
      dialect: "postgresql",
      inputFormat: "csv",
      hasHeader: true,
      textMode: "strict",
      rowsPerStatement: 100,
    });
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toContain("Ada");
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toContain(
      "people",
    );

    const call = hooks.recordSuccess.mock.calls[0]![0] as {
      snapshot: ToolHistorySnapshot;
    };
    await user.click(screen.getByRole("button", { name: "Reset" }));
    act(() => hooks.historyAdapter?.restore(call.snapshot));
    expect(screen.getByLabelText("Table name")).toHaveValue("people");
    expect(
      (
        screen.getByRole("textbox", {
          name: "Generated SQL INSERT",
        }) as HTMLTextAreaElement
      ).value,
    ).toContain("INSERT INTO");
  });

  it("rejects invalid UTF-8 file input", async () => {
    const user = userEvent.setup();
    render(<DataToSql locale="en" />);
    await user.upload(
      screen.getByLabelText("Upload data file"),
      new File([new Uint8Array([0xff])], "bad.csv", { type: "text/csv" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "valid UTF-8 text no larger than 1 MiB",
      ),
    );
  });
});
