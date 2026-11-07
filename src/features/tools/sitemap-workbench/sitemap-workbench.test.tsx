import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { SitemapWorkbench } from "./sitemap-workbench";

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
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
  vi.restoreAllMocks();
});

describe("SitemapWorkbench", () => {
  it("loads a safe URL sitemap sample without rendering links", async () => {
    const user = userEvent.setup();
    const { container } = render(<SitemapWorkbench locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));

    expect(
      (screen.getByLabelText("Sitemap XML source") as HTMLTextAreaElement)
        .value,
    ).toContain("<urlset");
    expect(screen.getByText("No local structural issues.")).toBeVisible();
    expect(hooks.output).toContain("https://example.com/docs/");
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });

  it("switches to sitemap index generation and keeps source authoritative", async () => {
    const user = userEvent.setup();
    render(<SitemapWorkbench locale="en" />);

    await user.click(screen.getByRole("button", { name: "Sitemap Index" }));
    await user.clear(screen.getByLabelText("Absolute URL 1"));
    await user.type(
      screen.getByLabelText("Absolute URL 1"),
      "https://example.com/one.xml",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate Sitemap XML" }),
    );
    expect(
      (screen.getByLabelText("Sitemap XML source") as HTMLTextAreaElement)
        .value,
    ).toContain("<sitemapindex");

    fireEvent.change(screen.getByLabelText("Sitemap XML source"), {
      target: {
        value:
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://manual.example/page</loc></url></urlset>',
      },
    });
    await user.click(
      screen.getByRole("button", { name: "Analyze Sitemap XML" }),
    );
    expect(hooks.output).toContain("https://manual.example/page");
    expect(screen.getByLabelText("Absolute URL 1")).toHaveValue(
      "https://example.com/one.xml",
    );
  });

  it("sets and clears the optional change frequency with the shared select", async () => {
    const user = userEvent.setup();
    render(<SitemapWorkbench locale="en" />);

    await user.type(
      screen.getByLabelText("Absolute URL 1"),
      "https://example.com/page",
    );
    await chooseSelectOption(user, "Change frequency 1", "daily");
    await user.click(
      screen.getByRole("button", { name: "Generate Sitemap XML" }),
    );
    expect(
      (screen.getByLabelText("Sitemap XML source") as HTMLTextAreaElement)
        .value,
    ).toContain("<changefreq>daily</changefreq>");

    await chooseSelectOption(user, "Change frequency 1", "—");
    await user.click(
      screen.getByRole("button", { name: "Generate Sitemap XML" }),
    );
    expect(
      (screen.getByLabelText("Sitemap XML source") as HTMLTextAreaElement)
        .value,
    ).not.toContain("<changefreq>");
  });

  it("records and restores the complete workbench state", async () => {
    const user = userEvent.setup();
    render(<SitemapWorkbench locale="en" />);
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Analyze Sitemap XML" }),
    );
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "analyze",
      snapshot: {
        version: 1,
        kind: "sitemap-workbench",
        state: { kind: "urlset", source: expect.stringContaining("<urlset") },
      },
    });

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(hooks.output).toBe("");
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(
      (screen.getByLabelText("Sitemap XML source") as HTMLTextAreaElement)
        .value,
    ).toContain("<urlset");
    expect(hooks.output).toContain("https://example.com/");
  });

  it("copies, downloads by document type, and localizes errors", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:sitemap");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const { rerender } = render(<SitemapWorkbench locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Copy Sitemap XML" }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("<urlset"));
    await user.click(
      screen.getByRole("button", { name: "Download Sitemap XML" }),
    );
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");

    fireEvent.change(screen.getByLabelText("Sitemap XML source"), {
      target: { value: "" },
    });
    await user.click(
      screen.getByRole("button", { name: "Analyze Sitemap XML" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter Sitemap XML source.",
    );

    rerender(<SitemapWorkbench locale="zh" />);
    await user.click(screen.getByRole("button", { name: "分析 Sitemap XML" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "请输入 Sitemap XML 源码。",
    );
  });
});
