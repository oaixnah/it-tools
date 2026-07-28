import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CorsAnalyzer } from "./cors-analyzer";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

describe("CorsAnalyzer", () => {
  it("loads and evaluates the credentialed preflight sample", () => {
    render(<CorsAnalyzer locale="en" />);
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
