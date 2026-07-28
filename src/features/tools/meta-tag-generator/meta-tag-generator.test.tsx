import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { MetaTagGenerator } from "./meta-tag-generator";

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

describe("MetaTagGenerator", () => {
  it("generates a safe English preview and clears stale output on edit", async () => {
    const user = userEvent.setup();
    const { container } = render(<MetaTagGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate tags" }));

    expect(
      screen.getByText("<title>Local developer tools</title>", {
        exact: false,
      }),
    ).toBeVisible();
    expect(screen.getByText("No length heuristic warnings.")).toBeVisible();
    expect(screen.getByText("Safe remote-image placeholder")).toBeVisible();
    expect(container.querySelector("img")).toBeNull();
    expect(hooks.output).toContain(
      '<meta property="og:image" content="https://example.com/social-card.png">',
    );

    await user.type(screen.getByLabelText("Page title"), " updated");
    expect(
      screen.queryByText("Generated HTML", { selector: "code" }),
    ).toBeNull();
    expect(hooks.output).toBe("");
  });

  it("localizes errors and emits warnings without blocking output", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<MetaTagGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Generate tags" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a page title");

    await user.type(screen.getByLabelText("Page title"), "x".repeat(61));
    await user.type(
      screen.getByLabelText("Canonical URL (optional)"),
      "javascript:alert(1)",
    );
    await user.click(screen.getByRole("button", { name: "Generate tags" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "absolute HTTP or HTTPS URL",
    );

    await user.clear(screen.getByLabelText("Canonical URL (optional)"));
    await user.click(screen.getByRole("button", { name: "Generate tags" }));
    expect(
      screen.getByText(
        "Warning: Title is longer than the 60-character heuristic.",
      ),
    ).toBeVisible();
    expect(hooks.output).toContain("<title>");

    rerender(<MetaTagGenerator locale="zh" />);
    expect(screen.getByLabelText("页面标题")).toHaveValue("x".repeat(61));
    expect(
      screen.getByText("提示: 标题超过 60 字符启发式建议。"),
    ).toBeVisible();
  });

  it("records, restores, and exposes settings-only safe presets", async () => {
    const user = userEvent.setup();
    render(<MetaTagGenerator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(screen.getByRole("button", { name: "Generate tags" }));

    expect(hooks.recordSuccess).toHaveBeenCalledOnce();
    const event = hooks.recordSuccess.mock.calls[0]![0];
    expect(event).toMatchObject({
      action: "generate",
      snapshot: {
        version: 1,
        kind: "meta-tag-generator",
        state: {
          settings: {
            pageType: "article",
            language: "en_US",
            twitterCard: "summary_large_image",
          },
          fields: { title: "Local developer tools" },
        },
      },
    });
    expect(hooks.presetAdapter?.capture()).toEqual({
      pageType: "article",
      language: "en_US",
      twitterCard: "summary_large_image",
    });

    await user.clear(screen.getByLabelText("Page title"));
    act(() => hooks.historyAdapter?.restore(event.snapshot));
    expect(screen.getByLabelText("Page title")).toHaveValue(
      "Local developer tools",
    );
    expect(hooks.output).toContain("<title>Local developer tools</title>");

    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          pageType: "website",
          language: "fr_FR",
          twitterCard: "summary",
        }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("Open Graph locale (optional)")).toHaveValue(
      "fr_FR",
    );
    expect(screen.getByLabelText("Page title")).toHaveValue(
      "Local developer tools",
    );
    expect(hooks.output).toBe("");
  });

  it("copies and downloads generated HTML", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async (_text: string) => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:meta-tags");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<MetaTagGenerator locale="en" />);

    await user.type(screen.getByLabelText("Page title"), `A & "B"`);
    await user.click(screen.getByRole("button", { name: "Generate tags" }));
    await user.click(screen.getByRole("button", { name: "Copy HTML" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("<title>A &amp; &quot;B&quot;</title>"),
    );
    await user.click(screen.getByRole("button", { name: "Download HTML" }));
    expect(click).toHaveBeenCalledOnce();
    expect(hooks.toastSuccess).toHaveBeenCalledWith("Download started");
  });
});
