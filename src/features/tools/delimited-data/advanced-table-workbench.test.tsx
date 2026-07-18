import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { executeTabularTask } from "@/lib/tools/tabular/transform";
import { chooseSelectOption } from "@/test/select";
import { AdvancedTableWorkbench } from "./advanced-table-workbench";

const { execute, clipboardWrite } = vi.hoisted(() => ({
  execute: vi.fn(),
  clipboardWrite: vi.fn(),
}));

vi.mock("./advanced-worker-executor", () => ({
  advancedTableWorkerExecutor: { execute },
}));

vi.mock("@/features/tools/workspace-fields", () => ({
  WorkspaceCodeEditor: ({
    value,
    onChange,
    readOnly,
    languageName,
  }: {
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    languageName: string;
  }) => (
    <textarea
      aria-label={`editor-${languageName}`}
      value={value}
      readOnly={readOnly}
      onChange={(event) => onChange?.(event.target.value)}
    />
  ),
  WorkspaceTextarea: (props: React.ComponentProps<"textarea">) => (
    <textarea {...props} />
  ),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const dictionary = getDictionary("en");

describe("AdvancedTableWorkbench", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    execute.mockImplementation(async (task) => executeTabularTask(task));
    clipboardWrite.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardWrite },
    });
  });

  it("parses, transforms, exports, merges, and splits tabular text", async () => {
    const user = userEvent.setup();
    render(
      <AdvancedTableWorkbench
        initialFormat="csv"
        locale="en"
        onBack={vi.fn()}
        formatNames={dictionary.formats}
      />,
    );

    fireEvent.change(screen.getByLabelText("editor-csv"), {
      target: { value: "name,count\nAda,2\nLinus,3\nAda,2" },
    });
    await user.click(screen.getByRole("button", { name: "Parse" }));
    expect(await screen.findByRole("table")).toHaveTextContent("Ada");

    await user.type(screen.getByLabelText("Rename"), "person");
    await chooseSelectOption(user, "Type", "string");
    await user.click(screen.getByRole("button", { name: "Apply transform" }));
    await waitFor(() =>
      expect(screen.getByRole("table")).toHaveTextContent("person"),
    );

    await user.click(
      screen.getByRole("button", { name: "Deduplicate by column" }),
    );
    await waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "deduplicate" }),
        expect.anything(),
      ),
    );
    await user.click(screen.getAllByRole("button", { name: "Export" })[0]);
    expect(await screen.findByText(/"person"/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Copy" }));

    await user.click(screen.getByRole("button", { name: "Merge" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Second source" }), {
      target: { value: "person,count\nGrace,4" },
    });
    await user.click(screen.getByRole("button", { name: "Append" }));
    expect(await screen.findByRole("table")).toHaveTextContent("Grace");

    await user.click(screen.getByRole("button", { name: "Split" }));
    fireEvent.change(screen.getByRole("spinbutton"), {
      target: { value: "1" },
    });
    await user.click(screen.getAllByRole("button", { name: "Split" })[1]);
    await waitFor(() =>
      expect(execute).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "split" }),
        expect.anything(),
      ),
    );
  });

  it("surfaces parse errors and returns to the basic viewer", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(
      <AdvancedTableWorkbench
        initialFormat="tsv"
        locale="en"
        onBack={onBack}
        formatNames={dictionary.formats}
      />,
    );
    fireEvent.change(screen.getByLabelText("editor-tsv"), {
      target: { value: "name\tcount\nAda" },
    });
    await user.click(screen.getByRole("button", { name: "Parse" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/cells/);
    await user.click(screen.getByRole("button", { name: "Basic viewer" }));
    expect(onBack).toHaveBeenCalled();
  });
});
