import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption, readSelectOptions } from "@/test/select";
import { ColorPaletteGenerator } from "./color-palette-generator";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  workspaceApply: null as null | ((value: string) => void),
  output: "",
  recordSuccess: vi.fn(async () => undefined),
  copyText: vi.fn(async () => undefined),
  downloadText: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess, error: hooks.toastError },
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

vi.mock("@/components/layout/tool-workspace-provider", () => ({
  useToolTextOutput: (value: string) => {
    hooks.output = value;
  },
  useToolWorkspaceTextField: (field: {
    readOnly: boolean;
    apply: (value: string) => void;
  }) => {
    if (!field.readOnly) hooks.workspaceApply = field.apply;
  },
}));

vi.mock("../text/text-tool-shared", () => ({
  copyText: hooks.copyText,
  downloadText: hooks.downloadText,
}));

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.workspaceApply = null;
  hooks.output = "";
  hooks.recordSuccess.mockClear();
  hooks.copyText.mockClear();
  hooks.downloadText.mockClear();
  hooks.toastSuccess.mockClear();
  hooks.toastError.mockClear();
});

describe("ColorPaletteGenerator", () => {
  it("generates the default grouped palette and publishes JSON", async () => {
    const user = userEvent.setup();
    render(<ColorPaletteGenerator locale="en" />);

    expect(await readSelectOptions(user, "Palette scheme")).toEqual([
      "Monochromatic",
      "Analogous",
      "Complementary",
      "Triadic",
    ]);
    await user.click(screen.getByRole("button", { name: "Generate palette" }));

    expect(
      screen.getAllByRole("button", { name: /^Copy color/u }),
    ).toHaveLength(15);
    expect(screen.getByText("Left analogous (−30°)")).toBeVisible();
    expect(screen.getByText("Base")).toBeVisible();
    expect(screen.getByText("Right analogous (+30°)")).toBeVisible();
    expect(JSON.parse(hooks.output)).toMatchObject({
      version: 1,
      seed: "#336699",
      scheme: "analogous",
      steps: 5,
    });
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "analogous",
        detail: "#336699 · 15",
        snapshot: expect.objectContaining({
          kind: "color-palette-generator",
        }),
      }),
    );
  });

  it("switches scheme and step count while exposing gamut mapping", async () => {
    const user = userEvent.setup();
    render(<ColorPaletteGenerator locale="en" />);

    await chooseSelectOption(user, "Palette scheme", "Triadic");
    await user.clear(screen.getByLabelText("Steps per group (3–12)"));
    await user.type(screen.getByLabelText("Steps per group (3–12)"), "3");
    await user.clear(screen.getByLabelText("Seed HEX (opaque)"));
    await user.type(screen.getByLabelText("Seed HEX (opaque)"), "#FF0000");
    await user.click(screen.getByRole("button", { name: "Generate palette" }));

    expect(
      screen.getAllByRole("button", { name: /^Copy color/u }),
    ).toHaveLength(9);
    expect(screen.getByTestId("gamut-summary")).toHaveTextContent(
      /mapped into the sRGB gamut/u,
    );
    expect(screen.getAllByText("Mapped").length).toBeGreaterThan(0);
  });

  it("localizes seed and step validation errors", async () => {
    const user = userEvent.setup();
    render(<ColorPaletteGenerator locale="zh" />);

    await user.clear(screen.getByLabelText("种子 HEX（不透明）"));
    await user.type(screen.getByLabelText("种子 HEX（不透明）"), "#33669980");
    await user.click(screen.getByRole("button", { name: "生成调色板" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "不透明的 #RGB 或 #RRGGBB",
    );

    await user.clear(screen.getByLabelText("种子 HEX（不透明）"));
    await user.type(screen.getByLabelText("种子 HEX（不透明）"), "#336699");
    await user.clear(screen.getByLabelText("每组步数（3–12）"));
    await user.type(screen.getByLabelText("每组步数（3–12）"), "2");
    await user.click(screen.getByRole("button", { name: "生成调色板" }));
    expect(screen.getByRole("alert")).toHaveTextContent("3 到 12");
  });

  it("accepts workspace input and restores a full history snapshot", async () => {
    const user = userEvent.setup();
    render(<ColorPaletteGenerator locale="en" />);

    act(() => hooks.workspaceApply?.("#00FF00"));
    expect(screen.getByLabelText("Seed HEX (opaque)")).toHaveValue("#00FF00");
    await user.click(screen.getByRole("button", { name: "Generate palette" }));
    expect(JSON.parse(hooks.output).seed).toBe("#00FF00");

    act(() =>
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "color-palette-generator",
        state: {
          seed: "#0000FF",
          scheme: "complementary",
          steps: "3",
        },
      }),
    );
    expect(screen.getByLabelText("Palette scheme")).toHaveTextContent(
      "Complementary",
    );
    expect(
      screen.getAllByRole("button", { name: /^Copy color/u }),
    ).toHaveLength(6);
    expect(JSON.parse(hooks.output)).toMatchObject({
      seed: "#0000FF",
      scheme: "complementary",
      steps: 3,
    });
  });

  it("copies swatches and exports, then clears generated output", async () => {
    const user = userEvent.setup();
    render(<ColorPaletteGenerator locale="en" />);
    await user.click(screen.getByRole("button", { name: "Generate palette" }));

    await user.click(
      screen.getAllByRole("button", { name: /^Copy color/u })[0]!,
    );
    await user.click(screen.getByRole("button", { name: "Copy CSS" }));
    await user.click(screen.getByRole("button", { name: "Copy JSON" }));
    await user.click(screen.getByRole("button", { name: "Download CSS" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));

    expect(hooks.copyText).toHaveBeenCalledTimes(3);
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("--palette-left-1"),
      "color-palette.css",
    );
    expect(hooks.downloadText).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('"scheme": "analogous"'),
      "color-palette.json",
    );

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Seed HEX (opaque)")).toHaveValue("");
    expect(screen.queryByLabelText("CSS palette")).not.toBeInTheDocument();
    expect(hooks.historyAdapter?.hasContent()).toBe(false);
  });
});
