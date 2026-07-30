import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OpenAiDefinition } from "./openai-definition";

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

describe("OpenAiDefinition", () => {
  it("generates a focusable Responses structured output definition", async () => {
    const user = userEvent.setup();
    render(<OpenAiDefinition locale="en" />);

    await user.click(
      screen.getByRole("button", { name: "Generate strict definition" }),
    );

    const region = screen.getByRole("region", { name: "OpenAI definition" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveTextContent('"text"');
    expect(region).toHaveTextContent('"weather_result"');
    expect(region).toHaveTextContent('"strict": true');
    expect(screen.getByText("2 Properties")).toBeVisible();
  });

  it("switches to the flat Responses function tool shape", async () => {
    const user = userEvent.setup();
    render(<OpenAiDefinition locale="en" />);

    await user.click(screen.getByLabelText("Definition mode"));
    await user.click(screen.getByRole("option", { name: "Function tool" }));
    await user.clear(screen.getByRole("textbox", { name: "Name" }));
    await user.type(
      screen.getByRole("textbox", { name: "Name" }),
      "get_private_weather",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate strict definition" }),
    );

    const region = screen.getByRole("region", { name: "OpenAI definition" });
    expect(region).toHaveTextContent('"tools"');
    expect(region).toHaveTextContent('"parameters"');
    expect(region).toHaveTextContent('"get_private_weather"');
  });

  it("exports a report without the private definition content", async () => {
    const user = userEvent.setup();
    render(<OpenAiDefinition locale="en" />);

    await user.clear(screen.getByRole("textbox", { name: "Description" }));
    await user.type(
      screen.getByRole("textbox", { name: "Description" }),
      "PRIVATE_DESCRIPTION_7c93",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate strict definition" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Copy redacted report" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Download redacted report" }),
    );

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.not.stringContaining("PRIVATE_DESCRIPTION"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"contentIncluded": false'),
      "openai-definition-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("localizes strict Schema failures and clears secret inputs", async () => {
    const user = userEvent.setup();
    render(<OpenAiDefinition locale="zh" />);

    fireEvent.change(screen.getByRole("textbox", { name: "JSON Schema" }), {
      target: {
        value:
          '{"type":"object","properties":{"value":{"type":"string"}},"required":["value"]}',
      },
    });
    await user.click(screen.getByRole("button", { name: "生成严格定义" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Schema 不符合 OpenAI 严格子集",
    );

    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(screen.getByRole("textbox", { name: "名称" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "描述" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "JSON Schema" })).toHaveValue(
      "",
    );
  });
});
