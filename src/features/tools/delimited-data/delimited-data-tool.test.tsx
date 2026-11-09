import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { dataFormatExamples } from "@/lib/tools/data-format/examples";
import { executeDelimited } from "@/lib/tools/delimited-data/transform";
import type {
  DelimitedWorkerInput,
  DelimitedWorkerOutput,
} from "@/lib/tools/delimited-data/types";
import type { ToolExecutionResult, ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import { DelimitedDataTool } from "./delimited-data-tool";

const { toastSuccess, toastError, clipboardWrite } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  clipboardWrite: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    readOnly,
    placeholder,
    ariaLabelledBy,
    languageName,
  }: {
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    placeholder?: string;
    ariaLabelledBy: string;
    languageName: string;
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      readOnly={readOnly}
      placeholder={placeholder}
      aria-labelledby={ariaLabelledBy}
      data-language={languageName}
    />
  ),
}));

const dictionary = getDictionary("en");

function createExecutor(): ToolExecutor<
  DelimitedWorkerInput,
  DelimitedWorkerOutput
> {
  return { execute: vi.fn(async (input) => executeDelimited(input)) };
}

function renderTool(
  executor: ToolExecutor<
    DelimitedWorkerInput,
    DelimitedWorkerOutput
  > = createExecutor(),
) {
  return render(
    <DelimitedDataTool
      locale="en"
      format="csv"
      copy={dictionary.csvViewer}
      formatNames={dictionary.formats}
      executor={executor}
    />,
  );
}

async function preview(text: string) {
  fireEvent.change(screen.getByLabelText(/Input/), {
    target: { value: text },
  });
  await userEvent.click(screen.getByRole("button", { name: "Preview" }));
  await screen.findByRole("table");
}

