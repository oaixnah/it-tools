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

const executor: ToolExecutor<TextToolRequest, TextToolResponse> = {
  execute: async (input) => executeTextTool(input),
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.recordSuccess.mockClear();
});

describe("local text tools", () => {
  it("updates case conversions in real time and copies the current result", async () => {
    const user = userEvent.setup();
    render(<TextCaseConverter locale="en" executor={executor} />);
    const titleCase = screen.getByRole("button", { name: "Title Case" });
    const camelCase = screen.getByRole("button", { name: "camelCase" });
    expect(screen.getByRole("group", { name: "Case format" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Input" })).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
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
    await user.upload(screen.getByLabelText("Upload text file"), file);
    expect(
      screen.getByRole("dialog", { name: "Replace “Input”?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Input" }).value,
    ).toContain("IT Tools");
    await user.upload(screen.getByLabelText("Upload text file"), file);
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await waitFor(() =>
      expect(
        screen.getByText("UTF-8 bytes").nextElementSibling,
      ).toHaveTextContent(
        String(new TextEncoder().encode("e\u0301 😀\nhello").byteLength),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(downloadName).toBe("text-statistics.txt");
    expect(history.recordSuccess).not.toHaveBeenCalled();
  });

  it("shows strict UTF-8 file errors beside the shared text input", async () => {
    const user = userEvent.setup();
    render(<TextCaseConverter locale="en" executor={executor} />);
    await user.upload(
      screen.getByLabelText("Upload text file"),
      new File([new Uint8Array([0xc3, 0x28])], "invalid.txt", {
        type: "text/plain",
      }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The file is not valid UTF-8 text.",
    );
    expect(
      screen.queryByRole("dialog", { name: "Replace “Input”?" }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["case", TextCaseConverter],
    ["lines", LineProcessor],
    ["statistics", TextStatisticsTool],
  ] as const)(
    "keeps an unedited %s file import out of history",
    async (_, Tool) => {
      const user = userEvent.setup();
      render(<Tool locale="en" executor={executor} />);
      const picker = screen.getByLabelText("Upload text file");
      expect(picker).toHaveAttribute("accept", expect.stringContaining(".log"));
      await user.upload(
        picker,
        new File(["imported private text"], "private.log", {
          type: "text/plain",
        }),
      );
      await user.click(screen.getByRole("button", { name: "Replace field" }));
      await waitFor(() =>
        expect(screen.getByRole("textbox", { name: "Input" })).toHaveValue(
          "imported private text",
        ),
      );
      const copy = screen.queryByRole("button", { name: "Copy" });
      const download = screen.queryByRole("button", { name: "Download" });
      await user.click(copy ?? download!);
      expect(history.recordSuccess).not.toHaveBeenCalled();
    },
  );
});
