import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { DockerfileAnalyzer } from "./dockerfile-analyzer";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  output: "",
  recordSuccess: vi.fn(
    async (_event: { snapshot: ToolHistorySnapshot }) => undefined,
  ),
  workspacePersistable: true,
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
      useToolWorkspaceTextField: (field: { persistable: boolean }) => {
        hooks.workspacePersistable = field.persistable;
      },
    };
  },
);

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

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.workspacePersistable = true;
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("DockerfileAnalyzer", () => {
  it("hides every argument, reveals only in the current view, and resets reveal state", async () => {
    const user = userEvent.setup();
    render(<DockerfileAnalyzer locale="en" />);
    expect(screen.getByLabelText("Dockerfile input")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );

    await user.type(
      screen.getByLabelText("Dockerfile input"),
      "FROM alpine:3.21\nENV API_TOKEN=private-value\nUSER 1000",
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(screen.getAllByText("[hidden]")).toHaveLength(3);
    expect(screen.queryByText("private-value")).not.toBeInTheDocument();
    expect(screen.getByText("possibly sensitive")).toBeVisible();

    await user.click(
      screen.getAllByRole("button", {
        name: "Reveal instruction argument",
      })[1]!,
    );
    expect(screen.getByText("API_TOKEN=private-value")).toBeVisible();

    await user.type(screen.getByLabelText("Dockerfile input"), "\nRUN true");
    expect(
      screen.queryByText("API_TOKEN=private-value"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("[hidden]")).not.toBeInTheDocument();
  });

  it("publishes and records only redacted output, then restores without arguments", async () => {
    const user = userEvent.setup();
    render(<DockerfileAnalyzer locale="en" />);

    await user.type(
      screen.getByLabelText("Dockerfile input"),
      "FROM alpine:3.21\nENV API_TOKEN=private-value\nUSER 1000",
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(hooks.output).toContain("ENV=[REDACTED]");
    expect(hooks.output).not.toContain("private-value");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();

    const call = hooks.recordSuccess.mock.calls[0]![0];
    expect(JSON.stringify(call)).not.toContain("private-value");
    expect(call.snapshot).toEqual(
      expect.objectContaining({ kind: "dockerfile-analyzer" }),
    );

    act(() => {
      hooks.historyAdapter?.restore(call.snapshot);
    });
    expect(screen.getByLabelText("Dockerfile input")).toHaveValue("");
    expect(
      screen.getAllByText("[original argument not retained]"),
    ).toHaveLength(3);
    expect(
      screen.queryByRole("button", {
        name: "Reveal instruction argument",
      }),
    ).not.toBeInTheDocument();
  });

  it("copies and downloads the deterministic redacted report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:dockerfile-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<DockerfileAnalyzer locale="en" />);

    await user.type(
      screen.getByLabelText("Dockerfile input"),
      "FROM alpine:3.21\nUSER 1000",
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    await user.click(
      screen.getByRole("button", { name: "Copy redacted report" }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("FROM=[REDACTED]"),
    );
    expect(writeText.mock.calls[0]![0]).not.toContain("alpine:3.21");

    await user.click(
      screen.getByRole("button", { name: "Download redacted report" }),
    );
    expect(click).toHaveBeenCalled();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });

  it("imports strict UTF-8 and localizes empty, oversized, and invalid files", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DockerfileAnalyzer locale="en" />);

    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter Dockerfile content.",
    );

    await user.upload(
      screen.getByLabelText("Upload Dockerfile"),
      new File(["FROM scratch\nUSER 1000"], "Dockerfile", {
        type: "text/plain",
      }),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Dockerfile input")).toHaveValue(
        "FROM scratch\nUSER 1000",
      ),
    );

    rerender(<DockerfileAnalyzer locale="zh" />);
    const oversized = new File([new Uint8Array(512 * 1024 + 1)], "Dockerfile", {
      type: "text/plain",
    });
    await user.upload(screen.getByLabelText("导入 Dockerfile"), oversized);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "输入不能超过 512 KiB。",
    );

    const invalid = new File([new Uint8Array([0xff])], "Dockerfile", {
      type: "text/plain",
    });
    await user.upload(screen.getByLabelText("导入 Dockerfile"), invalid);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "文件必须是有效的 UTF-8 文本。",
      ),
    );
  });

  it("confirms exact-name Dockerfile overwrite and skips unedited import history", async () => {
    const user = userEvent.setup();
    render(<DockerfileAnalyzer locale="en" />);
    const source = screen.getByLabelText("Dockerfile input");
    await user.type(source, "FROM scratch");
    const file = new File(
      [
        [
          "FROM alpine:3.21",
          "ENV API_TOKEN=IMPORTED_DOCKERFILE_PRIVATE_42",
          "USER 1000",
        ].join("\n"),
      ],
      "Dockerfile",
      { type: "text/plain" },
    );

    await user.upload(screen.getByLabelText("Upload Dockerfile"), file);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(source).toHaveValue("FROM scratch");
    await user.upload(screen.getByLabelText("Upload Dockerfile"), file);
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(hooks.workspacePersistable).toBe(false);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(hooks.recordSuccess).not.toHaveBeenCalled();

    await user.type(source, "\nRUN true");
    expect(hooks.workspacePersistable).toBe(true);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    expect(JSON.stringify(hooks.recordSuccess.mock.calls[0])).not.toContain(
      "IMPORTED_DOCKERFILE_PRIVATE_42",
    );
  });
});
