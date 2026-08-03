import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { executeTextGenerator } from "@/lib/tools/text-generator/transform";
import type {
  TextGeneratorRequest,
  TextGeneratorResponse,
} from "@/lib/tools/text-generator/types";
import { executeUnicodeTool } from "@/lib/tools/unicode/transform";
import type {
  UnicodeToolRequest,
  UnicodeToolResponse,
} from "@/lib/tools/unicode/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import { TextGenerator } from "./text-generator/text-generator";
import { UnicodeInspector } from "./unicode-inspector/unicode-inspector";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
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

const generatorExecutor: ToolExecutor<
  TextGeneratorRequest,
  TextGeneratorResponse
> = { execute: async (input) => executeTextGenerator(input) };
const unicodeExecutor: ToolExecutor<UnicodeToolRequest, UnicodeToolResponse> = {
  execute: async (input) => executeUnicodeTool(input),
};

const history = vi.hoisted(() => ({
  recordSuccess: vi.fn(async () => undefined),
}));
vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: history.recordSuccess,
    registerRestore: vi.fn(() => () => undefined),
  }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.recordSuccess.mockClear();
});

describe("milestone 8 tools", () => {
  it("generates slugs and JetBrains editor snippets", async () => {
    const user = userEvent.setup();
    render(<TextGenerator locale="en" executor={generatorExecutor} />);
    expect(screen.getByLabelText("Input")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Generated output")).toHaveValue(
        "privacy-first-it-tools",
      ),
    );
    expect(screen.getByLabelText("Generated output")).not.toHaveAttribute(
      "data-history-controls",
    );

    await user.click(screen.getByRole("button", { name: "Lorem Ipsum" }));
    expect(
      screen.queryByRole("textbox", { name: "Input", exact: true }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Editor snippet" }));
    await chooseSelectOption(user, "Target", "JetBrains");
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Generated output") as HTMLTextAreaElement)
          .value,
      ).toContain("$P1$"),
    );
  });

  it("keeps an unedited generator source import out of history", async () => {
    const user = userEvent.setup();
    render(<TextGenerator locale="en" executor={generatorExecutor} />);
    await user.upload(
      screen.getByLabelText("Upload text file"),
      new File(["PRIVATE IMPORT"], "private.ts", { type: "video/mp2t" }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Generated output")).toHaveValue(
        "private-import",
      ),
    );
    expect(history.recordSuccess).not.toHaveBeenCalled();
  });

  it("looks up Unicode 17 characters and exposes invisible text", async () => {
    const user = userEvent.setup();
    render(<UnicodeInspector locale="en" executor={unicodeExecutor} />);
    await user.click(screen.getByRole("button", { name: "Lookup" }));
    await waitFor(() =>
      expect(screen.getByText(/LATIN CAPITAL LETTER A/)).toBeVisible(),
    );

    await user.click(
      screen.getByRole("button", { name: "Invisible characters" }),
    );
    expect(screen.getByLabelText("Text to inspect")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    await waitFor(() =>
      expect(
        (screen.getByLabelText("Visible escaped text") as HTMLTextAreaElement)
          .value,
      ).toContain("U+202E"),
    );
    expect(screen.getByLabelText("Visible escaped text")).not.toHaveAttribute(
      "data-history-controls",
    );

    await user.click(screen.getByRole("button", { name: "Character lookup" }));
    expect(screen.queryByLabelText("Text to inspect")).not.toBeInTheDocument();
  });

  it("uploads original bytes for encoding detection", async () => {
    const user = userEvent.setup();
    render(<UnicodeInspector locale="en" executor={unicodeExecutor} />);
    await user.click(
      screen.getByRole("button", { name: "Encoding detection" }),
    );
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x41]);
    const file = new File([bytes], "bom.txt", {
      type: "application/octet-stream",
    });
    Object.defineProperty(file, "arrayBuffer", {
      value: async () => bytes.buffer.slice(0),
    });
    await user.upload(screen.getByLabelText("Upload file to detect"), file);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    await waitFor(() => expect(screen.getByText(/BOM: UTF-8/)).toBeVisible());
  });
});
