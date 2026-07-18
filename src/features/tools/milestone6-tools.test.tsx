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
    Object.defineProperty(file, "text", {
      value: async () => 'const message="hello"',
    });
    await user.upload(screen.getByLabelText("Upload code file"), file);
    expect(screen.getByLabelText("Language")).toHaveTextContent(
      "JavaScript / JSX",
    );
    await user.click(screen.getByLabelText("Single quotes"));
    await user.click(screen.getByRole("button", { name: "Format" }));
    const output = screen.getByRole("textbox", { name: "Formatted output" });
    await waitFor(() =>
      expect(output).toHaveTextContent("const message = 'hello';"),
    );
  });
});
