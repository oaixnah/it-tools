import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { KubernetesManifestAnalyzer } from "./kubernetes-manifest-analyzer";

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

const privateManifest = [
  "apiVersion: v1",
  "kind: Pod",
  "metadata:",
  "  name: private-pod",
  "spec:",
  "  containers:",
  "    - name: web",
  "      image: private.registry/app:secret-tag",
  "      env:",
  "        - name: API_TOKEN",
  "          value: private-value",
].join("\n");

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.workspacePersistable = true;
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("KubernetesManifestAnalyzer", () => {
  it("hides every scalar, reveals only in the current view, and resets reveal state", async () => {
    const user = userEvent.setup();
    render(<KubernetesManifestAnalyzer locale="en" />);
    expect(screen.getByLabelText("Kubernetes YAML input")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );

    await user.type(
      screen.getByLabelText("Kubernetes YAML input"),
      privateManifest,
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(screen.getAllByText("[hidden]").length).toBeGreaterThan(5);
    expect(screen.queryByText("private-value")).not.toBeInTheDocument();
    expect(screen.getAllByText("possibly sensitive").length).toBeGreaterThan(0);

    await user.click(
      screen.getAllByRole("button", { name: "Reveal field value" }).at(-1)!,
    );
    expect(screen.getByText("private-value")).toBeVisible();

    await user.type(screen.getByLabelText("Kubernetes YAML input"), "\n");
    expect(screen.queryByText("private-value")).not.toBeInTheDocument();
    expect(screen.queryByText("[hidden]")).not.toBeInTheDocument();
  });

  it("publishes, records, and restores only redacted output", async () => {
    const user = userEvent.setup();
    render(<KubernetesManifestAnalyzer locale="en" />);
    await user.type(
      screen.getByLabelText("Kubernetes YAML input"),
      privateManifest,
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    expect(hooks.output).toContain("$[1].spec.containers.0.image=[REDACTED]");
    expect(hooks.output).not.toContain("secret-tag");
    expect(hooks.output).not.toContain("private-value");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();

    const call = hooks.recordSuccess.mock.calls[0]![0];
    expect(JSON.stringify(call)).not.toContain("secret-tag");
    expect(JSON.stringify(call)).not.toContain("private-pod");
    expect(JSON.stringify(call)).not.toContain("private-value");
    expect(call.snapshot).toEqual(
      expect.objectContaining({ kind: "kubernetes-manifest-analyzer" }),
    );

    act(() => hooks.historyAdapter?.restore(call.snapshot));
    expect(screen.getByLabelText("Kubernetes YAML input")).toHaveValue("");
    expect(
      screen.getAllByText("[original value not retained]").length,
    ).toBeGreaterThan(5);
    expect(
      screen.queryByRole("button", { name: "Reveal field value" }),
    ).not.toBeInTheDocument();
  });

  it("loads the sample and copies and downloads the deterministic report", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:kubernetes-report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<KubernetesManifestAnalyzer locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getByText("K8S_UNPINNED_IMAGE")).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Copy redacted report" }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining(
        "$[1].spec.template.spec.containers.0.image=[REDACTED]",
      ),
    );
    expect(writeText.mock.calls[0]![0]).not.toContain("nginx:1.27-alpine");

    await user.click(
      screen.getByRole("button", { name: "Download redacted report" }),
    );
    expect(click).toHaveBeenCalled();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });

  it("imports strict UTF-8 and localizes empty, oversized, and invalid files", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<KubernetesManifestAnalyzer locale="en" />);

    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter Kubernetes YAML.",
    );

    await user.upload(
      screen.getByLabelText("Upload Kubernetes file"),
      new File(
        ["apiVersion: v1\nkind: ConfigMap\nmetadata: { name: one }"],
        "manifest.yaml",
        {
          type: "application/yaml",
        },
      ),
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Kubernetes YAML input")).toHaveValue(
        "apiVersion: v1\nkind: ConfigMap\nmetadata: { name: one }",
      ),
    );

    rerender(<KubernetesManifestAnalyzer locale="zh" />);
    await user.upload(
      screen.getByLabelText("导入 Kubernetes 文件"),
      new File([new Uint8Array(512 * 1024 + 1)], "manifest.yaml"),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "输入不能超过 512 KiB。",
    );

    await user.upload(
      screen.getByLabelText("导入 Kubernetes 文件"),
      new File([new Uint8Array([0xff])], "manifest.yaml"),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "文件必须是有效的 UTF-8 文本。",
      ),
    );
  });

  it("confirms overwrite and skips unedited Kubernetes imports in drafts and history", async () => {
    const user = userEvent.setup();
    render(<KubernetesManifestAnalyzer locale="en" />);
    const source = screen.getByLabelText("Kubernetes YAML input");
    await user.type(source, "apiVersion: v1");
    const file = new File([privateManifest], "private.yaml", {
      type: "application/yaml",
    });

    await user.upload(screen.getByLabelText("Upload Kubernetes file"), file);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(source).toHaveValue("apiVersion: v1");
    await user.upload(screen.getByLabelText("Upload Kubernetes file"), file);
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(hooks.workspacePersistable).toBe(false);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(hooks.recordSuccess).not.toHaveBeenCalled();

    await user.type(source, "\n");
    expect(hooks.workspacePersistable).toBe(true);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    expect(JSON.stringify(hooks.recordSuccess.mock.calls[0])).not.toContain(
      "private-value",
    );
  });
});
