import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import type { RedactedConnectionStringInspection } from "@/lib/tools/database-connection/types";
import { DatabaseConnectionInspector } from "./database-connection-inspector";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  output: "",
  recordSuccess: vi.fn(async (_input: unknown) => undefined),
  workspacePersistable: true,
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: hooks.toastError },
}));
vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
    historyControls,
    placeholder,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    historyControls?: { label: string };
    placeholder?: string;
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-labelledby={ariaLabelledBy}
      data-history-controls={historyControls?.label}
      placeholder={placeholder}
    />
  ),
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
      useToolWorkspaceTextField: (field: { persistable: boolean }) => {
        hooks.workspacePersistable = field.persistable;
      },
    };
  },
);

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.workspacePersistable = true;
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("DatabaseConnectionInspector", () => {
  it("hides every component and reveals values only in the current view", async () => {
    const user = userEvent.setup();
    render(<DatabaseConnectionInspector locale="en" />);
    expect(screen.getByLabelText("Database connection string")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );

    await user.type(
      screen.getByLabelText("Database connection string"),
      "postgresql://private-user:private-password@private-host.example/private-db?sslmode=require",
    );
    await user.click(screen.getByRole("button", { name: "Inspect" }));

    expect(screen.getAllByText("[hidden]").length).toBeGreaterThan(4);
    expect(screen.queryByText("private-host.example")).not.toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: "Reveal component value" })[3]!,
    );
    expect(screen.getByText("private-host.example")).toBeVisible();

    await user.type(
      screen.getByLabelText("Database connection string"),
      "?changed=true",
    );
    expect(screen.queryByText("private-host.example")).not.toBeInTheDocument();
    expect(screen.queryByText("[hidden]")).not.toBeInTheDocument();
  });

  it("records, publishes, and restores only redacted data", async () => {
    const user = userEvent.setup();
    render(<DatabaseConnectionInspector locale="en" />);
    const sentinels = [
      "PRIVATE_USER_7e91",
      "PRIVATE_PASSWORD_7e91",
      "private-host-7e91.example",
      "PRIVATE_DATABASE_7e91",
    ];

    await user.type(
      screen.getByLabelText("Database connection string"),
      `postgresql://${sentinels[0]}:${sentinels[1]}@${sentinels[2]}/${sentinels[3]}`,
    );
    await user.click(screen.getByRole("button", { name: "Inspect" }));

    expect(hooks.output).toContain("password=[REDACTED]");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const call = hooks.recordSuccess.mock.calls[0]![0] as {
      snapshot: ToolHistorySnapshot;
    };
    const externalized = `${hooks.output}\n${JSON.stringify(call)}`;
    for (const sentinel of sentinels) {
      expect(externalized).not.toContain(sentinel);
    }

    act(() => {
      hooks.historyAdapter?.restore(call.snapshot);
    });
    expect(screen.getByLabelText("Database connection string")).toHaveValue("");
    const state = call.snapshot.state as RedactedConnectionStringInspection;
    expect(screen.getAllByText("[original value not retained]").length).toBe(
      state.components.length,
    );
    expect(
      screen.queryByRole("button", { name: "Reveal component value" }),
    ).not.toBeInTheDocument();
  });

  it("copies and downloads the fixed-name redacted report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_value: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:connection-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<DatabaseConnectionInspector locale="en" />);

    await user.type(
      screen.getByLabelText("Database connection string"),
      "host=private-host user=private-user",
    );
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    await user.click(
      screen.getByRole("button", { name: "Copy redacted report" }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("host=[REDACTED]"),
    );
    expect(writeText.mock.calls[0]![0]).not.toContain("private-host");

    await user.click(
      screen.getByRole("button", { name: "Download redacted report" }),
    );
    expect(click).toHaveBeenCalled();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });

  it("switches dialects, imports strict UTF-8, and localizes errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DatabaseConnectionInspector locale="en" />);

    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a database connection string.",
    );

    await user.click(screen.getByLabelText("Database dialect"));
    await user.click(screen.getByRole("option", { name: "SQLite" }));
    await user.upload(
      screen.getByLabelText("Upload connection string file"),
      new File(["file:/var/data/app.db?mode=ro"], "database.txt", {
        type: "text/plain",
      }),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Database connection string")).toHaveValue(
        "file:/var/data/app.db?mode=ro",
      ),
    );
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(screen.getByText("No diagnostics found.")).toBeVisible();

    rerender(<DatabaseConnectionInspector locale="zh" />);
    const invalid = new File([new Uint8Array([0xff])], "invalid.txt", {
      type: "text/plain",
    });
    await user.upload(screen.getByLabelText("导入连接串文件"), invalid);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "文件必须是有效的 UTF-8 文本。",
      ),
    );
  });

  it("confirms overwrite and keeps unedited imports out of drafts and history", async () => {
    const user = userEvent.setup();
    render(<DatabaseConnectionInspector locale="en" />);
    const source = screen.getByLabelText("Database connection string");
    await user.type(source, "host=manual.example user=manual");

    await user.upload(
      screen.getByLabelText("Upload connection string file"),
      new File(["host=imported.example user=imported"], "database.conf", {
        type: "text/plain",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(source).toHaveValue("host=manual.example user=manual");

    await user.upload(
      screen.getByLabelText("Upload connection string file"),
      new File(["host=imported.example user=imported"], "database.conf", {
        type: "text/plain",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(source).toHaveValue("host=imported.example user=imported");
    expect(hooks.workspacePersistable).toBe(false);

    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(hooks.recordSuccess).not.toHaveBeenCalled();
    await user.type(source, " sslmode=require");
    expect(hooks.workspacePersistable).toBe(true);
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    expect(JSON.stringify(hooks.recordSuccess.mock.calls[0])).not.toContain(
      "imported.example",
    );
  });
});
