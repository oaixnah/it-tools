import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { executeMarkdown } from "@/lib/tools/markdown/transform";
import type {
  MarkdownRequest,
  MarkdownResponse,
} from "@/lib/tools/markdown/types";
import type { ToolExecutor } from "@/lib/tools/types";

import { MarkdownWorkbench } from "./markdown-workbench";

const history = vi.hoisted(() => ({
  recordSuccess: vi.fn().mockResolvedValue(undefined),
  registerRestore: vi.fn(),
  adapter: undefined as
    | {
        restore: (snapshot: {
          version: number;
          kind: string;
          state: Record<string, unknown>;
        }) => void;
      }
    | undefined,
}));

vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: history.recordSuccess,
    registerRestore: history.registerRestore,
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    readOnly,
    placeholder,
    ariaLabelledBy,
    languageName,
    historyControls,
  }: {
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    placeholder?: string;
    ariaLabelledBy: string;
    languageName: string;
    historyControls?: { label: string };
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      readOnly={readOnly}
      placeholder={placeholder}
      aria-labelledby={ariaLabelledBy}
      data-language={languageName}
      data-history-controls={historyControls?.label}
    />
  ),
}));

const executor: ToolExecutor<MarkdownRequest, MarkdownResponse> = {
  execute: async (input) => executeMarkdown(input),
};

describe("MarkdownWorkbench", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    history.adapter = undefined;
    history.registerRestore.mockImplementation((adapter) => {
      history.adapter = adapter;
      return () => undefined;
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it("renders a private GFM preview and generated outline", async () => {
    const user = userEvent.setup();
    render(<MarkdownWorkbench locale="en" executor={executor} />);

    expect(
      await screen.findByText(
        "Images are placeholders in the private preview and are not fetched.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("region", { name: "Rendered" })).toHaveTextContent(
      "Private Markdown workspace",
    );
    expect(
      screen.getByRole("region", { name: "Rendered" }).querySelector("img"),
    ).toBeNull();
    expect(
      screen.getByRole("textbox", { name: /Markdown · example.md/ }),
    ).toHaveAttribute("data-history-controls", "Edit history");

    await user.click(screen.getByRole("tab", { name: "Outline" }));
    expect(screen.getByRole("button", { name: "Features" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Code" })).toBeVisible();
  });

  it("converts HTML to editable Markdown and disables empty execution", async () => {
    const user = userEvent.setup();
    render(<MarkdownWorkbench locale="en" executor={executor} />);

    await user.click(screen.getByRole("tab", { name: "Convert" }));
    await user.click(screen.getByRole("tab", { name: "HTML → Markdown" }));
    const input = screen.getByRole("textbox", { name: /HTML · example.html/ });
    expect(input).toHaveAttribute("data-history-controls", "Edit history");
    const run = screen.getByRole("button", { name: "Convert to Markdown" });
    expect(run).toBeEnabled();

    fireEvent.change(input, {
      target: { value: "<h1>Hello</h1><p><strong>Local</strong></p>" },
    });
    await user.click(run);
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Markdown" })).toHaveValue(
        "# Hello\n\n**Local**\n",
      ),
    );
    expect(history.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ action: "convert" }),
    );

    fireEvent.change(input, { target: { value: "" } });
    expect(run).toBeDisabled();

    act(() => {
      history.adapter?.restore({
        version: 1,
        kind: "markdown-workbench",
        state: {
          mainTab: "preview",
          previewView: "rendered",
          direction: "markdown-to-html",
          markdownSource: "# Restored",
          htmlSource: "<p>Restored</p>",
          convertedMarkdown: "Restored",
          markdownFileName: "restored.md",
          htmlFileName: "restored.html",
        },
      });
    });
    expect(
      screen.getByRole("textbox", { name: /Markdown · restored.md/ }),
    ).toHaveValue("# Restored");
  });

  it("aborts an obsolete debounced preview request", async () => {
    let aborted = 0;
    const pendingExecutor: ToolExecutor<MarkdownRequest, MarkdownResponse> = {
      execute: (_input, options) =>
        new Promise((resolve) => {
          options?.signal?.addEventListener(
            "abort",
            () => {
              aborted += 1;
              resolve({
                ok: false,
                error: { code: "CANCELLED", message: "Cancelled" },
              });
            },
            { once: true },
          );
        }),
    };
    render(<MarkdownWorkbench locale="en" executor={pendingExecutor} />);

    await waitFor(() => expect(screen.getByRole("status")).toBeVisible(), {
      timeout: 1_000,
    });
    fireEvent.change(
      screen.getByRole("textbox", {
        name: /Markdown · example.md/,
      }),
      { target: { value: "# New" } },
    );
    await waitFor(() => expect(aborted).toBe(1));
  });

  it("confirms each import target and keeps imported text out of history", async () => {
    const user = userEvent.setup();
    render(<MarkdownWorkbench locale="en" executor={executor} />);

    await user.upload(
      screen.getByLabelText("Upload Markdown file"),
      new File(["# Imported"], "imported.md", { type: "text/markdown" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Replace “Markdown input”?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(
      screen.getByRole("textbox", { name: /Markdown · imported.md/ }),
    ).toHaveValue("# Imported");
    await user.click(screen.getByRole("button", { name: "Copy Markdown" }));
    expect(history.recordSuccess).not.toHaveBeenCalled();

    await user.click(screen.getByRole("tab", { name: "Convert" }));
    await user.click(screen.getByRole("tab", { name: "HTML → Markdown" }));
    const html = screen.getByRole("textbox", { name: /HTML · example.html/ });
    const htmlBefore = (html as HTMLTextAreaElement).value;
    await user.upload(
      screen.getByLabelText("Upload HTML file"),
      new File(["<h1>Imported</h1>"], "imported.html", {
        type: "text/html",
      }),
    );
    expect(
      screen.getByRole("dialog", { name: "Replace “HTML input”?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(html).toHaveValue(htmlBefore);
  });
});
