import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { WebAppManifestGenerator } from "./web-app-manifest-generator";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as ToolPresetAdapter | null,
  output: "",
  recordSuccess: vi.fn(
    async (_event: { snapshot: ToolHistorySnapshot }) => undefined,
  ),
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
      useToolPresetAdapter: (adapter: ToolPresetAdapter) => {
        hooks.presetAdapter = adapter;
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
  vi.restoreAllMocks();
});

describe("WebAppManifestGenerator", () => {
  it("loads an English sample and generates workspace JSON", async () => {
    const user = userEvent.setup();
    render(<WebAppManifestGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate manifest" }));

    expect(screen.getByTestId("manifest-output")).toHaveTextContent(
      '"name": "Local Developer Tools"',
    );
    expect(screen.getByTestId("manifest-output")).toHaveTextContent(
      '"purpose": "maskable"',
    );
    expect(screen.getByText("Icon declarations: 3")).toBeVisible();
    expect(hooks.output).toContain('"start_url": "/tools/?source=installed"');

    await user.type(screen.getByLabelText("Application name"), " updated");
    expect(screen.queryByTestId("manifest-output")).toBeNull();
    expect(hooks.output).toBe("");
  });

  it("shows field errors and localizes without losing values", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<WebAppManifestGenerator locale="en" />);

    await user.type(screen.getByLabelText("Application name"), "App");
    await user.type(screen.getByLabelText("Short name"), "App");
    await user.clear(screen.getByLabelText("Scope"));
    await user.type(screen.getByLabelText("Scope"), "/tools");
    await user.clear(screen.getByLabelText("Start URL"));
    await user.type(screen.getByLabelText("Start URL"), "/tools/");
    await user.click(screen.getByRole("button", { name: "Generate manifest" }));

    expect(screen.getByRole("alert")).toHaveTextContent("scope must end");
    expect(screen.getByLabelText("Scope")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    rerender(<WebAppManifestGenerator locale="zh" />);
    expect(screen.getByLabelText("作用域")).toHaveValue("/tools");
    expect(screen.getByRole("alert")).toHaveTextContent("作用域无效");
  });

  it("records, restores, and keeps presets free of application identity", async () => {
    const user = userEvent.setup();
    render(<WebAppManifestGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate manifest" }));

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "generate",
      snapshot: {
        version: 1,
        kind: "web-app-manifest-generator",
        state: {
          fields: { name: "Local Developer Tools" },
          settings: { display: "standalone", includeStandardIcons: true },
        },
      },
    });
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("name");
    expect(hooks.presetAdapter?.capture()).not.toHaveProperty("id");

    await user.clear(screen.getByLabelText("Application name"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Application name")).toHaveValue(
      "Local Developer Tools",
    );
    expect(hooks.output).toContain('"short_name": "Dev Tools"');
  });

  it("copies, downloads with a fixed name, and resets", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:manifest");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<WebAppManifestGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate manifest" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('"name": "Local Developer Tools"'),
    );
    await user.click(screen.getByRole("button", { name: "Download manifest" }));
    expect(anchorClick).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");

    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByLabelText("Application name")).toHaveValue("");
    expect(screen.getByLabelText("Application ID path")).toHaveValue("/");
  });
});
