import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { HttpRequestBuilder } from "./http-request-builder";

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

describe("HttpRequestBuilder", () => {
  it("builds a sample, publishes workspace output, and clears stale results", async () => {
    const user = userEvent.setup();
    render(<HttpRequestBuilder locale="en" />);
    expect(screen.getByLabelText("Raw body (optional)")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Absolute HTTP(S) URL")).not.toHaveAttribute(
      "data-history-controls",
    );

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Build request" }));

    expect(
      screen.getByText(
        "POST /v1/items?source=url&source=builder&preview= HTTP/1.1",
      ),
    ).toBeVisible();
    expect(screen.getAllByText(/Host: api\.example\.com/u)).not.toHaveLength(0);
    expect(hooks.output).toContain("Content-Type: application/json");

    await user.type(screen.getByLabelText("Absolute HTTP(S) URL"), "/changed");
    expect(screen.queryByText("Complete request text")).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("adds and removes ordered fields and localizes validation errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<HttpRequestBuilder locale="en" />);

    await user.type(
      screen.getByLabelText("Absolute HTTP(S) URL"),
      "https://example.com",
    );
    await user.type(
      screen.getByLabelText("Ordered headers Name 1"),
      "Bad Header",
    );
    await user.type(screen.getByLabelText("Ordered headers Value 1"), "x");
    await user.click(screen.getByRole("button", { name: "Build request" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Header name must be a non-empty HTTP token.",
    );

    await user.click(screen.getByRole("button", { name: "Add header" }));
    expect(screen.getByLabelText("Ordered headers Name 2")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Remove header 2" }));
    expect(
      screen.queryByLabelText("Ordered headers Name 2"),
    ).not.toBeInTheDocument();

    rerender(<HttpRequestBuilder locale="zh" />);
    await user.click(screen.getByRole("button", { name: "构建请求" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Header 名称必须是非空 HTTP token。",
    );
  });

  it("publishes session history and restores the complete editor state", async () => {
    const user = userEvent.setup();
    render(<HttpRequestBuilder locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Build request" }));

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "http-request-build",
      snapshot: {
        version: 1,
        kind: "http-request-builder",
        state: {
          method: "POST",
          url: "https://api.example.com/v1/items?source=url",
          body: '{\n  "name": "example"\n}',
        },
      },
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Absolute HTTP(S) URL")).toHaveValue(
      "https://api.example.com/v1/items?source=url",
    );
    expect(screen.getByLabelText("Raw body (optional)")).toHaveValue(
      '{\n  "name": "example"\n}',
    );
    expect(screen.getByText("Complete request text")).toBeVisible();
  });

  it("copies and downloads the exact generated request", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:http-request");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<HttpRequestBuilder locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Build request" }));
    await user.click(
      screen.getByRole("button", { name: "Copy complete request" }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("POST /v1/items"),
    );
    await user.click(
      screen.getByRole("button", { name: "Download .http file" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
