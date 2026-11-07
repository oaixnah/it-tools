import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DataStructureGenerator } from "./data-structure-generator/data-structure-generator";
import { JsonSchemaMockTool } from "./json-schema-mock/json-schema-mock-tool";
import { QueryTransformLab } from "./query-transform-lab/query-transform-lab";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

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

describe("execution input state", () => {
  it("uses mode-specific required inputs for Schema operations", async () => {
    const user = userEvent.setup();
    render(<JsonSchemaMockTool locale="en" />);
    const run = screen.getByRole("button", { name: "Run" });

    expect(run).toBeDisabled();
    fireEvent.change(screen.getByLabelText("JSON Schema"), {
      target: { value: "{}" },
    });
    expect(run).toBeDisabled();
    fireEvent.change(screen.getByLabelText("JSON data"), {
      target: { value: "{}" },
    });
    expect(run).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Generate schema" }));
    expect(run).toBeDisabled();
    fireEvent.change(screen.getByLabelText("JSON sample"), {
      target: { value: "{}" },
    });
    expect(run).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Generate mock" }));
    expect(run).toBeEnabled();
    fireEvent.change(screen.getByLabelText("JSON Schema"), {
      target: { value: " " },
    });
    expect(run).toBeDisabled();
  });

  it("requires both source and expression in the query lab", () => {
    render(<QueryTransformLab locale="en" />);
    const run = screen.getByRole("button", { name: "Run" });
    const source = screen.getByLabelText("Input");
    const expression = screen.getByLabelText("Expression / stylesheet");

    expect(run).toBeEnabled();
    fireEvent.change(source, { target: { value: "" } });
    expect(run).toBeDisabled();
    fireEvent.change(source, { target: { value: "{}" } });
    expect(run).toBeEnabled();
    fireEvent.change(expression, { target: { value: "  " } });
    expect(run).toBeDisabled();
  });

  it("requires source content and a root name for code generation", () => {
    render(<DataStructureGenerator locale="en" />);
    const generate = screen.getByRole("button", { name: "Generate" });
    const source = screen.getByLabelText("Input · JSON");
    const rootName = screen.getByLabelText("Root type");

    expect(generate).toBeEnabled();
    fireEvent.change(rootName, { target: { value: "" } });
    expect(generate).toBeDisabled();
    fireEvent.change(rootName, { target: { value: "Root" } });
    expect(generate).toBeEnabled();
    fireEvent.change(source, { target: { value: " \n" } });
    expect(generate).toBeDisabled();
  });

  it("exposes session edit history only on editable advanced data inputs", () => {
    const { unmount } = render(<JsonSchemaMockTool locale="en" />);
    expect(screen.getByLabelText("JSON Schema")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("JSON data")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Output")).not.toHaveAttribute(
      "data-history-controls",
    );

    unmount();
    render(<QueryTransformLab locale="en" />);
    expect(screen.getByLabelText("Input")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Expression / stylesheet")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Output")).not.toHaveAttribute(
      "data-history-controls",
    );

    unmount();
    render(<DataStructureGenerator locale="en" />);
    expect(screen.getByLabelText("Input · JSON")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(
      screen.getByLabelText("Model code · TypeScript"),
    ).not.toHaveAttribute("data-history-controls");
  });
});
