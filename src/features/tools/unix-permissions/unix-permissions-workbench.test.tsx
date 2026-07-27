import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { UnixPermissionsWorkbench } from "./unix-permissions-workbench";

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
      useToolPresetAdapter: (adapter: typeof hooks.presetAdapter) => {
        hooks.presetAdapter = adapter;
      },
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
    };
  },
);

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("UnixPermissionsWorkbench", () => {
  it("converts octal input and publishes a stable report", async () => {
    const user = userEvent.setup();
    render(<UnixPermissionsWorkbench locale="en" />);

    expect(await readSelectOptions(user, "Operation mode")).toEqual([
      "Convert permission mode",
      "Apply chmod expression",
    ]);
    await user.type(screen.getByLabelText("Permission mode"), "4755");
    await user.click(screen.getByRole("button", { name: "Calculate" }));

    expect(screen.getByLabelText("Four-digit octal")).toHaveValue("4755");
    expect(screen.getByLabelText("Symbolic permissions")).toHaveValue(
      "rwsr-xr-x",
    );
    expect(screen.getByLabelText("chmod command")).toHaveValue("chmod 4755");
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "convert",
        snapshot: expect.objectContaining({ kind: "unix-permissions" }),
      }),
    );
    await waitFor(() =>
      expect(hooks.output).toBe(
        "Mode: convert\nInput: 4755\nOctal: 4755\nSymbolic: rwsr-xr-x\nCommand: chmod 4755",
      ),
    );
  });

  it("applies expressions and localizes strict errors", async () => {
    const user = userEvent.setup();
    render(<UnixPermissionsWorkbench locale="zh" />);

    await chooseSelectOption(user, "操作模式", "应用 chmod 表达式");
    await user.type(screen.getByLabelText("基础权限模式"), "0644");
    await user.type(screen.getByLabelText("chmod 表达式"), "u+x,g+w,o-r");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByLabelText("四位八进制")).toHaveValue("0760");
    expect(screen.getByLabelText("符号权限")).toHaveValue("rwxrw----");

    await user.clear(screen.getByLabelText("chmod 表达式"));
    await user.type(screen.getByLabelText("chmod 表达式"), "g=u");
    await user.click(screen.getByRole("button", { name: "计算" }));
    expect(screen.getByRole("alert")).toHaveTextContent("chmod 表达式无效");
  });

  it("captures only the safe mode setting and rejects invalid presets", () => {
    render(<UnixPermissionsWorkbench locale="en" />);

    expect(hooks.presetAdapter).toMatchObject({
      kind: "unix-permissions",
      version: 1,
    });
    expect(hooks.presetAdapter?.capture()).toEqual({ mode: "convert" });
    expect(hooks.presetAdapter?.apply({ mode: "inspect" })).toBe(false);

    act(() => {
      expect(hooks.presetAdapter?.apply({ mode: "apply" })).toBe(true);
    });
    expect(screen.getByLabelText("Operation mode")).toHaveTextContent(
      "Apply chmod expression",
    );
  });

  it("restores history, reproduces output, and clears state", async () => {
    const user = userEvent.setup();
    render(<UnixPermissionsWorkbench locale="en" />);

    expect(hooks.historyAdapter?.hasContent()).toBe(false);
    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "unix-permissions",
        state: {
          settings: { mode: "apply" },
          inputs: {
            input: "",
            base: "0755",
            expression: "u+s,g+s,o+t",
          },
        },
      });
    });
    expect(screen.getByLabelText("Base permission mode")).toHaveValue("0755");
    expect(screen.getByLabelText("Four-digit octal")).toHaveValue("7755");
    await waitFor(() => expect(hooks.output).toContain("Octal: 7755"));
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Base permission mode")).toHaveValue("");
    expect(screen.queryByLabelText("Four-digit octal")).toBeNull();
    expect(hooks.historyAdapter?.hasContent()).toBe(false);
  });

  it("copies individual values and reports, then downloads the report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    let downloadName = "";
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:unix-permissions");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<UnixPermissionsWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Permission mode"), "755");
    await user.click(screen.getByRole("button", { name: "Calculate" }));
    await user.click(
      screen.getByRole("button", { name: "Copy Four-digit octal" }),
    );
    expect(writeText).toHaveBeenCalledWith("0755");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("Mode: convert"),
    );

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("unix-permissions-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
