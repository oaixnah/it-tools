import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { executeCodeFormat } from "@/lib/tools/code-format/transform";
import type {
  CodeFormatRequest,
  CodeFormatResponse,
} from "@/lib/tools/code-format/types";
import { executeRegex } from "@/lib/tools/regex/transform";
import type { RegexRequest, RegexResponse } from "@/lib/tools/regex/types";
import { executeTextDiff } from "@/lib/tools/text-diff/transform";
import type {
  TextDiffRequest,
  TextDiffResponse,
} from "@/lib/tools/text-diff/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { CodeFormatter } from "./code-formatter/code-formatter";
import { RegexTester } from "./regex-tester/regex-tester";
import { TextDiffTool } from "./text-diff/text-diff-tool";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    readOnly,
    ariaLabelledBy,
    historyControls,
  }: {
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    ariaLabelledBy: string;
    historyControls?: { label: string };
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      readOnly={readOnly}
      aria-labelledby={ariaLabelledBy}
      data-history-controls={historyControls?.label}
    />
  ),
}));

const history = vi.hoisted(() => ({
  recordSuccess: vi.fn(async () => undefined),
}));
vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: history.recordSuccess,
    registerRestore: vi.fn(() => () => undefined),
  }),
}));

const regexExecutor: ToolExecutor<RegexRequest, RegexResponse> = {
  execute: async (input) => executeRegex(input),
};
const diffExecutor: ToolExecutor<TextDiffRequest, TextDiffResponse> = {
  execute: async (input) => executeTextDiff(input),
};
const formatExecutor: ToolExecutor<CodeFormatRequest, CodeFormatResponse> = {
  execute: async (input) => executeCodeFormat(input),
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.recordSuccess.mockClear();
});

describe("milestone 6 text and code tools", () => {
  it("runs regex replacement and exposes named captures", async () => {
    const user = userEvent.setup();
    render(<RegexTester locale="en" executor={regexExecutor} />);
    const flags = screen.getByRole("group", { name: "Regex flags" });
    const flagControls = within(flags);
    const globalFlag = flagControls.getByRole("button", { name: "g" });
    const insensitiveFlag = flagControls.getByRole("button", { name: "i" });
    const multilineFlag = flagControls.getByRole("button", { name: "m" });
    expect(screen.getByLabelText("Test text")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(globalFlag).toHaveAttribute("aria-pressed", "true");
    expect(insensitiveFlag).toHaveAttribute("aria-pressed", "true");
    expect(multilineFlag).toHaveAttribute("aria-pressed", "false");
    await user.click(insensitiveFlag);
    expect(insensitiveFlag).toHaveAttribute("aria-pressed", "false");
    multilineFlag.focus();
    await user.keyboard("{Enter}");
    expect(multilineFlag).toHaveAttribute("aria-pressed", "true");
    await user.clear(screen.getByLabelText("Test text"));
    await user.type(screen.getByLabelText("Test text"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Run regex" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Replacement preview")).toHaveValue(
        "ada at example.com",
      ),
    );
    expect(screen.getByText(/user="ada"/)).toBeVisible();
  });

  it("keeps an unedited regex text import out of history", async () => {
    const user = userEvent.setup();
    render(<RegexTester locale="en" executor={regexExecutor} />);
    const file = new File(["ada@example.com"], "private.log", {
      type: "text/plain",
    });
    await user.upload(screen.getByLabelText("Upload text file"), file);
    const dialog = screen.getByRole("dialog", {
      name: "Replace “Test text”?",
    });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Test text")).toHaveValue(
      "Contact ada@example.com or linus@example.org.\nOrder: IT-2026-1042",
    );
    await user.upload(screen.getByLabelText("Upload text file"), file);
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await user.click(screen.getByRole("button", { name: "Run regex" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Replacement preview")).toHaveValue(
        "ada at example.com",
      ),
    );
    expect(history.recordSuccess).not.toHaveBeenCalled();
  });

  it("compares, swaps, and exports exact text differences", async () => {
    const user = userEvent.setup();
    render(<TextDiffTool locale="en" executor={diffExecutor} />);
    await user.click(screen.getByRole("button", { name: "Compare" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Copy patch" })).toBeEnabled(),
    );
    expect(screen.getByLabelText("Diff result")).toHaveTextContent(
      "export { greet }",
    );
    const original = screen.getByLabelText("Original");
    const changed = screen.getByLabelText("Changed");
    expect(original).toHaveAttribute("data-history-controls", "Edit history");
    expect(changed).toHaveAttribute("data-history-controls", "Edit history");
    const before = (original as HTMLTextAreaElement).value;
    await user.click(screen.getByRole("button", { name: "Swap" }));
    expect(changed).toHaveValue(before);
  });

  it("infers JavaScript uploads and formats with practical options", async () => {
    const user = userEvent.setup();
    render(<CodeFormatter locale="en" executor={formatExecutor} />);
    const file = new File(['const message="hello"'], "sample.jsx", {
      type: "text/javascript",
    });
    await user.upload(screen.getByLabelText("Upload code file"), file);
    expect(
      screen.getByRole("dialog", { name: "Replace “Code input”?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(screen.getByRole("textbox", { name: /Input/u })).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Language")).toHaveTextContent(
      "JavaScript / JSX",
    );
    await user.click(screen.getByLabelText("Single quotes"));
    await user.click(screen.getByRole("button", { name: "Format" }));
    const output = screen.getByRole("textbox", { name: "Formatted output" });
    await waitFor(() =>
      expect(output).toHaveTextContent("const message = 'hello';"),
    );
    expect(history.recordSuccess).not.toHaveBeenCalled();
  });

  it("confirms the selected Text Diff field without changing its peer", async () => {
    const user = userEvent.setup();
    render(<TextDiffTool locale="en" executor={diffExecutor} />);
    const original = screen.getByLabelText("Original");
    const changed = screen.getByLabelText("Changed");
    const originalBefore = (original as HTMLTextAreaElement).value;
    const changedBefore = (changed as HTMLTextAreaElement).value;

    await user.upload(
      screen.getByLabelText("right upload"),
      new File(["replacement"], "changed.txt", { type: "text/plain" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Replace “Changed text”?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(changed).toHaveValue(changedBefore);

    await user.upload(
      screen.getByLabelText("right upload"),
      new File(["replacement"], "changed.txt", { type: "text/plain" }),
    );
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    expect(original).toHaveValue(originalBefore);
    expect(changed).toHaveValue("replacement");
  });
});
