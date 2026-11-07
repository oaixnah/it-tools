import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { PrettierConfigGenerator } from "./prettier-config-generator";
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
describe("PrettierConfigGenerator", () => {
  it("generates JSON and ESM samples with overrides", async () => {
    const user = userEvent.setup();
    render(<PrettierConfigGenerator locale="en" />);
    await user.click(screen.getByLabelText("Markdown"));
    await user.click(
      screen.getByRole("button", { name: "Generate Prettier config" }),
    );
    expect(screen.getByTestId("prettier-config-output")).toHaveTextContent(
      '"printWidth": 80',
    );
    expect(hooks.output).toContain('"*.md"');
    await user.click(screen.getByRole("button", { name: "Load sample" }));
    await user.click(
      screen.getByRole("button", { name: "Generate Prettier config" }),
    );
    expect(screen.getByTestId("prettier-config-output")).toHaveTextContent(
      "export default config",
    );
    expect(hooks.preset?.capture()).toMatchObject({
      format: "mjs",
      printWidth: 100,
    });
  });
  it("copies and downloads the selected fixed name", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:prettier");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<PrettierConfigGenerator locale="zh" />);
    await user.click(screen.getByLabelText("输出格式"));
    await user.click(screen.getByRole("option", { name: "mjs" }));
    await user.click(
      screen.getByRole("button", { name: "生成 Prettier 配置" }),
    );
    await user.click(screen.getByRole("button", { name: "复制" }));
    expect(writeText).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "下载" }));
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "prettier.config.mjs",
    );
  });
});
