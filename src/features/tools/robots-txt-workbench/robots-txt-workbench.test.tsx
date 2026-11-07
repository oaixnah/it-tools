import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { RobotsTxtWorkbench } from "./robots-txt-workbench";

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

vi.mock("@/components/layout/tool-workspace-provider", () => ({
  useToolTextOutput: (value: string) => {
    hooks.output = value;
  },
}));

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
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("RobotsTxtWorkbench", () => {
  it("loads a safe sample and exposes normalized text without links", async () => {
    const user = userEvent.setup();
    const { container } = render(<RobotsTxtWorkbench locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));

    expect(
      (screen.getByLabelText("robots.txt source") as HTMLTextAreaElement).value,
    ).toContain("User-agent: ArchiveBot");
    expect(screen.getByText("No local structural issues.")).toBeVisible();
    expect(hooks.output).toContain("Sitemap: https://example.com/sitemap.xml");
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });

  it("treats edited source as authoritative and retains extensions", async () => {
    const user = userEvent.setup();
    render(<RobotsTxtWorkbench locale="en" />);
    const source = screen.getByLabelText("robots.txt source");

    fireEvent.change(source, {
      target: {
        value: [
          "User-agent: ExampleBot",
          "Disallow: /private/",
          "Crawl-delay: 2",
          "Host: example.com",
        ].join("\n"),
      },
    });
    await user.click(
      screen.getByRole("button", { name: "Analyze robots.txt" }),
    );

    expect(screen.getAllByText("NONSTANDARD_DIRECTIVE")).toHaveLength(2);
    expect(hooks.output).toContain("Crawl-delay: 2");
    expect(hooks.output).toContain("Host: example.com");
    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
  });

  it("generates dynamic groups and leaves later source edits independent", async () => {
    const user = userEvent.setup();
    render(<RobotsTxtWorkbench locale="en" />);

    await user.clear(screen.getByLabelText("Path pattern 1.1"));
    await user.type(screen.getByLabelText("Path pattern 1.1"), "/private/");
    await user.click(screen.getByRole("button", { name: "Add group" }));
    await user.clear(screen.getByLabelText("User-agent 2.1"));
    await user.type(screen.getByLabelText("User-agent 2.1"), "ExampleBot");
    await user.click(
      screen.getByRole("button", { name: "Generate robots.txt" }),
    );

    const source = screen.getByLabelText(
      "robots.txt source",
    ) as HTMLTextAreaElement;
    expect(source.value).toContain("Disallow: /private/");
    expect(source.value).toContain("User-agent: ExampleBot");

    fireEvent.change(source, {
      target: { value: "User-agent: ManualBot\nAllow: /\n" },
    });
    await user.click(
      screen.getByRole("button", { name: "Analyze robots.txt" }),
    );
    expect(hooks.output).toBe("User-agent: ManualBot\nAllow: /\n");
    expect(screen.getByLabelText("User-agent 2.1")).toHaveValue("ExampleBot");
  });

  it("records and restores the complete workbench state", async () => {
    const user = userEvent.setup();
    render(<RobotsTxtWorkbench locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Analyze robots.txt" }),
    );

    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "analyze",
      snapshot: {
        version: 1,
        kind: "robots-txt-workbench",
        state: {
          source: expect.stringContaining("User-agent: ArchiveBot"),
        },
      },
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(hooks.output).toBe("");
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(
      (screen.getByLabelText("robots.txt source") as HTMLTextAreaElement).value,
    ).toContain("User-agent: ArchiveBot");
    expect(hooks.output).toContain("Sitemap:");
  });

  it("copies, downloads, and localizes source errors", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:robots");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const { rerender } = render(<RobotsTxtWorkbench locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Copy robots.txt" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("User-agent: *"),
    );
    await user.click(
      screen.getByRole("button", { name: "Download robots.txt" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");

    fireEvent.change(screen.getByLabelText("robots.txt source"), {
      target: { value: "" },
    });
    await user.click(
      screen.getByRole("button", { name: "Analyze robots.txt" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter robots.txt source.",
    );

    rerender(<RobotsTxtWorkbench locale="zh" />);
    await user.click(screen.getByRole("button", { name: "分析 robots.txt" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "请输入 robots.txt 源码。",
    );
  });
});
