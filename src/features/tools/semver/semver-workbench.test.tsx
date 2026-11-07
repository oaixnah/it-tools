import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { SemVerWorkbench } from "./semver-workbench";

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

describe("SemVerWorkbench", () => {
  it("compares strict versions and publishes a stable report", async () => {
    const user = userEvent.setup();
    render(<SemVerWorkbench locale="en" />);

    expect(await readSelectOptions(user, "Operation mode")).toEqual([
      "Compare versions",
      "Test version range",
    ]);
    expect(screen.getByLabelText("Left version")).toHaveAttribute(
      "maxlength",
      "256",
    );
    await user.type(screen.getByLabelText("Left version"), "1.0.0+left");
    await user.type(screen.getByLabelText("Right version"), "1.0.0+right");
    await user.click(screen.getByRole("button", { name: "Run" }));

    expect(screen.getByLabelText("Precedence relationship")).toHaveValue(
      "1.0.0+left = 1.0.0+right",
    );
    expect(screen.getByLabelText("Comparison value")).toHaveValue("0");
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "compare",
        snapshot: expect.objectContaining({ kind: "semver" }),
      }),
    );
    await waitFor(() =>
      expect(hooks.output).toBe(
        "Mode: compare\nLeft: 1.0.0+left\nRight: 1.0.0+right\nRelationship: 1.0.0+left = 1.0.0+right\nComparison: 0",
      ),
    );
  });

  it("tests ranges, exposes one-based alternatives, and localizes errors", async () => {
    const user = userEvent.setup();
    render(<SemVerWorkbench locale="zh" />);

    await chooseSelectOption(user, "操作模式", "测试版本范围");
    await user.type(screen.getByLabelText("待测试版本"), "2.1.0");
    await user.type(screen.getByLabelText("版本范围"), "^1.0.0 || ~2.1.0");
    await user.click(screen.getByRole("button", { name: "运行" }));
    expect(screen.getByLabelText("是否满足范围")).toHaveValue("是");
    expect(screen.getByLabelText("匹配分支")).toHaveValue("2");

    await user.clear(screen.getByLabelText("待测试版本"));
    await user.type(screen.getByLabelText("待测试版本"), "v2.1.0");
    await user.click(screen.getByRole("button", { name: "运行" }));
    expect(screen.getByRole("alert")).toHaveTextContent("待测试版本无效");
  });

  it("shows prerelease range restrictions and unsupported range errors", async () => {
    const user = userEvent.setup();
    render(<SemVerWorkbench locale="en" />);

    await chooseSelectOption(user, "Operation mode", "Test version range");
    expect(screen.getByLabelText("Version range")).toHaveAttribute(
      "maxlength",
      "512",
    );
    await user.type(screen.getByLabelText("Version to test"), "1.2.3-beta.1");
    await user.type(screen.getByLabelText("Version range"), ">=1.2.3 <2.0.0");
    await user.click(screen.getByRole("button", { name: "Run" }));
    expect(screen.getByLabelText("Satisfies range")).toHaveValue("No");
    expect(screen.getByLabelText("Matched alternative")).toHaveValue("None");

    await user.clear(screen.getByLabelText("Version range"));
    await user.type(screen.getByLabelText("Version range"), "latest");
    await user.click(screen.getByRole("button", { name: "Run" }));
    expect(screen.getByRole("alert")).toHaveTextContent("strict comparators");
  });

  it("captures only the safe mode setting and rejects invalid presets", () => {
    render(<SemVerWorkbench locale="en" />);

    expect(hooks.presetAdapter).toMatchObject({
      kind: "semver",
      version: 1,
    });
    expect(hooks.presetAdapter?.capture()).toEqual({ mode: "compare" });
    expect(hooks.presetAdapter?.apply({ mode: "coerce" })).toBe(false);

    act(() => {
      expect(hooks.presetAdapter?.apply({ mode: "range" })).toBe(true);
    });
    expect(screen.getByLabelText("Operation mode")).toHaveTextContent(
      "Test version range",
    );
  });

  it("restores history, reproduces output, and clears state", async () => {
    const user = userEvent.setup();
    render(<SemVerWorkbench locale="en" />);

    expect(hooks.historyAdapter?.hasContent()).toBe(false);
    act(() => {
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "semver",
        state: {
          settings: { mode: "range" },
          inputs: {
            left: "",
            right: "",
            version: "3.2.1",
            range: "^3.0.0",
          },
        },
      });
    });
    expect(screen.getByLabelText("Version to test")).toHaveValue("3.2.1");
    expect(screen.getByLabelText("Satisfies range")).toHaveValue("Yes");
    await waitFor(() => expect(hooks.output).toContain("Satisfies: yes"));
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Version to test")).toHaveValue("");
    expect(screen.queryByLabelText("Satisfies range")).toBeNull();
    expect(hooks.historyAdapter?.hasContent()).toBe(false);
  });

  it("copies individual results and reports, then downloads the report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    let downloadName = "";
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:semver");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<SemVerWorkbench locale="en" />);

    await user.type(screen.getByLabelText("Left version"), "1.0.0");
    await user.type(screen.getByLabelText("Right version"), "2.0.0");
    await user.click(screen.getByRole("button", { name: "Run" }));
    await user.click(
      screen.getByRole("button", { name: "Copy Comparison value" }),
    );
    expect(writeText).toHaveBeenCalledWith("-1");

    await user.click(screen.getByRole("button", { name: "Copy full report" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("Mode: compare"),
    );

    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(downloadName).toBe("semver-report.txt");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
