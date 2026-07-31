import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { SqlDdlGenerator } from "./sql-ddl-generator";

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
    apply: (state: unknown) => boolean;
  },
  output: "",
  recordSuccess: vi.fn(async (_input: unknown) => undefined),
  copyText: vi.fn(async () => undefined),
  downloadText: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: hooks.toastError },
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
    ariaLabelledBy,
  }: {
    value: string;
    ariaLabelledBy: string;
  }) => <textarea readOnly value={value} aria-labelledby={ariaLabelledBy} />,
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
});

describe("SqlDdlGenerator", () => {
  it("generates a composite-key sample and publishes it to the workspace", async () => {
    const user = userEvent.setup();
    render(<SqlDdlGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate DDL" }));

    const output = screen.getByRole("textbox", {
      name: "Generated SQL DDL",
    });
    const ddl = (output as HTMLTextAreaElement).value;
    expect(ddl).toContain('PRIMARY KEY ("tenant_id", "order_id")');
    expect(ddl).toContain('"total" DECIMAL(18, 2) NOT NULL');
    expect(hooks.output).toBe(ddl);
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    expect(hooks.recordSuccess.mock.calls[0]![0]).toMatchObject({
      input: { dialect: "postgresql", columnCount: 4 },
      output: { columnCount: 4, primaryKeyColumnCount: 2 },
    });
  });

  it("supports dialect changes, decimal parameters, ordering, and removal", async () => {
    const user = userEvent.setup();
    render(<SqlDdlGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByLabelText("Database dialect"));
    await user.click(screen.getByRole("option", { name: "SQL Server" }));
    await user.click(screen.getByRole("button", { name: "Move column up 2" }));
    await user.click(screen.getByRole("button", { name: "Remove column 4" }));
    await user.clear(screen.getByLabelText("Precision 3"));
    await user.type(screen.getByLabelText("Precision 3"), "20");
    await user.clear(screen.getByLabelText("Scale 3"));
    await user.type(screen.getByLabelText("Scale 3"), "4");
    await user.click(screen.getByRole("button", { name: "Generate DDL" }));

    const output = screen.getByRole("textbox", {
      name: "Generated SQL DDL",
    });
    const ddl = (output as HTMLTextAreaElement).value;
    expect(ddl).toContain("[total] DECIMAL(20, 4) NOT NULL");
    expect(ddl.indexOf("[order_id]")).toBeLessThan(ddl.indexOf("[tenant_id]"));
    expect(ddl).not.toContain("created_at");
  });

  it("forces primary keys non-null and localizes field errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SqlDdlGenerator locale="en" />);

    await user.click(screen.getByLabelText("Primary key 1"));
    expect(screen.getByLabelText("Nullable 1")).not.toBeChecked();
    expect(screen.getByLabelText("Nullable 1")).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Generate DDL" }));
    expect(screen.getByText("An identifier is required.")).toBeVisible();

    rerender(<SqlDdlGenerator locale="zh" />);
    expect(screen.getByText("请输入表名。")).toBeVisible();
  });

  it("copies, downloads, captures a safe preset, and restores session history", async () => {
    const user = userEvent.setup();
    render(<SqlDdlGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate DDL" }));
    await user.click(screen.getByRole("button", { name: "Copy SQL" }));
    await user.click(screen.getByRole("button", { name: "Download SQL" }));

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.stringContaining('CREATE TABLE "orders"'),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.any(String),
      "database-table-ddl.sql",
      "application/sql;charset=utf-8",
    );
    expect(hooks.presetAdapter?.capture()).toEqual({
      dialect: "postgresql",
    });

    const call = hooks.recordSuccess.mock.calls[0]![0] as {
      snapshot: ToolHistorySnapshot;
    };
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByLabelText("Table name")).toHaveValue("");
    act(() => hooks.historyAdapter?.restore(call.snapshot));
    expect(screen.getByLabelText("Table name")).toHaveValue("orders");
    expect(
      (
        screen.getByRole("textbox", {
          name: "Generated SQL DDL",
        }) as HTMLTextAreaElement
      ).value,
    ).toContain('CREATE TABLE "orders"');
  });
});
