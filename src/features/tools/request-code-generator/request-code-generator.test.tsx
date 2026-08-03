import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { RequestCodeGenerator } from "./request-code-generator";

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
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    historyControls?: { label: string };
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-labelledby={ariaLabelledBy}
      data-history-controls={historyControls?.label}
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

async function chooseTarget(
  user: ReturnType<typeof userEvent.setup>,
  target: string,
) {
  await user.click(screen.getByRole("combobox", { name: "Target language" }));
  await user.click(screen.getByRole("option", { name: target }));
}

describe("RequestCodeGenerator", () => {
  it("generates Fetch code, publishes workspace output, and clears stale results", async () => {
    const user = userEvent.setup();
    render(<RequestCodeGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    expect(screen.getByLabelText("Raw body")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Absolute HTTP(S) URL")).not.toHaveAttribute(
      "data-history-controls",
    );
    await user.click(screen.getByRole("button", { name: "Generate code" }));

    expect(
      screen.getByText(
        "https://api.example.com/v1/items?source=url&source=generator&preview=",
      ),
    ).toBeVisible();
    expect(hooks.output).toContain("const response = await fetch");
    expect(hooks.output).toContain('\\"name\\": \\"example\\"');

    await user.type(screen.getByLabelText("Absolute HTTP(S) URL"), "/changed");
    expect(screen.queryByText("Request code")).not.toBeInTheDocument();
    expect(hooks.output).toBe("");
  });

  it("switches targets and preserves explicitly empty bodies", async () => {
    const user = userEvent.setup();
    render(<RequestCodeGenerator locale="en" />);

    await chooseTarget(user, "Python");
    await user.type(
      screen.getByLabelText("Absolute HTTP(S) URL"),
      "https://example.com/items",
    );
    await user.click(
      screen.getByRole("checkbox", { name: "Include request body" }),
    );
    await user.click(screen.getByRole("button", { name: "Generate code" }));

    expect(hooks.output).toContain('data=""');
    expect(hooks.output).toContain("import requests");
  });

  it("localizes lossy duplicate-header diagnostics", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<RequestCodeGenerator locale="en" />);

    await user.type(
      screen.getByLabelText("Absolute HTTP(S) URL"),
      "https://example.com",
    );
    await user.type(screen.getByLabelText("Ordered headers Name 1"), "X-Test");
    await user.type(screen.getByLabelText("Ordered headers Value 1"), "one");
    await user.click(screen.getByRole("button", { name: "Add header" }));
    await user.type(screen.getByLabelText("Ordered headers Name 2"), "x-test");
    await user.type(screen.getByLabelText("Ordered headers Value 2"), "two");
    await user.click(screen.getByRole("button", { name: "Generate code" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "cannot preserve repeated header names",
    );

    rerender(<RequestCodeGenerator locale="zh" />);
    await user.click(screen.getByRole("button", { name: "生成代码" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "无法无损保留重复 Header",
    );
  });

  it("publishes and restores a complete secret session snapshot", async () => {
    const user = userEvent.setup();
    render(<RequestCodeGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await chooseTarget(user, "Java");
    await user.click(screen.getByRole("button", { name: "Generate code" }));

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "request-code-generate",
      snapshot: {
        version: 1,
        kind: "request-code-generator",
        state: {
          target: "java",
          method: "POST",
          includeBody: true,
          body: '{\n  "name": "example"\n}',
        },
      },
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Absolute HTTP(S) URL")).toHaveValue(
      "https://api.example.com/v1/items?source=url",
    );
    expect(hooks.output).toContain("public final class RequestExample");
  });

  it("copies and downloads the exact target code", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    let downloadName = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadName = this.download;
    });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:request-code");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<RequestCodeGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await chooseTarget(user, "Go");
    await user.click(screen.getByRole("button", { name: "Generate code" }));
    await user.click(screen.getByRole("button", { name: "Copy code" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("package main"),
    );
    await user.click(
      screen.getByRole("button", { name: "Download code file" }),
    );
    expect(downloadName).toBe("request.go");
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
