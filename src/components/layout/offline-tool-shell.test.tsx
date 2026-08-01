import { act, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import type { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OfflineToolShell } from "./offline-tool-shell";

vi.mock("@/components/layout/tool-history-provider", () => ({
  ToolHistoryProvider: ({ children }: PropsWithChildren) => children,
}));
vi.mock("@/components/layout/tool-workspace-provider", () => ({
  ToolWorkspaceProvider: ({ children }: PropsWithChildren) => children,
}));
vi.mock("@/components/layout/tool-shell", () => ({
  ToolShell: ({
    children,
    tool,
    locale,
  }: PropsWithChildren<{
    tool: { name: Record<"zh" | "en", string> };
    locale: "zh" | "en";
  }>) => (
    <>
      <h1>{tool.name[locale]}</h1>
      {children}
    </>
  ),
}));
vi.mock("@/features/tools/tool-renderer", () => ({
  renderTool: (slug: string) => <div data-testid="tool-renderer">{slug}</div>,
}));

describe("OfflineToolShell", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/en/offline-tools");
    document.title = "";
  });

  it("server-renders the same localized loading state used before hydration", () => {
    expect(renderToString(<OfflineToolShell locale="zh" />)).toContain(
      "正在打开离线工具",
    );
    expect(renderToString(<OfflineToolShell locale="en" />)).toContain(
      "Opening offline tool",
    );
  });

  it("resolves the requested tool after hydration and updates the title", async () => {
    window.history.replaceState({}, "", "/en/tools/json-formatter");
    render(<OfflineToolShell locale="en" />);

    expect(
      await screen.findByRole("heading", { name: "JSON Formatter" }),
    ).toBeVisible();
    expect(screen.getByTestId("tool-renderer")).toHaveTextContent(
      "json-formatter",
    );
    expect(
      document.querySelector(
        '[data-offline-tool-shell][data-tool-slug="json-formatter"][data-tool-locale="en"]',
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(document.title).toBe("JSON Formatter — IT Tools"),
    );
  });

  it("renders the Chinese tool selected by the actual document URL", async () => {
    window.history.replaceState({}, "", "/zh/tools/cors-analyzer");
    render(<OfflineToolShell locale="zh" />);

    expect(
      await screen.findByRole("heading", { name: "CORS 分析" }),
    ).toBeVisible();
    expect(screen.getByTestId("tool-renderer")).toHaveTextContent(
      "cors-analyzer",
    );
  });

  it("switches tools in place when offline navigation changes the URL", async () => {
    window.history.replaceState({}, "", "/en/tools/image-resizer");
    render(<OfflineToolShell locale="en" />);
    expect(
      await screen.findByRole("heading", { name: "Image Resizer" }),
    ).toBeVisible();

    act(() => {
      window.history.pushState({}, "", "/en/tools/image-compressor");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(
      await screen.findByRole("heading", { name: "Image Compressor" }),
    ).toBeVisible();
    expect(screen.getByTestId("tool-renderer")).toHaveTextContent(
      "image-compressor",
    );
  });

  it("rejects invalid and cross-locale paths", async () => {
    window.history.replaceState({}, "", "/zh/tools/not-registered");
    const view = render(<OfflineToolShell locale="zh" />);
    expect(
      await screen.findByRole("heading", { name: "无法打开此离线工具" }),
    ).toBeVisible();

    view.unmount();
    window.history.replaceState({}, "", "/en/tools/json-formatter");
    render(<OfflineToolShell locale="zh" />);
    expect(
      await screen.findByRole("heading", { name: "无法打开此离线工具" }),
    ).toBeVisible();
  });
});
