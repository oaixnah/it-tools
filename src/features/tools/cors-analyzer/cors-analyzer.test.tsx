import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CorsAnalyzer } from "./cors-analyzer";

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

describe("CorsAnalyzer", () => {
  it("loads and evaluates the credentialed preflight sample", () => {
    render(<CorsAnalyzer locale="en" />);
    expect(screen.getByLabelText("Response CORS fields")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Request fields (optional)")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Request origin")).not.toHaveAttribute(
      "data-history-controls",
    );
    fireEvent.click(screen.getByRole("button", { name: "Load sample" }));
    fireEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(
      screen.getByText("The modeled CORS checks allow script access."),
    ).toBeInTheDocument();
    expect(screen.getByText("content-type, x-request-id")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download report" }),
    ).toBeEnabled();
  });

  it("clears the localized form", () => {
    render(<CorsAnalyzer locale="zh" />);
    fireEvent.click(screen.getByRole("button", { name: "载入示例" }));
    expect(screen.getByLabelText("请求源")).toHaveValue(
      "https://app.example.com",
    );
    fireEvent.click(screen.getByRole("button", { name: "清空" }));
    expect(screen.getByLabelText("请求源")).toHaveValue("");
  });
});
