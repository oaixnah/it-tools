import { Tiktoken } from "@dqbd/tiktoken/lite";
import o200kBase from "@dqbd/tiktoken/encoders/o200k_base";
import { afterAll, describe, expect, it, vi } from "vitest";

import { analyzePlainTextTokens } from "./tokenizer";
import { tokenizerMaxUtf8Bytes } from "./tokenizer-types";

const encoder = new Tiktoken(
  o200kBase.bpe_ranks,
  o200kBase.special_tokens,
  o200kBase.pat_str,
);
const countTokens = (text: string) => encoder.encode_ordinary(text).length;

afterAll(() => encoder.free());

describe("LLM Tokenizer", () => {
  it("counts English, CJK, emoji, and literal special-token text", () => {
    for (const [text, expected] of [
      ["hello world", 2],
      ["你好，世界", 3],
      ["👩🏽‍💻", 7],
      ["<|endoftext|>", 7],
    ] as const) {
      const result = analyzePlainTextTokens(
        { text, modelId: "gpt-5.6-sol" },
        countTokens,
      );
      expect(result).toMatchObject({
        ok: true,
        value: {
          modelId: "gpt-5.6-sol",
          encoding: "o200k_base",
          tokenCount: expected,
          scope: "plain-text-only",
        },
      });
    }
  });

  it("returns character, byte, and model context metadata", () => {
    const result = analyzePlainTextTokens(
      { text: "A😀", modelId: "gpt-5.6-terra" },
      countTokens,
    );
    expect(result).toEqual({
      ok: true,
      value: {
        version: 1,
        modelId: "gpt-5.6-terra",
        modelLabel: "GPT-5.6 Terra",
        encoding: "o200k_base",
        scope: "plain-text-only",
        catalogAsOf: "2026-07-30",
        tokenCount: 2,
        characterCount: 2,
        utf8ByteCount: 5,
        contextWindow: 1_050_000,
        remainingContextTokens: 1_049_998,
        contextUsedPercent: (2 / 1_050_000) * 100,
        maxOutputTokens: 128_000,
      },
    });
  });

  it("rejects empty, unknown-model, and over-limit input before encoding", () => {
    const counter = vi.fn(() => 1);
    expect(
      analyzePlainTextTokens({ text: "", modelId: "gpt-5.6-sol" }, counter),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "text" },
    });
    expect(
      analyzePlainTextTokens({ text: "hello", modelId: "gpt-latest" }, counter),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "modelId" },
    });
    expect(
      analyzePlainTextTokens(
        {
          text: "a".repeat(tokenizerMaxUtf8Bytes + 1),
          modelId: "gpt-5.6-luna",
        },
        counter,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "text" },
    });
    expect(counter).not.toHaveBeenCalled();
  });

  it("normalizes tokenizer failures without exposing input", () => {
    const result = analyzePlainTextTokens(
      { text: "PRIVATE_PROMPT", modelId: "gpt-5.6-luna" },
      () => {
        throw new Error("PRIVATE_PROMPT failed");
      },
    );
    expect(result).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "The local tokenizer could not count this text.",
        path: "tokenizer",
      },
    });
    expect(JSON.stringify(result)).not.toContain("PRIVATE_PROMPT");
  });
});
