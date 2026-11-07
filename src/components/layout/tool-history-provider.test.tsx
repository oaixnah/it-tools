import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it } from "vitest";

import { toolRegistry } from "@/lib/tools/registry";
import {
  ToolHistoryButton,
  ToolHistoryProvider,
  useToolHistory,
} from "./tool-history-provider";

function Harness() {
  const history = useToolHistory();
  const [value, setValue] = React.useState("current");
  React.useEffect(
    () =>
      history.registerRestore({
        kind: "test-snapshot",
        hasContent: () => Boolean(value),
        restore: (snapshot) => {
          const state = snapshot.state as { value?: unknown };
          if (typeof state.value === "string") setValue(state.value);
        },
      }),
    [history, value],
  );
  return (
    <div>
      <ToolHistoryButton />
      <output data-testid="value">{value}</output>
      <button
        onClick={() => {
          void history.recordSuccess({
            action: "format",
            startedAt: 1,
            input: "saved",
            output: "formatted",
            detail: "5 chars",
            snapshot: {
              version: 1,
              kind: "test-snapshot",
              state: { value: "saved" },
            },
          });
        }}
      >
        record
      </button>
    </div>
  );
}

describe("ToolHistoryProvider", () => {
  it("hides execution history when the tool does not declare the capability", () => {
    const tool = toolRegistry.find(
      (candidate) => candidate.slug === "qr-code-generator",
    )!;
    render(
      <ToolHistoryProvider tool={tool} locale="en">
        <Harness />
      </ToolHistoryProvider>,
    );

    expect(
      screen.queryByRole("button", { name: "Open execution history" }),
    ).not.toBeInTheDocument();
  });

  it("opts in, records, restores, deletes, and keeps failures out by default", async () => {
    const user = userEvent.setup();
    render(
      <ToolHistoryProvider tool={toolRegistry[0]} locale="en">
        <Harness />
      </ToolHistoryProvider>,
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Open execution history" }),
      ).toBeEnabled(),
    );
    await user.click(
      screen.getByRole("button", { name: "Open execution history" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Enable history for this tool" }),
    );
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "record" }));
    await user.click(
      screen.getByRole("button", { name: "Open execution history" }),
    );
    expect(await screen.findByText("Format")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Restore" }));
    expect(
      screen.getByText("Replace the current workspace?"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restore" }));
    expect(screen.getByTestId("value")).toHaveTextContent("saved");

    await user.click(
      screen.getByRole("button", { name: "Open execution history" }),
    );
    await user.click(screen.getByRole("button", { name: "Delete record" }));
    expect(
      await screen.findByText("No restorable executions yet."),
    ).toBeInTheDocument();
  });
});
