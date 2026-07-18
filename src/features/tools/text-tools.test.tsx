import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LineProcessor } from "./line-processor/line-processor";
import { TextCaseConverter } from "./text-case-converter/text-case-converter";
import { TextStatisticsTool } from "./text-statistics/text-statistics";
import { executeTextTool } from "@/lib/tools/text/transform";
import type { ToolExecutor } from "@/lib/tools/types";
import type { TextToolRequest, TextToolResponse } from "@/lib/tools/text/types";
import { chooseSelectOption } from "@/test/select";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const executor: ToolExecutor<TextToolRequest, TextToolResponse> = {
  execute: async (input) => executeTextTool(input),
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("local text tools", () => {
  it("updates case conversions in real time and copies the current result", async () => {
    const user = userEvent.setup();
    render(<TextCaseConverter locale="en" executor={executor} />);
    const titleCase = screen.getByRole("button", { name: "Title Case" });
    const camelCase = screen.getByRole("button", { name: "camelCase" });
    expect(screen.getByRole("group", { name: "Case format" })).toBeVisible();
    expect(titleCase).toHaveAttribute("aria-pressed", "true");
    expect(camelCase).toHaveAttribute("aria-pressed", "false");
    const input = screen.getByRole("textbox", { name: "Input" });
    await user.clear(input);
    await user.type(input, "hello HTTPServer");
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Title Case" })).toHaveValue(
        "Hello Httpserver",
      ),
    );
    await user.click(camelCase);
    expect(titleCase).toHaveAttribute("aria-pressed", "false");
    expect(camelCase).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "camelCase" })).toHaveValue(
        "helloHttpServer",
      ),
    );
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await navigator.clipboard.readText()).toBe("helloHttpServer");
  });

  it("switches line operations and validates contextual inputs", async () => {
    const user = userEvent.setup();
    render(<LineProcessor locale="en" executor={executor} />);
    await chooseSelectOption(user, "Operation", "Remove duplicates");
    await waitFor(() =>
      expect(
        screen.getByRole("textbox", { name: "Remove duplicates" }),
      ).toHaveValue("line10\nline2\nAda\nLinus\n\nline1\n"),
    );
    await chooseSelectOption(user, "Operation", "Filter lines");
    await user.clear(screen.getByLabelText("Filter text"));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Filter text is required",
      ),
    );
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
  });

  it("analyzes Unicode text, uploads text, and downloads a report", async () => {
    const user = userEvent.setup();
    let downloadName = "";
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:text"),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<TextStatisticsTool locale="en" executor={executor} />);
    const file = new File(["e\u0301 😀\nhello"], "sample.txt", {
      type: "text/plain",
    });
    Object.defineProperty(file, "text", {
      value: async () => "e\u0301 😀\nhello",
    });
    await user.upload(screen.getByLabelText("Upload text file"), file);
    await waitFor(() =>
      expect(
        screen.getByText("UTF-8 bytes").nextElementSibling,
      ).toHaveTextContent(
        String(new TextEncoder().encode("e\u0301 😀\nhello").byteLength),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(downloadName).toBe("text-statistics.txt");
  });
});
