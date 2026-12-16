import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { getTool } from "@/lib/tools/registry";
import { ContentRecommender } from "./content-recommender";
import {
  ToolHandoffProvider,
  ToolWorkspaceProvider,
  useToolWorkspaceTextField,
} from "./tool-workspace-provider";
import { WorkspaceProvider } from "./workspace-preference-provider";

const { navigate, pwaState } = vi.hoisted(() => ({
  navigate: vi.fn(),
  pwaState: { isOnline: true },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigate }),
  usePathname: () => "/en",
}));
vi.mock("./offline-link", () => ({ usePwaNavigation: () => navigate }));
vi.mock("./pwa-provider", () => ({ usePwa: () => pwaState }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function TextTarget() {
  const [value, setValue] = React.useState("");
  const apply = React.useCallback((next: string) => setValue(next), []);
  useToolWorkspaceTextField({
    id: "recommendation-target",
    readOnly: false,
    value,
    apply,
  });
  return <output data-testid="target-value">{value}</output>;
}

function renderRecommender(locale: "en" | "zh" = "en", withTarget = false) {
  return render(
    <WorkspaceProvider>
      <ToolHandoffProvider>
        <ContentRecommender
          locale={locale}
          dictionary={getDictionary(locale)}
        />
        {withTarget ? (
          <ToolWorkspaceProvider
            tool={getTool("json-formatter")!}
            locale={locale}
          >
            <TextTarget />
          </ToolWorkspaceProvider>
        ) : null}
      </ToolHandoffProvider>
    </WorkspaceProvider>,
  );
}

describe("ContentRecommender", () => {
  beforeEach(() => {
    navigate.mockReset();
    pwaState.isOnline = true;
  });

  it("recognizes pasted JSON and carries it through the in-memory handoff", async () => {
    const user = userEvent.setup();
    renderRecommender("en", true);
    const content = '{"name":"Ada"}';
    fireEvent.change(screen.getByLabelText("Text to recognize"), {
      target: { value: content },
    });
    expect(screen.getByText("Detected as JSON")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: "Open with content: JSON Formatter",
      }),
    );
    expect(navigate).toHaveBeenCalledWith("/en/tools/json-formatter");
    await waitFor(() =>
      expect(screen.getByTestId("target-value")).toHaveTextContent(content),
    );
    expect(screen.getByLabelText("Text to recognize")).toHaveValue("");
  });

  it("does not create a handoff for tools that intentionally expose no port", async () => {
    const user = userEvent.setup();
    renderRecommender("en", true);
    fireEvent.change(screen.getByLabelText("Text to recognize"), {
      target: { value: '{"api_key":"secret"}' },
    });
    expect(
      screen.getByText("May contain sensitive content"),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Open tool: Secret Scanner" }),
    );
    expect(navigate).toHaveBeenCalledWith("/en/tools/secret-scanner");
    expect(screen.getByTestId("target-value")).toBeEmptyDOMElement();
  });

  it("keeps recommendations offline without promising an in-memory transfer", async () => {
    pwaState.isOnline = false;
    const user = userEvent.setup();
    renderRecommender("en", true);
    fireEvent.change(screen.getByLabelText("Text to recognize"), {
      target: { value: '{"offline":true}' },
    });
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Open with content: JSON Formatter",
      }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Open tool: JSON Formatter" }),
    );
    expect(navigate).toHaveBeenCalledWith("/en/tools/json-formatter");
    expect(screen.getByTestId("target-value")).toBeEmptyDOMElement();
  });

  it("rejects oversized content without retaining it", () => {
    renderRecommender();
    const input = screen.getByLabelText("Text to recognize");
    fireEvent.change(input, { target: { value: "界".repeat(22_000) } });
    expect(input).toHaveValue("");
    expect(screen.getByText(/Content exceeds 64 KiB/)).toBeInTheDocument();
  });

  it("explains unknown content and exposes localized recognition", () => {
    const view = renderRecommender();
    fireEvent.change(screen.getByLabelText("Text to recognize"), {
      target: { value: "ordinary prose without a known shape" },
    });
    expect(screen.getByText(/No reliable match yet/)).toBeInTheDocument();

    view.unmount();
    renderRecommender("zh");
    fireEvent.change(screen.getByLabelText("需要识别的文本"), {
      target: { value: "name,age\nAda,36" },
    });
    expect(screen.getByText("识别为 CSV 数据")).toBeInTheDocument();
  });
});
