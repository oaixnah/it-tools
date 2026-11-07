import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { DockerComposeAnalyzer } from "./docker-compose-analyzer";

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

describe("DockerComposeAnalyzer", () => {
  it("hides every scalar, reveals only in the current view, and resets reveal state", async () => {
    const user = userEvent.setup();
    render(<DockerComposeAnalyzer locale="en" />);
    expect(screen.getByLabelText("Docker Compose YAML input")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    const source = [
      "services:",
      "  web:",
      "    image: nginx:latest",
      "    environment:",
      "      API_TOKEN: private-value",
    ].join("\n");

    await user.type(screen.getByLabelText("Docker Compose YAML input"), source);
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(screen.getAllByText("[hidden]").length).toBeGreaterThan(1);
    expect(screen.queryByText("private-value")).not.toBeInTheDocument();
    expect(screen.getByText("possibly sensitive")).toBeVisible();

    await user.click(
      screen.getAllByRole("button", { name: "Reveal field value" }).at(-1)!,
    );
    expect(screen.getByText("private-value")).toBeVisible();

    await user.type(
      screen.getByLabelText("Docker Compose YAML input"),
      "\n    init: true",
    );
    expect(screen.queryByText("private-value")).not.toBeInTheDocument();
    expect(screen.queryByText("[hidden]")).not.toBeInTheDocument();
  });

  it("publishes and records only redacted output, then restores without values", async () => {
    const user = userEvent.setup();
    render(<DockerComposeAnalyzer locale="en" />);
    await user.type(
      screen.getByLabelText("Docker Compose YAML input"),
      "services:\n  web:\n    image: private.registry/app:secret-tag\n    environment:\n      API_TOKEN: private-value",
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(hooks.output).toContain("$.services.web.image=[REDACTED]");
    expect(hooks.output).not.toContain("private.registry/app:secret-tag");
    expect(hooks.output).not.toContain("private-value");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();

    const call = hooks.recordSuccess.mock.calls[0]![0];
    expect(JSON.stringify(call)).not.toContain("secret-tag");
    expect(JSON.stringify(call)).not.toContain("private-value");
    expect(call.snapshot).toEqual(
      expect.objectContaining({ kind: "docker-compose-analyzer" }),
    );

    act(() => {
      hooks.historyAdapter?.restore(call.snapshot);
    });
    expect(screen.getByLabelText("Docker Compose YAML input")).toHaveValue("");
    expect(
      screen.getAllByText("[original value not retained]").length,
    ).toBeGreaterThan(1);
    expect(
      screen.queryByRole("button", { name: "Reveal field value" }),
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
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:compose-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<DockerComposeAnalyzer locale="en" />);

    await user.type(
      screen.getByLabelText("Docker Compose YAML input"),
      "services:\n  web:\n    image: nginx:1.27",
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    await user.click(
      screen.getByRole("button", { name: "Copy redacted report" }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("$.services.web.image=[REDACTED]"),
    );
    expect(writeText.mock.calls[0]![0]).not.toContain("nginx:1.27");

    await user.click(
      screen.getByRole("button", { name: "Download redacted report" }),
    );
    expect(click).toHaveBeenCalled();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });

  it("imports strict UTF-8 and localizes empty, oversized, and invalid files", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DockerComposeAnalyzer locale="en" />);

    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter Docker Compose YAML.",
    );

    await user.upload(
      screen.getByLabelText("Upload Compose file"),
      new File(["services:\n  web:\n    image: nginx"], "compose.yaml", {
        type: "application/yaml",
      }),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Docker Compose YAML input")).toHaveValue(
        "services:\n  web:\n    image: nginx",
      ),
    );

    rerender(<DockerComposeAnalyzer locale="zh" />);
    await user.upload(
      screen.getByLabelText("导入 Compose 文件"),
      new File([new Uint8Array(512 * 1024 + 1)], "compose.yaml", {
        type: "application/yaml",
      }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "输入不能超过 512 KiB。",
    );

    await user.upload(
      screen.getByLabelText("导入 Compose 文件"),
      new File([new Uint8Array([0xff])], "compose.yaml", {
        type: "application/yaml",
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "文件必须是有效的 UTF-8 文本。",
      ),
    );
  });

  it("confirms overwrite and skips unedited Compose imports in drafts and history", async () => {
    const user = userEvent.setup();
    render(<DockerComposeAnalyzer locale="en" />);
    const source = screen.getByLabelText("Docker Compose YAML input");
    await user.type(source, "services:\n  manual:");
    const marker = "IMPORTED_COMPOSE_PRIVATE_42";
    const file = new File(
      [
        [
          `services:`,
          `  web:`,
          `    image: ${marker}`,
          `    user: "1000"`,
        ].join("\n"),
      ],
      "compose.yaml",
      { type: "application/yaml" },
    );

    await user.upload(screen.getByLabelText("Upload Compose file"), file);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(source).toHaveValue("services:\n  manual:");
    await user.upload(screen.getByLabelText("Upload Compose file"), file);
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(hooks.workspacePersistable).toBe(false);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(hooks.recordSuccess).not.toHaveBeenCalled();

    await user.type(source, "\n    init: true");
    expect(hooks.workspacePersistable).toBe(true);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    expect(JSON.stringify(hooks.recordSuccess.mock.calls[0])).not.toContain(
      marker,
    );
  });
});
