import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { Input } from "./input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import { Textarea } from "./textarea";

describe("shared form control sizes", () => {
  it("keeps buttons, inputs, and select triggers on the same responsive scale", () => {
    render(
      <>
        <Button size="sm">Run</Button>
        <Input aria-label="Default input" />
        <Input aria-label="Small input" controlSize="sm" />
        <Input aria-label="Large input" controlSize="lg" />
        <Textarea aria-label="Multiline input" />
        <Checkbox aria-label="Shared checkbox" />
        <Select defaultValue="one">
          <SelectTrigger aria-label="Small select" controlSize="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="one">One</SelectItem>
          </SelectContent>
        </Select>
      </>,
    );

    expect(screen.getByRole("button", { name: "Run" })).toHaveClass(
      "h-10",
      "sm:h-7",
    );
    expect(screen.getByLabelText("Default input")).toHaveClass(
      "h-10",
      "sm:h-8",
    );
    expect(screen.getByLabelText("Small input")).toHaveClass("h-10", "sm:h-7");
    expect(screen.getByLabelText("Large input")).toHaveClass("h-10", "sm:h-9");
    expect(screen.getByLabelText("Small select")).toHaveClass("h-10", "sm:h-7");
    expect(screen.getByLabelText("Multiline input")).toHaveAttribute(
      "data-slot",
      "textarea",
    );
    expect(screen.getByLabelText("Shared checkbox")).toHaveAttribute(
      "data-slot",
      "checkbox",
    );

    for (const control of [
      screen.getByRole("button", { name: "Run" }),
      screen.getByLabelText("Default input"),
      screen.getByLabelText("Small select"),
      screen.getByLabelText("Multiline input"),
      screen.getByLabelText("Shared checkbox"),
    ]) {
      expect(control).toHaveClass("rounded-md");
    }
  });

  it("preserves native number input attributes while exposing stable slots", () => {
    render(
      <Input
        aria-label="Quantity"
        controlSize="sm"
        type="number"
        size={4}
        min={1}
        max={10}
        step={2}
      />,
    );

    const input = screen.getByLabelText("Quantity");
    expect(input).toHaveAttribute("data-slot", "input");
    expect(input).toHaveAttribute("data-control-size", "sm");
    expect(input).toHaveAttribute("type", "number");
    expect(input).toHaveAttribute("size", "4");
    expect(input).toHaveAttribute("min", "1");
    expect(input).toHaveAttribute("max", "10");
    expect(input).toHaveAttribute("step", "2");
  });

  it("supports checked, indeterminate, disabled, and keyboard states", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Checkbox aria-label="Toggle option" defaultChecked={false} />,
    );
    const checkbox = screen.getByRole("checkbox", { name: "Toggle option" });

    expect(checkbox).toHaveAttribute("aria-checked", "false");
    await user.click(checkbox);
    expect(checkbox).toHaveAttribute("aria-checked", "true");
    checkbox.focus();
    await user.keyboard(" ");
    expect(checkbox).toHaveAttribute("aria-checked", "false");

    render(
      <label>
        <Checkbox aria-label="Label option" defaultChecked={false} />
        <span>Visible label</span>
      </label>,
    );
    const labelCheckbox = screen.getByRole("checkbox", {
      name: "Label option",
    });
    await user.click(screen.getByText("Visible label"));
    expect(labelCheckbox).toHaveAttribute("aria-checked", "true");

    rerender(<Checkbox aria-label="Toggle option" checked="indeterminate" />);
    expect(checkbox).toHaveAttribute("aria-checked", "mixed");
    expect(checkbox).toHaveAttribute("data-state", "indeterminate");

    rerender(
      <Checkbox aria-label="Toggle option" defaultChecked={false} disabled />,
    );
    expect(checkbox).toBeDisabled();
    await user.click(checkbox);
    expect(checkbox).toHaveAttribute("aria-checked", "false");
  });
});
