import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { JsonTree } from "./json-tree";

const copy = getDictionary("en").jsonFormatter;

describe("JsonTree", () => {
  it("renders typed primitive values and keeps nested containers collapsed", () => {
    render(
      <JsonTree
        copy={copy}
        value={{
          text: "line\nbreak",
          count: 2,
          enabled: true,
          missing: null,
          nested: { child: "hidden" },
        }}
      />,
    );

    expect(screen.getByLabelText("Tree")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Collapse Root" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText('"line\\nbreak"')).toBeVisible();
    expect(screen.getByText("2")).toBeVisible();
    expect(screen.getByText("true")).toBeVisible();
    expect(screen.getByText("null")).toBeVisible();
    expect(screen.queryByText('"hidden"')).toBeNull();
    expect(
      screen.getByRole("button", { name: 'Expand "nested"' }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("expands and collapses nested values with native keyboard controls", async () => {
    const user = userEvent.setup();
    render(<JsonTree copy={copy} value={{ nested: { child: "shown" } }} />);

    const nested = screen.getByRole("button", { name: 'Expand "nested"' });
    nested.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByText('"shown"')).toBeVisible();
    expect(nested).toHaveAttribute("aria-expanded", "true");

    await user.keyboard(" ");
    expect(screen.queryByText('"shown"')).toBeNull();
    expect(nested).toHaveAttribute("aria-expanded", "false");
  });

  it("reveals large containers in batches of 100", async () => {
    const user = userEvent.setup();
    render(
      <JsonTree
        copy={copy}
        value={Array.from({ length: 150 }, (_, index) => `row-${index}`)}
      />,
    );

    expect(screen.getByText("[99]")).toBeVisible();
    expect(screen.queryByText("[100]")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Show more (50)" }));
    expect(screen.getByText("[149]")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Show more/ })).toBeNull();
  });

  it("resets disclosure and batching state when the value changes", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <JsonTree copy={copy} value={{ nested: { old: true } }} />,
    );
    await user.click(screen.getByRole("button", { name: 'Expand "nested"' }));
    expect(screen.getByText('"old"')).toBeVisible();

    rerender(<JsonTree copy={copy} value={{ nested: { next: true } }} />);
    expect(screen.queryByText('"next"')).toBeNull();
    expect(
      screen.getByRole("button", { name: 'Expand "nested"' }),
    ).toHaveAttribute("aria-expanded", "false");
  });
});
