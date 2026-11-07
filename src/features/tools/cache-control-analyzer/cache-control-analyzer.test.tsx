import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CacheControlAnalyzer } from "./cache-control-analyzer";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/components/ui/code-editor", () => ({
  CodeEditor: ({
    value,
    onChange,
    ariaLabelledBy,
    historyControls,
    placeholder,
  }: {
    value: string;
    onChange?: (value: string) => void;
    ariaLabelledBy: string;
    historyControls?: { label: string };
    placeholder?: string;
  }) => (
    <textarea
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-labelledby={ariaLabelledBy}
      data-history-controls={historyControls?.label}
      placeholder={placeholder}
    />
  ),
}));

describe("CacheControlAnalyzer", () => {
  it("compares private and shared freshness", () => {
    render(<CacheControlAnalyzer locale="en" />);
    expect(
      screen.getByLabelText("HTTP fields containing Cache-Control"),
    ).toHaveAttribute("data-history-controls", "Edit history");
    fireEvent.change(
      screen.getByLabelText("HTTP fields containing Cache-Control"),
      {
        target: {
          value: "Cache-Control: public, max-age=60, s-maxage=120",
        },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getByText("60 seconds")).toBeInTheDocument();
    expect(screen.getByText("120 seconds")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy report" })).toBeEnabled();
  });

  it("loads a localized sample and clears it", () => {
    render(<CacheControlAnalyzer locale="zh" />);
    fireEvent.click(screen.getByRole("button", { name: "载入示例" }));
    expect(
      (
        screen.getByLabelText(
          "包含 Cache-Control 的 HTTP 字段",
        ) as HTMLTextAreaElement
      ).value,
    ).toContain("must-revalidate");
    fireEvent.click(screen.getByRole("button", { name: "清空" }));
    expect(
      screen.getByLabelText("包含 Cache-Control 的 HTTP 字段"),
    ).toHaveValue("");
  });
});
