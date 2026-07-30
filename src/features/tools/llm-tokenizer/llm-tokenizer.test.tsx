import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  TokenizerRequest,
  TokenizerResult,
} from "@/lib/tools/ai-development/tokenizer-types";
import type { ToolExecutor } from "@/lib/tools/types";
import { LlmTokenizer } from "./llm-tokenizer";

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

function tokenizerResult(): TokenizerResult {
  return {
    version: 1,
    modelId: "gpt-5.6-sol",
    modelLabel: "GPT-5.6 Sol",
    encoding: "o200k_base",
    scope: "plain-text-only",
    catalogAsOf: "2026-07-30",
    tokenCount: 3,
    characterCount: 5,
    utf8ByteCount: 15,
    contextWindow: 1_050_000,
    remainingContextTokens: 1_049_997,
    contextUsedPercent: (3 / 1_050_000) * 100,
    maxOutputTokens: 128_000,
  };
}

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
});

describe("LlmTokenizer", () => {
  it("counts private text and renders context metadata", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: tokenizerResult(),
    }));
    render(
      <LlmTokenizer
        locale="en"
        executor={
          { execute } as ToolExecutor<TokenizerRequest, TokenizerResult>
        }
      />,
    );

    await user.type(screen.getByLabelText("Text to count"), "你好，世界");
    await user.click(screen.getByRole("button", { name: "Count tokens" }));

    expect(execute).toHaveBeenCalledWith(
      { text: "你好，世界", modelId: "gpt-5.6-sol" },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("1,049,997")).toBeVisible();
    expect(screen.getByText("o200k_base")).toBeVisible();
    expect(
      screen.getByRole("progressbar", { name: "Context usage" }),
    ).toHaveAttribute("aria-valuenow");
  });

  it("copies and downloads metadata without the private input", async () => {
    const user = userEvent.setup();
    const executor = {
      execute: vi.fn(async () => ({
        ok: true as const,
        value: tokenizerResult(),
      })),
    } as ToolExecutor<TokenizerRequest, TokenizerResult>;
    render(<LlmTokenizer locale="en" executor={executor} />);

    await user.type(screen.getByLabelText("Text to count"), "PRIVATE_PROMPT");
    await user.click(screen.getByRole("button", { name: "Count tokens" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON report" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.not.stringContaining("PRIVATE_PROMPT"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"tokenCount": 3'),
      "llm-token-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("cancels an in-flight count and localizes errors", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor = {
      execute: vi
        .fn()
        .mockImplementationOnce(
          (_request: TokenizerRequest, options?: { signal?: AbortSignal }) =>
            new Promise<never>(() => {
              signal = options?.signal;
            }),
        )
        .mockResolvedValueOnce({
          ok: false,
          error: {
            code: "LIMIT_EXCEEDED",
            message: "too large",
            path: "text",
          },
        }),
    } as ToolExecutor<TokenizerRequest, TokenizerResult>;
    render(<LlmTokenizer locale="zh" executor={executor} />);

    await user.type(screen.getByLabelText("待计数文本"), "hello");
    await user.click(screen.getByRole("button", { name: "计算 Token" }));
    await user.click(screen.getByRole("button", { name: "取消" }));
    expect(signal?.aborted).toBe(true);

    await user.click(screen.getByRole("button", { name: "计算 Token" }));
    expect(screen.getByRole("alert")).toHaveTextContent("不能超过 1 MiB");
  });
});
