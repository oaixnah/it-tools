import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { EnvInspector } from "./env-inspector";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  output: "",
  recordSuccess: vi.fn(async () => undefined),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: hooks.toastError },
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
    };
  },
);

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("EnvInspector", () => {
  it("hides every value, reveals only in the current view, and resets reveal state", async () => {
    const user = userEvent.setup();
    render(<EnvInspector locale="en" />);

    await user.type(
      screen.getByLabelText("dotenv input"),
      "PUBLIC_NAME=ordinary-value\nCLIENT_SECRET=private-value",
    );
    await user.click(screen.getByRole("button", { name: "Inspect" }));

    expect(screen.getAllByText("[hidden]")).toHaveLength(2);
    expect(screen.queryByText("ordinary-value")).not.toBeInTheDocument();
    expect(screen.queryByText("private-value")).not.toBeInTheDocument();
    expect(screen.getByText("possibly sensitive")).toBeVisible();

    await user.click(
      screen.getAllByRole("button", { name: "Reveal variable value" })[0]!,
    );
    expect(screen.getByText("ordinary-value")).toBeVisible();

    await user.type(screen.getByLabelText("dotenv input"), "\nNEXT=value");
    expect(screen.queryByText("ordinary-value")).not.toBeInTheDocument();
    expect(screen.queryByText("[hidden]")).not.toBeInTheDocument();
  });

  it("publishes and records only redacted output, then restores without values", async () => {
    const user = userEvent.setup();
    render(<EnvInspector locale="en" />);

    await user.type(
      screen.getByLabelText("dotenv input"),
      "PUBLIC_NAME=ordinary-value\nAPI_TOKEN=private-value",
    );
    await user.click(screen.getByRole("button", { name: "Inspect" }));

    expect(hooks.output).toContain("PUBLIC_NAME=[REDACTED]");
    expect(hooks.output).not.toContain("ordinary-value");
    expect(hooks.output).not.toContain("private-value");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();

    const call = hooks.recordSuccess.mock.calls[0]![0];
    const serialized = JSON.stringify(call);
    expect(serialized).not.toContain("ordinary-value");
    expect(serialized).not.toContain("private-value");
    expect(call.snapshot).toEqual(
      expect.objectContaining({ kind: "env-inspector" }),
    );

    act(() => {
      hooks.historyAdapter?.restore(call.snapshot);
    });
    expect(screen.getByLabelText("dotenv input")).toHaveValue("");
    expect(screen.getAllByText("[original value not retained]")).toHaveLength(
      2,
    );
    expect(
      screen.queryByRole("button", { name: "Reveal variable value" }),
    ).not.toBeInTheDocument();
  });

  it("copies and downloads the deterministic redacted report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:env-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<EnvInspector locale="en" />);

    await user.type(screen.getByLabelText("dotenv input"), "NAME=raw-value");
    await user.click(screen.getByRole("button", { name: "Inspect" }));
    await user.click(
      screen.getByRole("button", { name: "Copy redacted report" }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("NAME=[REDACTED]"),
    );
    expect(writeText.mock.calls[0]![0]).not.toContain("raw-value");

    await user.click(
      screen.getByRole("button", { name: "Download redacted report" }),
    );
    expect(click).toHaveBeenCalled();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });

  it("imports strict UTF-8 and localizes empty, oversized, and invalid files", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<EnvInspector locale="en" />);

    await user.click(screen.getByRole("button", { name: "Inspect" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter dotenv content.",
    );

    await user.upload(
      screen.getByLabelText("Upload .env file"),
      new File(["NAME=uploaded"], ".env", { type: "text/plain" }),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("dotenv input")).toHaveValue(
        "NAME=uploaded",
      ),
    );

    rerender(<EnvInspector locale="zh" />);
    const oversized = new File([new Uint8Array(512 * 1024 + 1)], "large.env", {
      type: "text/plain",
    });
    await user.upload(screen.getByLabelText("导入 .env 文件"), oversized);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "输入不能超过 512 KiB。",
    );

    const invalid = new File([new Uint8Array([0xff])], "invalid.env", {
      type: "text/plain",
    });
    await user.upload(screen.getByLabelText("导入 .env 文件"), invalid);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "文件必须是有效的 UTF-8 文本。",
      ),
    );
  });
});
