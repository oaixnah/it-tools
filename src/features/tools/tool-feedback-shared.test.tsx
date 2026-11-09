import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  ToolErrorAlert,
  ToolResultCard,
  ToolResultEmpty,
} from "./tool-feedback-shared";

describe("ToolErrorAlert", () => {
  it("renders a plain destructive alert by default", () => {
    render(<ToolErrorAlert>Invalid input</ToolErrorAlert>);

    const alert = screen.getByRole("alert");
    expect(alert.tagName).toBe("P");
    expect(alert).toHaveClass("text-destructive", "text-sm");
    expect(alert).toHaveTextContent("Invalid input");
  });

  it("supports compact, inline, banner, block, and strip variants", () => {
    const { rerender } = render(
      <ToolErrorAlert variant="compact">Compact</ToolErrorAlert>,
    );
    expect(screen.getByRole("alert")).toHaveClass(
      "text-destructive",
      "text-xs",
    );

    rerender(<ToolErrorAlert variant="inline">Inline</ToolErrorAlert>);
    expect(screen.getByRole("alert")).toHaveClass(
      "border-b",
      "px-3",
      "py-2",
      "text-xs",
    );

    rerender(<ToolErrorAlert variant="banner">Banner</ToolErrorAlert>);
    expect(screen.getByRole("alert")).toHaveClass(
      "bg-destructive/5",
      "rounded-md",
      "border",
      "p-3",
    );

    rerender(<ToolErrorAlert variant="block">Block</ToolErrorAlert>);
    expect(screen.getByRole("alert")).toHaveClass(
      "bg-destructive/10",
      "text-sm",
    );

    rerender(<ToolErrorAlert variant="strip">Strip</ToolErrorAlert>);
    expect(screen.getByRole("alert")).toHaveClass("border-t", "text-sm");
  });

  it("merges caller classes and supports a div container", () => {
    render(
      <ToolErrorAlert as="div" variant="bare" className="absolute mt-3">
        Overlay
      </ToolErrorAlert>,
    );

    const alert = screen.getByRole("alert");
    expect(alert.tagName).toBe("DIV");
    expect(alert).toHaveClass("text-destructive", "absolute", "mt-3");
  });

  it("renders nothing for empty content", () => {
    const { container } = render(<ToolErrorAlert>{""}</ToolErrorAlert>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("ToolResultCard", () => {
  it("renders an announced result card", () => {
    render(
      <ToolResultCard
        title="Result"
        description="Processed locally"
        contentClassName="space-y-4"
      >
        <p>Payload</p>
      </ToolResultCard>,
    );

    expect(screen.getByText("Result")).toBeInTheDocument();
    expect(screen.getByText("Processed locally")).toBeInTheDocument();
    expect(screen.getByText("Payload").parentElement).toHaveClass("space-y-4");
    expect(screen.getByText("Result").closest("[aria-live]")).toHaveAttribute(
      "aria-live",
      "polite",
    );
  });

  it("renders optional header extras next to the title", () => {
    render(
      <ToolResultCard
        title="Result"
        description="Processed locally"
        headerExtra={<span>Badge</span>}
      >
        <p>Payload</p>
      </ToolResultCard>,
    );

    expect(screen.getByText("Result").parentElement).toHaveClass(
      "flex",
      "flex-wrap",
      "items-center",
    );
    expect(screen.getByText("Badge")).toBeInTheDocument();
  });
});

describe("ToolResultEmpty", () => {
  it("renders the shared empty state and merges size overrides", () => {
    render(
      <ToolResultEmpty className="min-h-56">
        <svg data-testid="empty-icon" />
        <span>No result</span>
      </ToolResultEmpty>,
    );

    expect(screen.getByTestId("empty-icon")).toBeInTheDocument();
    expect(screen.getByText("No result").parentElement).toHaveClass(
      "min-h-56",
      "items-center",
      "justify-center",
    );
  });
});
