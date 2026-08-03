import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { KeyboardEventHandler } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { CurlRequestConverter } from "./curl-request-converter";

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

vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
    historyControls,
    onKeyDown,
    placeholder,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    historyControls?: { label: string };
    onKeyDown?: KeyboardEventHandler<HTMLElement>;
    placeholder?: string;
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-labelledby={ariaLabelledBy}
      data-history-controls={historyControls?.label}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
    />
  ),
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("CurlRequestConverter", () => {
  it("converts a sample, publishes output, and clears stale results", async () => {
    const user = userEvent.setup();
    render(<CurlRequestConverter locale="en" />);
    expect(screen.getByLabelText("cURL command")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    screen.getByLabelText("cURL command").focus();
    await user.keyboard("{Control>}{Enter}{/Control}");

    expect(
      screen.getByText("https://api.example.com/v1/items?preview="),
    ).toBeVisible();
    expect(
      screen.getAllByText(/Content-Type: application\/json/u),
    ).not.toHaveLength(0);
    expect(hooks.output).toContain("--data-raw");

    await user.type(screen.getByLabelText("cURL command"), " ");
    expect(
      screen.queryByRole("button", { name: "Copy normalized cURL" }),
    ).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("localizes unsafe input errors", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CurlRequestConverter locale="en" />);
    const input = screen.getByLabelText("cURL command");

    await user.type(input, "curl --config secret https://example.com");
    await user.click(screen.getByRole("button", { name: "Convert cURL" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "unsupported option, file reference, or shell construct",
    );

    rerender(<CurlRequestConverter locale="zh" />);
    await user.click(screen.getByRole("button", { name: "转换 cURL" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "不受支持的选项、文件引用或 shell 语义",
    );
  });

  it("records and restores the source within session history", async () => {
    const user = userEvent.setup();
    render(<CurlRequestConverter locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Convert cURL" }));

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "curl-request-convert",
      snapshot: {
        version: 1,
        kind: "curl-request-converter",
        state: { source: expect.stringContaining("api.example.com") },
      },
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(
      (screen.getByLabelText("cURL command") as HTMLTextAreaElement).value,
    ).toContain("api.example.com");
    expect(
      screen.getByRole("button", { name: "Copy normalized cURL" }),
    ).toBeVisible();
  });

  it("copies and downloads the exact normalized command", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:curl-request");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<CurlRequestConverter locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Convert cURL" }));
    await user.click(
      screen.getByRole("button", { name: "Copy normalized cURL" }),
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("curl \\\n  -X 'POST'"),
    );
    await user.click(screen.getByRole("button", { name: "Download .sh file" }));
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
