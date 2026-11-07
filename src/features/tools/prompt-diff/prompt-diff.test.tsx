import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  PromptDiffRequest,
  PromptDiffResult,
} from "@/lib/tools/ai-development/prompt-diff-types";
import type { ToolExecutor } from "@/lib/tools/types";
import { PromptDiff } from "./prompt-diff";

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

function promptDiffResult(): PromptDiffResult {
  const summary = { added: 0, removed: 0, changed: 1, unchanged: 1 };
  const options = {
    granularity: "line" as const,
    ignoreWhitespace: false,
    normalizeLineEndings: true,
  };
  return {
    version: 1,
    segments: [
      { kind: "equal", value: "Keep this.\n" },
      { kind: "removed", value: "PRIVATE_OLD\n" },
      { kind: "added", value: "PRIVATE_NEW\n" },
    ],
    summary,
    left: { characters: 22, utf8Bytes: 22, lines: 3 },
    right: { characters: 22, utf8Bytes: 22, lines: 3 },
    options,
    reportJson: JSON.stringify({
      version: 1,
      contentIncluded: false,
      summary,
      options,
    }),
  };
}

beforeEach(() => {
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
});

describe("PromptDiff", () => {
  it("compares both prompt versions and renders a focusable visual diff", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: promptDiffResult(),
    }));
    render(
      <PromptDiff
        locale="en"
        executor={
          { execute } as ToolExecutor<PromptDiffRequest, PromptDiffResult>
        }
      />,
    );

    await user.click(screen.getByRole("button", { name: "Compare prompts" }));

    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({
        task: "prompt-diff",
        granularity: "line",
        ignoreWhitespace: false,
        normalizeLineEndings: true,
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("PRIVATE_NEW")).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Focusable prompt difference" }),
    ).toHaveAttribute("tabindex", "0");
    expect(screen.getByText(/~1 Changed/u)).toBeVisible();
  });

  it("exports only the redacted deterministic report", async () => {
    const user = userEvent.setup();
    const executor = {
      execute: vi.fn(async () => ({
        ok: true as const,
        value: promptDiffResult(),
      })),
    } as ToolExecutor<PromptDiffRequest, PromptDiffResult>;
    render(<PromptDiff locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Compare prompts" }));
    await user.click(
      screen.getByRole("button", { name: "Copy redacted report" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Download redacted report" }),
    );

    expect(hooks.copyText).toHaveBeenCalledWith(
      expect.not.stringContaining("PRIVATE_"),
      "en",
    );
    expect(hooks.downloadText).toHaveBeenCalledWith(
      expect.stringContaining('"contentIncluded":false'),
      "prompt-diff-report.json",
      "application/json;charset=utf-8",
    );
  });

  it("cancels an in-flight comparison and localizes side limits", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const executor = {
      execute: vi
        .fn()
        .mockImplementationOnce(
          (_request: PromptDiffRequest, options?: { signal?: AbortSignal }) =>
            new Promise<never>(() => {
              signal = options?.signal;
            }),
        )
        .mockResolvedValueOnce({
          ok: false,
          error: {
            code: "LIMIT_EXCEEDED",
            message: "too large",
            path: "right",
          },
        }),
    } as ToolExecutor<PromptDiffRequest, PromptDiffResult>;
    render(<PromptDiff locale="zh" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "比较 Prompt" }));
    await user.click(screen.getByRole("button", { name: "取消" }));
    expect(signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "比较 Prompt" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "修订 Prompt 不能超过 1 MiB",
    );
  });
});
