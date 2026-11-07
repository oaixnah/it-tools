import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { SecureGenerator } from "./secure-generator";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: unknown) => void;
  },
  presetAdapter: null as null | {
    kind: string;
    version: number;
    capture: () => unknown;
    apply: (value: unknown) => boolean;
  },
  recordSuccess: vi.fn(async () => undefined),
}));

vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: hooks.recordSuccess,
    registerRestore: (adapter: typeof hooks.historyAdapter) => {
      hooks.historyAdapter = adapter;
      return () => {
        hooks.historyAdapter = null;
      };
    },
  }),
}));

vi.mock(
  "@/components/layout/tool-workspace-provider",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/components/layout/tool-workspace-provider")
      >();
    return {
      ...actual,
      useToolPresetAdapter: (adapter: typeof hooks.presetAdapter) => {
        hooks.presetAdapter = adapter;
      },
    };
  },
);

function dependencies() {
  let next = 0;
  return {
    now: () => 1_700_000_000_123,
    randomBytes: (size: number) =>
      Uint8Array.from({ length: size }, () => next++ & 0xff),
  };
}

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.recordSuccess.mockClear();
});

afterEach(() => vi.restoreAllMocks());

describe("SecureGenerator", () => {
  it("generates UUIDs and records a restorable session snapshot", async () => {
    const user = userEvent.setup();
    render(<SecureGenerator locale="en" dependencies={dependencies()} />);

    await user.click(screen.getByRole("button", { name: "Generate securely" }));
    expect(
      (screen.getByLabelText("Generated values") as HTMLTextAreaElement).value,
    ).toMatch(/^[0-9a-f-]{36}$/u);
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "generate",
        input: { kind: "uuid-v4", count: 1 },
        snapshot: expect.objectContaining({ kind: "secure-generator" }),
      }),
    );
    expect(hooks.historyAdapter?.hasContent()).toBe(true);

    const snapshot = hooks.recordSuccess.mock.calls[0]![0]
      .snapshot as ToolHistorySnapshot;
    await chooseSelectOption(user, "Type", "Password");
    act(() => hooks.historyAdapter?.restore(snapshot));
    expect(screen.getByLabelText("Type")).toHaveTextContent("UUID v4");
    expect(
      (screen.getByLabelText("Generated values") as HTMLTextAreaElement).value,
    ).toMatch(/^[0-9a-f-]{36}$/u);
  });

  it("exposes all modes and generates configurable passwords and tokens", async () => {
    const user = userEvent.setup();
    render(<SecureGenerator locale="en" dependencies={dependencies()} />);

    await user.click(screen.getByLabelText("Type"));
    expect(screen.getAllByRole("option")).toHaveLength(10);
    await user.keyboard("{Escape}");

    await chooseSelectOption(user, "Type", "Password");
    const length = screen.getByLabelText("Length");
    await user.clear(length);
    await user.type(length, "24");
    await user.click(screen.getByRole("button", { name: "Generate securely" }));
    expect(
      (screen.getByLabelText("Generated values") as HTMLTextAreaElement).value,
    ).toMatch(/^.{24}$/u);

    await chooseSelectOption(user, "Type", "Token");
    await chooseSelectOption(user, "Encoding", "Hex");
    await user.click(screen.getByRole("button", { name: "Generate securely" }));
    expect(
      (screen.getByLabelText("Generated values") as HTMLTextAreaElement).value,
    ).toMatch(/^[0-9a-f]{64}$/u);
  });

  it("generates EFF passphrases, reports entropy, and warns below six words", async () => {
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    render(<SecureGenerator locale="en" dependencies={dependencies()} />);

    await chooseSelectOption(user, "Type", "Passphrase");
    expect(screen.getByLabelText("Words")).toHaveValue(6);
    expect(screen.getByLabelText("Separator")).toHaveTextContent("Space");
    expect(screen.getByText("About 77.5 bits of entropy")).toBeVisible();

    await user.clear(screen.getByLabelText("Words"));
    await user.type(screen.getByLabelText("Words"), "4");
    expect(
      screen.getByText("Fewer than 6 words is below the EFF recommendation."),
    ).toBeVisible();
    await chooseSelectOption(user, "Separator", "Underscore");
    await user.click(screen.getByRole("button", { name: "Generate securely" }));
    const output = (
      screen.getByLabelText("Generated values") as HTMLTextAreaElement
    ).value;
    expect(output).toMatch(/^[a-z-]+(?:_[a-z-]+){3}$/u);
    await user.click(screen.getByRole("button", { name: "Copy all" }));
    expect(writeText).toHaveBeenCalledWith(output);
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        input: {
          kind: "passphrase",
          count: 1,
          wordCount: 4,
          separator: "underscore",
        },
      }),
    );
  });

  it("captures only safe settings in presets and applies them", async () => {
    const user = userEvent.setup();
    render(<SecureGenerator locale="en" dependencies={dependencies()} />);
    await chooseSelectOption(user, "Type", "NanoID");
    await user.clear(screen.getByLabelText("Length"));
    await user.type(screen.getByLabelText("Length"), "30");
    await user.click(screen.getByRole("button", { name: "Generate securely" }));

    const preset = hooks.presetAdapter?.capture() as Record<string, unknown>;
    expect(preset).toMatchObject({ kind: "nanoid", nanoidLength: 30 });
    expect(JSON.stringify(preset)).not.toContain(
      (screen.getByLabelText("Generated values") as HTMLTextAreaElement).value,
    );

    act(() => {
      expect(
        hooks.presetAdapter?.apply({
          ...preset,
          kind: "token",
          tokenByteLength: 48,
          tokenEncoding: "base64",
        }),
      ).toBe(true);
    });
    expect(screen.getByLabelText("Type")).toHaveTextContent("Token");
    expect(screen.getByLabelText("Bytes")).toHaveValue(48);
    expect(screen.getByLabelText("Generated values")).toHaveValue("");
  });

  it("downloads output and localizes secure-random failures", async () => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:secure");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const { rerender } = render(
      <SecureGenerator locale="en" dependencies={dependencies()} />,
    );

    await user.click(screen.getByRole("button", { name: "Generate securely" }));
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(click).toHaveBeenCalledOnce();

    rerender(
      <SecureGenerator
        locale="zh"
        dependencies={{ randomBytes: () => new Uint8Array(0) }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "安全生成" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "浏览器没有提供可用的安全随机源",
      ),
    );
  });

  it("localizes invalid passphrase word counts", async () => {
    const user = userEvent.setup();
    render(<SecureGenerator locale="zh" dependencies={dependencies()} />);

    await chooseSelectOption(user, "类型", "助记口令");
    await user.clear(screen.getByLabelText("单词数"));
    await user.type(screen.getByLabelText("单词数"), "3");
    await user.click(screen.getByRole("button", { name: "安全生成" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "单词数必须是 4 到 12 之间的整数",
    );
  });
});