describe("DelimitedDataTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clipboardWrite.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:data"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
  });

  it("links preview availability to meaningful input", async () => {
    const user = userEvent.setup();
    renderTool();
    const input = screen.getByLabelText(/Input/);
    const previewButton = screen.getByRole("button", { name: "Preview" });

    expect(previewButton).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Full table workspace" }),
    ).toBeEnabled();

    fireEvent.change(input, { target: { value: "  \n" } });
    expect(previewButton).toBeDisabled();

    fireEvent.change(input, { target: { value: "name\nAda\n" } });
    expect(previewButton).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(previewButton).toBeDisabled();
  });

  it("uses the explicit locale rather than translated copy for UI language", () => {
    render(
      <DelimitedDataTool
        locale="zh"
        format="csv"
        copy={dictionary.csvViewer}
        formatNames={dictionary.formats}
        executor={createExecutor()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "完整表格工作台" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Full table workspace" }),
    ).not.toBeInTheDocument();
  });

  it("requires an explicit preview and invalidates results after input changes", async () => {
    const user = userEvent.setup();
    renderTool();
    const input = screen.getByLabelText(/Input/);

    fireEvent.change(input, { target: { value: "name,team\nAda,Tools\n" } });
    expect(screen.getByText(dictionary.csvViewer.noPreview)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Preview" }));
    expect(await screen.findByRole("table")).toBeVisible();
    expect(screen.getByRole("button", { name: "name" })).toBeVisible();

    await user.click(
      screen.getByRole("checkbox", { name: "First row is header" }),
    );
    expect(screen.queryByRole("table")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Preview" }));
    expect(
      await screen.findByRole("button", { name: "Column 1" }),
    ).toBeVisible();

    fireEvent.change(input, { target: { value: "one,two\n1,2\n" } });
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(dictionary.csvViewer.noPreview)).toBeVisible();
  });

  it("loads the example and clears stale output and errors", async () => {
    const user = userEvent.setup();
    renderTool();
    await preview("name,team\nAda,Tools\n");

    await user.click(screen.getByRole("button", { name: "Export JSON" }));
    expect(await screen.findByLabelText("Output")).not.toHaveValue("");

    await user.click(screen.getByRole("tab", { name: "Table" }));
    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: "name,team\nAda\n" },
    });
    await user.click(screen.getByRole("button", { name: "Preview" }));
    expect(await screen.findByRole("alert")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Example" }));
    expect(screen.getByLabelText(/Input/)).toHaveValue(dataFormatExamples.csv);
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Output" }));
    expect(screen.getByLabelText("Output")).toHaveValue("");
  });

  it("deduplicates, filters, and cycles stable column sorting", async () => {
    const user = userEvent.setup();
    renderTool();
    await preview("name,team\nZoe,Core\nAda,Tools\nAda,Tools\nLin,Core\n");

    await user.click(
      screen.getByRole("checkbox", { name: "Remove duplicate rows" }),
    );
    await waitFor(() => expect(screen.getByText("3 / 4 rows")).toBeVisible());

    await user.type(screen.getByRole("textbox", { name: "Filter" }), "core");
    await waitFor(() => expect(screen.getByText("2 / 4 rows")).toBeVisible());

    const nameHeader = screen.getByRole("button", { name: "name" });
    await user.click(nameHeader);
    await waitFor(() =>
      expect(nameHeader.closest("th")).toHaveAttribute(
        "aria-sort",
        "ascending",
      ),
    );
    await waitFor(() => {
      const rows = within(screen.getByRole("table")).getAllByRole("row");
      expect(rows[1]).toHaveTextContent("LinCore");
    });

    await user.click(nameHeader);
    await waitFor(() =>
      expect(nameHeader.closest("th")).toHaveAttribute(
        "aria-sort",
        "descending",
      ),
    );
    await waitFor(() => {
      const rows = within(screen.getByRole("table")).getAllByRole("row");
      expect(rows[1]).toHaveTextContent("ZoeCore");
    });

    await user.click(nameHeader);
    await waitFor(() =>
      expect(nameHeader.closest("th")).toHaveAttribute("aria-sort", "none"),
    );
  });

  it("paginates at 100 rows and exports the complete cleaned result", async () => {
    const user = userEvent.setup();
    renderTool();
    const rows = Array.from(
      { length: 101 },
      (_, index) => `row-${index + 1},value-${index + 1}`,
    );
    await preview(`name,value\n${rows.join("\n")}\n`);

    expect(screen.getByText("page 1 / 2")).toBeVisible();
    expect(screen.queryByText("row-101")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("row-101")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Export JSON" }));
    const output = await screen.findByLabelText("Output");
    expect((output as HTMLTextAreaElement).value).toContain('"name": "row-1"');
    expect((output as HTMLTextAreaElement).value).toContain(
      '"name": "row-101"',
    );
  });

  it("copies and downloads the selected export with its extension", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    let downloadName = "";
    vi.spyOn(HTMLAnchorElement.prototype, "download", "set").mockImplementation(
      (value) => {
        downloadName = value;
      },
    );
    renderTool();
    await preview("name,team\nAda,Tools\n");

    await chooseSelectOption(user, "Export format", "TSV");
    await user.click(screen.getByRole("button", { name: "Export TSV" }));
    const output = await screen.findByLabelText("Output");
    expect(output).toHaveValue("name\tteam\nAda\tTools\n");

    await user.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() =>
      expect(clipboardWrite).toHaveBeenCalledWith("name\tteam\nAda\tTools\n"),
    );
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(clickSpy).toHaveBeenCalled();
    expect(downloadName).toBe("formatted.tsv");
  });

  it("disables example loading while processing and cancels the request", async () => {
    const executor: ToolExecutor<DelimitedWorkerInput, DelimitedWorkerOutput> =
      {
        execute: vi.fn(
          (_input, options) =>
            new Promise<ToolExecutionResult<DelimitedWorkerOutput>>(
              (resolve) => {
                options?.signal?.addEventListener("abort", () => {
                  resolve({
                    ok: false,
                    error: { code: "CANCELLED", message: "cancelled" },
                  });
                });
              },
            ),
        ),
      };
    renderTool(executor);
    fireEvent.change(screen.getByLabelText(/Input/), {
      target: { value: "name\nAda\n" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));

    expect(screen.getByRole("button", { name: "Example" })).toBeDisabled();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      dictionary.csvViewer.cancelled,
    );
  });
});
