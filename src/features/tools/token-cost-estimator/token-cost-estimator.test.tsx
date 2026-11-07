import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TokenCostEstimator } from "./token-cost-estimator";

const hooks = vi.hoisted(() => ({
  copyText: vi.fn(async () => undefined),
  downloadText: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess },
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
});

describe("TokenCostEstimator", () => {
  it("compares all models in a focusable result", async () => {
    const user = userEvent.setup();
    render(<TokenCostEstimator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Estimate cost" }));

    const region = screen.getByRole("region", { name: "Cost estimates" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(screen.getByText("GPT-5.6 Sol")).toBeVisible();
    expect(screen.getByText("GPT-5.6 Terra")).toBeVisible();
    expect(screen.getByText("GPT-5.6 Luna")).toBeVisible();
    expect(screen.getByText("USD 0.58125000")).toBeVisible();
  });

  it("shows the exclusive long-context boundary", async () => {
    const user = userEvent.setup();
    render(<TokenCostEstimator locale="en" />);

    await user.clear(screen.getByLabelText("Uncached input tokens"));
    await user.type(screen.getByLabelText("Uncached input tokens"), "272001");
    await user.clear(screen.getByLabelText("Cached-read tokens"));
    await user.type(screen.getByLabelText("Cached-read tokens"), "0");
    await user.clear(screen.getByLabelText("Cache-write tokens"));
    await user.type(screen.getByLabelText("Cache-write tokens"), "0");
    await user.clear(screen.getByLabelText("Output tokens"));
    await user.type(screen.getByLabelText("Output tokens"), "1000");
    await user.click(screen.getByRole("button", { name: "Estimate cost" }));

    expect(screen.getAllByText("Long-context rate")).toHaveLength(3);
  });

  it("exports fixed-name JSON and CSV reports", async () => {
    const user = userEvent.setup();
    render(<TokenCostEstimator locale="en" />);

    await user.click(screen.getByRole("button", { name: "Estimate cost" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));
    await user.click(screen.getByRole("button", { name: "Copy CSV" }));
    await user.click(screen.getByRole("button", { name: "Download CSV" }));

    expect(hooks.copyText).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('"businessContentIncluded": false'),
      "en",
    );
    expect(hooks.copyText).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("model_id,model_label,catalog_as_of"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      "token-cost-estimate.json",
      "application/json;charset=utf-8",
    );
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      "token-cost-estimate.csv",
      "text/csv;charset=utf-8",
    );
  });

  it("localizes invalid counts and clears every input", async () => {
    const user = userEvent.setup();
    render(<TokenCostEstimator locale="zh" />);

    await user.clear(screen.getByLabelText("输出 Token"));
    await user.type(screen.getByLabelText("输出 Token"), "-1");
    await user.click(screen.getByRole("button", { name: "估算成本" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Token 数必须是非负安全整数",
    );

    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(screen.getByLabelText("非缓存输入 Token")).toHaveValue("");
    expect(screen.getByLabelText("缓存读取 Token")).toHaveValue("");
    expect(screen.getByLabelText("缓存写入 Token")).toHaveValue("");
    expect(screen.getByLabelText("输出 Token")).toHaveValue("");
  });
});
