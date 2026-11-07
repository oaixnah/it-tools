import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  PasswordStrengthRequest,
  PasswordStrengthResult,
} from "@/lib/tools/password-strength/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { PasswordStrengthAnalyzer } from "./password-strength";

const result: PasswordStrengthResult = {
  score: 1,
  guesses: 12_345,
  guessesLog10: 4.09,
  entropyBits: 13.59,
  crackTimesSeconds: {
    "online-throttled": 444_420,
    "online-unthrottled": 1_234.5,
    "offline-slow": 1.2345,
    "offline-fast": 0.0000012345,
  },
  patterns: [
    { kind: "dictionary", count: 1 },
    { kind: "sequence", count: 1 },
  ],
  warningKey: "common",
  suggestionKeys: ["anotherWord", "sequences"],
  calculationTimeMs: 3,
};

function executor(value = result) {
  return {
    execute: vi.fn(async () => ({ ok: true as const, value })),
  } satisfies ToolExecutor<PasswordStrengthRequest, PasswordStrengthResult>;
}

afterEach(() => vi.restoreAllMocks());

describe("PasswordStrengthAnalyzer", () => {
  it("masks input by default, toggles visibility, and analyzes after a debounce", async () => {
    const user = userEvent.setup();
    const model = executor();
    render(<PasswordStrengthAnalyzer locale="en" executor={model} />);

    const input = screen.getByLabelText("Password to analyze");
    expect(input).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    await user.type(input, "password123");

    await waitFor(() => expect(model.execute).toHaveBeenCalledOnce());
    expect(model.execute).toHaveBeenCalledWith(
      { password: "password123" },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("Weak")).toBeVisible();
    expect(screen.getByText("Dictionary or common password × 1")).toBeVisible();
    expect(screen.getByText("This is a commonly used password.")).toBeVisible();
    expect(screen.getByText("Fast-hash offline attack")).toBeVisible();
  });

  it("copies and downloads a report that excludes the password", async () => {
    const user = userEvent.setup();
    const marker = "PRIVATE_PASSWORD_MARKER_913";
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue();
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:report");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    render(<PasswordStrengthAnalyzer locale="en" executor={executor()} />);

    await user.type(screen.getByLabelText("Password to analyze"), marker);
    await screen.findByText("Weak");
    const report = screen.getByLabelText("Sanitized analysis report");
    expect(report).not.toHaveValue(expect.stringContaining(marker));

    await user.click(screen.getByRole("button", { name: "Copy report" }));
    expect(writeText).toHaveBeenCalledOnce();
    expect(writeText.mock.calls[0]![0]).not.toContain(marker);
    await user.click(screen.getByRole("button", { name: "Download report" }));
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(String(createObjectURL.mock.calls[0]![0])).not.toContain(marker);
  });

  it("localizes an over-limit error without invoking the worker", () => {
    const model = executor();
    render(<PasswordStrengthAnalyzer locale="zh" executor={model} />);

    fireEvent.change(screen.getByLabelText("要分析的密码"), {
      target: { value: "x".repeat(257) },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "密码不能超过 256 个字符",
    );
    expect(model.execute).not.toHaveBeenCalled();
  });

  it("ignores an obsolete result after the password changes", async () => {
    let resolveFirst:
      | ((value: { ok: true; value: PasswordStrengthResult }) => void)
      | undefined;
    const first = new Promise<{ ok: true; value: PasswordStrengthResult }>(
      (resolve) => {
        resolveFirst = resolve;
      },
    );
    const strongResult = { ...result, score: 4 as const };
    const model: ToolExecutor<PasswordStrengthRequest, PasswordStrengthResult> =
      {
        execute: vi.fn((request) =>
          request.password === "first"
            ? first
            : Promise.resolve({ ok: true, value: strongResult }),
        ),
      };
    render(<PasswordStrengthAnalyzer locale="en" executor={model} />);
    const input = screen.getByLabelText("Password to analyze");

    fireEvent.change(input, { target: { value: "first" } });
    await waitFor(() => expect(model.execute).toHaveBeenCalledTimes(1));
    fireEvent.change(input, { target: { value: "second" } });
    await waitFor(() => expect(model.execute).toHaveBeenCalledTimes(2));
    resolveFirst?.({ ok: true, value: result });

    await screen.findByText("Very strong");
    expect(screen.queryByText("Weak")).not.toBeInTheDocument();
  });
});
