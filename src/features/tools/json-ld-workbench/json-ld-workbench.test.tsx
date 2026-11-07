import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { JsonLdWorkbench } from "./json-ld-workbench";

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

vi.mock("@/features/tools/workspace-fields", () => ({
  WorkspaceCodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
  }) => (
    <textarea
      aria-labelledby={ariaLabelledBy}
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
    />
  ),
  WorkspaceInput: (props: React.ComponentProps<"input">) => (
    <input {...props} />
  ),
  WorkspaceTextarea: (props: React.ComponentProps<"textarea">) => (
    <textarea {...props} />
  ),
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("JsonLdWorkbench", () => {
  it("loads an English template into the source of truth and previews it safely", async () => {
    const user = userEvent.setup();
    const { container } = render(<JsonLdWorkbench locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));

    expect(
      (screen.getByLabelText("JSON-LD source") as HTMLTextAreaElement).value,
    ).toContain('"@type": "Article"');
    expect(screen.getByText("No local structural issues.")).toBeVisible();
    expect(
      screen.getByText("Local browser developer tools", { exact: true }),
    ).toBeVisible();
    expect(hooks.output).toContain('"headline"');
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
  });

  it("treats edited source as authoritative and shows structural diagnostics", async () => {
    const user = userEvent.setup();
    render(<JsonLdWorkbench locale="en" />);
    const source = screen.getByLabelText("JSON-LD source");

    fireEvent.change(source, {
      target: {
        value: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          image: "javascript:alert(1)",
          offers: { "@type": "Offer", price: "9" },
        }),
      },
    });
    await user.click(screen.getByRole("button", { name: "Analyze JSON-LD" }));

    expect(screen.getByText("Product", { exact: true })).toBeVisible();
    expect(screen.getByText("$.name", { exact: true })).toBeVisible();
    expect(screen.getByText("$.image", { exact: true })).toBeVisible();
    expect(screen.getByText("$.offers", { exact: true })).toBeVisible();
    expect(hooks.output).toContain('"price": "9"');
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
  });

  it("localizes strict JSON errors with a source location", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<JsonLdWorkbench locale="en" />);
    fireEvent.change(screen.getByLabelText("JSON-LD source"), {
      target: { value: '{"@type": }' },
    });
    await user.click(screen.getByRole("button", { name: "Analyze JSON-LD" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Source must use strict JSON syntax",
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Location: 1:");

    rerender(<JsonLdWorkbench locale="zh" />);
    await user.click(screen.getByRole("button", { name: "分析 JSON-LD" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "源码必须使用严格 JSON 语法",
    );
  });

  it("records, restores, and exposes a template-only safe preset", async () => {
    const user = userEvent.setup();
    render(<JsonLdWorkbench locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Analyze JSON-LD" }));

    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "analyze",
      snapshot: {
        version: 1,
        kind: "json-ld-workbench",
        state: {
          kind: "Article",
          source: expect.stringContaining('"@type": "Article"'),
        },
      },
    });
    expect(hooks.presetAdapter?.capture()).toEqual({ kind: "Article" });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(
      (screen.getByLabelText("JSON-LD source") as HTMLTextAreaElement).value,
    ).toContain('"headline"');
    expect(hooks.output).toContain('"headline"');

    act(() => {
      expect(hooks.presetAdapter?.apply({ kind: "FAQPage" })).toBe(true);
    });
    expect(hooks.presetAdapter?.capture()).toEqual({ kind: "FAQPage" });
    expect(
      (screen.getByLabelText("JSON-LD source") as HTMLTextAreaElement).value,
    ).toContain('"headline"');
    expect(hooks.output).toBe("");
  });

  it("copies and downloads formatted JSON-LD", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:json-ld");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<JsonLdWorkbench locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON-LD" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('"@context": "https://schema.org"'),
    );
    await user.click(screen.getByRole("button", { name: "Download JSON-LD" }));
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
