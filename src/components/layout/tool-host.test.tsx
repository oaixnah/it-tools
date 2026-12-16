import { render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { toolRegistry } from "@/lib/tools/registry";
import { ToolHost } from "./tool-host";

vi.mock("./tool-workspace-provider", () => ({
  ToolWorkspaceProvider: ({
    children,
    tool,
    locale,
  }: PropsWithChildren<{
    tool: { slug: string };
    locale: "zh" | "en";
  }>) => (
    <div
      data-testid="workspace-provider"
      data-tool={tool.slug}
      data-locale={locale}
    >
      {children}
    </div>
  ),
}));
vi.mock("./tool-history-provider", () => ({
  ToolHistoryProvider: ({
    children,
    tool,
    locale,
  }: PropsWithChildren<{
    tool: { slug: string };
    locale: "zh" | "en";
  }>) => (
    <div
      data-testid="history-provider"
      data-tool={tool.slug}
      data-locale={locale}
    >
      {children}
    </div>
  ),
}));
vi.mock("./tool-shell", () => ({
  ToolShell: ({
    children,
    tool,
    locale,
  }: PropsWithChildren<{
    tool: { slug: string };
    locale: "zh" | "en";
  }>) => (
    <div data-testid="tool-shell" data-tool={tool.slug} data-locale={locale}>
      {children}
    </div>
  ),
}));

const tool = toolRegistry[0];

describe("ToolHost", () => {
  it("nests the workspace provider, history provider, and tool shell in order", () => {
    render(
      <ToolHost tool={tool} locale="zh">
        <div data-testid="tool-content" />
      </ToolHost>,
    );

    const workspace = screen.getByTestId("workspace-provider");
    const history = screen.getByTestId("history-provider");
    const shell = screen.getByTestId("tool-shell");
    const content = screen.getByTestId("tool-content");

    expect(workspace.firstElementChild).toBe(history);
    expect(history.firstElementChild).toBe(shell);
    expect(shell.firstElementChild).toBe(content);
    expect(workspace).toHaveAttribute("data-tool", tool.slug);
    expect(workspace).toHaveAttribute("data-locale", "zh");
    expect(history).toHaveAttribute("data-tool", tool.slug);
    expect(history).toHaveAttribute("data-locale", "zh");
    expect(shell).toHaveAttribute("data-tool", tool.slug);
    expect(shell).toHaveAttribute("data-locale", "zh");
  });

  it("server-renders the same provider and shell order", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <ToolHost tool={tool} locale="en">
        <span data-testid="tool-content">content</span>
      </ToolHost>,
    );

    const workspace = container.querySelector(
      '[data-testid="workspace-provider"]',
    );
    const history = container.querySelector('[data-testid="history-provider"]');
    const shell = container.querySelector('[data-testid="tool-shell"]');
    const content = container.querySelector('[data-testid="tool-content"]');

    expect(workspace?.firstElementChild).toBe(history);
    expect(history?.firstElementChild).toBe(shell);
    expect(shell?.firstElementChild).toBe(content);
    expect(content).toHaveTextContent("content");
  });
});
