import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HttpHeaderAnalyzer } from "./http-header-analyzer";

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

describe("HttpHeaderAnalyzer", () => {
  it("analyzes fields, hides secrets, and exposes a redacted report", () => {
    render(<HttpHeaderAnalyzer locale="en" />);
    expect(screen.getByLabelText("HTTP field section")).toHaveAttribute(
      "data-history-controls",
      "Edit history",
    );
    expect(screen.getByLabelText("Request URL (optional)")).not.toHaveAttribute(
      "data-history-controls",
    );
    fireEvent.change(screen.getByLabelText("HTTP field section"), {
      target: {
        value:
          "HTTP/1.1 200 OK\nAuthorization: Bearer secret\nSet-Cookie: sid=secret; Path=/; Secure",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analyze" }));
    expect(screen.getAllByText("[hidden]")).toHaveLength(2);
    expect(screen.getByText("sid")).toBeInTheDocument();
    expect(screen.queryByText("Bearer secret")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy redacted report" }),
    ).toBeInTheDocument();
  });

  it("localizes validation and supports sample/clear", () => {
    render(<HttpHeaderAnalyzer locale="zh" />);
    fireEvent.click(screen.getByRole("button", { name: "载入示例" }));
    expect(
      (screen.getByLabelText("HTTP 字段段") as HTMLTextAreaElement).value,
    ).toContain("Set-Cookie");
    fireEvent.click(screen.getByRole("button", { name: "清空" }));
    expect(screen.getByLabelText("HTTP 字段段")).toHaveValue("");
  });
});
