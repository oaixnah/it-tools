import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { EslintConfigGenerator } from "./eslint-config-generator";

const hooks = vi.hoisted(() => ({
  preset: null as ToolPresetAdapter | null,
  output: "",
  record: vi.fn(async () => undefined),
}));
vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: hooks.record,
    registerRestore: () => () => undefined,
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
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
      useToolPresetAdapter: (adapter: ToolPresetAdapter) => {
        hooks.preset = adapter;
      },
    };
  },
);

beforeEach(() => {
  hooks.preset = null;
  hooks.output = "";
  hooks.record.mockClear();
  vi.restoreAllMocks();
});

describe("EslintConfigGenerator", () => {
  it("generates the JavaScript default and full TypeScript React sample", async () => {
    const user = userEvent.setup();
    render(<EslintConfigGenerator locale="en" />);
    await user.click(
      screen.getByRole("button", { name: "Generate ESLint config" }),
    );
    expect(screen.getByTestId("eslint-config-output")).toHaveTextContent(
      "js.configs.recommended",
    );
    expect(hooks.output).not.toContain("typescript-eslint");
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate ESLint config" }),
    );
    expect(screen.getByTestId("eslint-config-output")).toHaveTextContent(
      "tseslint.configs.strict",
    );
    expect(screen.getByTestId("eslint-config-output")).toHaveTextContent(
      'react.configs.flat["jsx-runtime"]',
    );
    expect(hooks.preset?.capture()).toMatchObject({
      language: "typescript",
      environment: "both",
      react: true,
    });
  });

  it("copies the config, install command, and downloads the fixed name", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:eslint");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<EslintConfigGenerator locale="zh" />);
    await user.click(screen.getByRole("button", { name: "生成 ESLint 配置" }));
    await user.click(screen.getByRole("button", { name: "复制配置" }));
    await user.click(screen.getByRole("button", { name: "复制安装命令" }));
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(writeText.mock.calls[1]?.[0]).toContain("pnpm add -D eslint");
    await user.click(screen.getByRole("button", { name: "下载" }));
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "eslint.config.mjs",
    );
  });
});
