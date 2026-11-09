import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { transformDataDiff } from "@/lib/tools/data-diff/transform";
import type {
  DataDiffInput,
  DataDiffOutput,
} from "@/lib/tools/data-diff/types";
import type { ToolExecutionResult, ToolExecutor } from "@/lib/tools/types";
import { DataDiffTool } from "./data-diff-tool";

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

const dictionary = getDictionary("en");

function createExecutor(): ToolExecutor<DataDiffInput, DataDiffOutput> {
  return { execute: vi.fn(async (input) => transformDataDiff(input)) };
}

function renderTool(executor = createExecutor()) {
  return render(
    <DataDiffTool
      locale="en"
      copy={dictionary.dataDiff}
      formatNames={dictionary.formats}
      executor={executor}
    />,
  );
}

function restoreClipboardMock() {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: clipboardWrite },
  });
}

describe("DataDiffTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clipboardWrite.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:diff"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
  });

  it("exposes session edit history on inputs but not read-only results", async () => {
    const user = userEvent.setup();
    renderTool();
    for (const label of ["Left input", "Right input"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute(
        "data-history-controls",
        "Edit history",
      );
    }

    await user.click(screen.getByRole("button", { name: "Apply patch mode" }));
    for (const label of ["Base document", "JSON Patch"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute(
        "data-history-controls",
        "Edit history",
      );
    }
    expect(screen.getByLabelText("Result")).not.toHaveAttribute(
      "data-history-controls",
    );
  });

  it("requires both inputs for compare and patch execution", async () => {
    const user = userEvent.setup();
    renderTool();
    const compare = screen.getByRole("button", { name: "Compare data" });

    expect(compare).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Left input"), {
      target: { value: "{}" },
    });
    expect(compare).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Right input"), {
      target: { value: "{}" },
    });
    expect(compare).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Apply patch mode" }));
    const apply = screen.getByRole("button", { name: "Apply patch" });
    expect(apply).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Base document"), {
      target: { value: "{}" },
    });
    expect(apply).toBeDisabled();
    fireEvent.change(screen.getByLabelText("JSON Patch"), {
      target: { value: "[]" },
    });
    expect(apply).toBeEnabled();
  });

  it("compares examples, switches result views, copies, and downloads patches", async () => {
    const user = userEvent.setup();
    restoreClipboardMock();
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

    await user.click(screen.getByRole("button", { name: "Example" }));
    expect(
      (screen.getByLabelText("Left input") as HTMLTextAreaElement).value,
    ).toContain('"enabled": false');
    expect(
      (screen.getByLabelText("Right input") as HTMLTextAreaElement).value,
    ).toContain("enabled: true");
    await user.click(screen.getByRole("button", { name: "Compare data" }));

    expect(await screen.findByText("/app/enabled")).toBeVisible();
    expect(screen.getByText("Changed")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Structure diff/ }));
    expect(screen.getByText("/app/features/2")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /JSON Patch/ }));
    const patchOutput = screen.getByRole("textbox", { name: "JSON Patch" });
    expect((patchOutput as HTMLTextAreaElement).value).toContain(
      '"op": "replace"',
    );

    await user.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() =>
      expect(clipboardWrite).toHaveBeenCalledWith(
        expect.stringContaining('"path": "/app/enabled"'),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(downloadName).toBe("data.patch.json");
    expect(clickSpy).toHaveBeenCalledOnce();
  });

  it("swaps formats and clears stale comparison results on edits", async () => {
    const user = userEvent.setup();
    restoreClipboardMock();
    renderTool();
    const left = screen.getByLabelText("Left input");
    const right = screen.getByLabelText("Right input");
    fireEvent.change(left, { target: { value: '{"name":"left"}' } });
    fireEvent.change(right, { target: { value: "name: right\n" } });
    await user.click(screen.getByRole("button", { name: "Compare data" }));
    expect(await screen.findByText("/name")).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "Swap left and right inputs" }),
    );
    expect(left).toHaveValue("name: right\n");
    expect(right).toHaveValue('{"name":"left"}');
    expect(screen.queryByText("/name")).not.toBeInTheDocument();
    expect(document.querySelector("#data-diff-left-format")).toHaveTextContent(
      "YAML",
    );

    fireEvent.change(left, { target: { value: "name: next\n" } });
    expect(screen.queryByText("/name")).not.toBeInTheDocument();
  });

  it("applies a patch while preserving YAML and supports result actions", async () => {
    const user = userEvent.setup();
    restoreClipboardMock();
    renderTool();
    await user.click(screen.getByRole("button", { name: "Apply patch mode" }));
    await user.click(screen.getByRole("button", { name: "Example" }));
    await user.click(screen.getByRole("button", { name: "Apply patch" }));

    const output = await screen.findByRole("textbox", { name: "Result" });
    expect(output).toHaveValue(
      'app:\n  enabled: true\n  name: IT Tools\n  version: "1.0"\n',
    );
    expect(output).toHaveAttribute("data-language", "yaml");
    await user.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() =>
      expect(clipboardWrite).toHaveBeenCalledWith(
        expect.stringContaining("version"),
      ),
    );
  });

  it("reports the failing input side and invalid patch errors", async () => {
    const user = userEvent.setup();
    renderTool();
    fireEvent.change(screen.getByLabelText("Left input"), {
      target: { value: "{}" },
    });
    fireEvent.change(screen.getByLabelText("Right input"), {
      target: { value: "broken: [" },
    });
    await user.click(screen.getByRole("button", { name: "Compare data" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Right input: Invalid input format/,
    );

    await user.click(screen.getByRole("button", { name: "Apply patch mode" }));
    fireEvent.change(screen.getByLabelText("Base document"), {
      target: { value: "{}" },
    });
    fireEvent.change(screen.getByLabelText("JSON Patch"), {
      target: { value: "{}" },
    });
    await user.click(screen.getByRole("button", { name: "Apply patch" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /JSON Patch: Invalid JSON Patch/,
    );
  });

  it("cancels an active worker execution", async () => {
    let signal: AbortSignal | undefined;
    let resolveExecution:
      ((value: ToolExecutionResult<DataDiffOutput>) => void) | undefined;
    const executor: ToolExecutor<DataDiffInput, DataDiffOutput> = {
      execute: vi.fn(
        (_input, options): Promise<ToolExecutionResult<DataDiffOutput>> =>
          new Promise<ToolExecutionResult<DataDiffOutput>>((resolve) => {
            signal = options?.signal;
            resolveExecution = resolve;
          }),
      ),
    };
    const user = userEvent.setup();
    renderTool(executor);
    fireEvent.change(screen.getByLabelText("Left input"), {
      target: { value: "{}" },
    });
    fireEvent.change(screen.getByLabelText("Right input"), {
      target: { value: "{}" },
    });
    await user.click(screen.getByRole("button", { name: "Compare data" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(signal?.aborted).toBe(true);
    resolveExecution?.({
      ok: false,
      error: { code: "CANCELLED", message: "cancelled" },
    });
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Processing cancelled/,
      ),
    );
  });
});
