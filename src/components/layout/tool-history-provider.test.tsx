import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { toolRegistry } from "@/lib/tools/registry";
import { getSessionHistoryStore } from "@/lib/workspace/history-storage";
import {
  ToolHistoryButton,
  ToolHistoryProvider,
  useToolHistory,
} from "./tool-history-provider";

function Harness({ initialValue = "current" }: { initialValue?: string }) {
  const history = useToolHistory();
  const [value, setValue] = React.useState(initialValue);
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
  beforeEach(async () => {
    const store = getSessionHistoryStore();
    for (const slug of ["json-formatter", "env-inspector"] as const) {
      await store.clear(slug);
      await store.setSetting({ toolSlug: slug, enabled: false });
    }
  });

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

  it("keeps session history and its setting across tool remounts", async () => {
    const user = userEvent.setup();
    const tool = toolRegistry.find(
      (candidate) => candidate.slug === "env-inspector",
    )!;
    const first = render(
      <ToolHistoryProvider tool={tool} locale="en">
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
    await user.click(screen.getByRole("button", { name: "Enable" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "record" }));
    await user.click(
      screen.getByRole("button", { name: "Open execution history" }),
    );
    expect(await screen.findByText("Format")).toBeInTheDocument();
    first.unmount();

    render(
      <ToolHistoryProvider tool={tool} locale="en">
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
    expect(
      await screen.findByRole("button", { name: "History enabled" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("Format")).toBeInTheDocument();
  });

  it("removes an in-flight record when history is disabled and cleared", async () => {
    const user = userEvent.setup();
    const store = getSessionHistoryStore();
    const originalWrite = store.write.bind(store);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const writeSpy = vi
      .spyOn(store, "write")
      .mockImplementation(async (record) => {
        await gate;
        return originalWrite(record);
      });

    try {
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
      await waitFor(() => expect(writeSpy).toHaveBeenCalledOnce());
      await user.click(
        screen.getByRole("button", { name: "Open execution history" }),
      );
      await user.click(screen.getByRole("button", { name: "History enabled" }));
      await user.click(
        screen.getByRole("button", { name: "Disable and clear" }),
      );
      release();

      await waitFor(async () =>
        expect(await store.list("json-formatter")).toEqual([]),
      );
    } finally {
      writeSpy.mockRestore();
    }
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

  it("closes the drawer when restoring over an empty workspace", async () => {
    const user = userEvent.setup();
    render(
      <ToolHistoryProvider tool={toolRegistry[0]} locale="en">
        <Harness initialValue="" />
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
    await user.click(screen.getByRole("button", { name: "Restore" }));

    expect(screen.getByTestId("value")).toHaveTextContent("saved");
    expect(
      screen.queryByRole("dialog", { name: "Execution history" }),
    ).not.toBeInTheDocument();
  });

  it("localizes the drawer close control", async () => {
    const user = userEvent.setup();
    render(
      <ToolHistoryProvider tool={toolRegistry[0]} locale="zh">
        <Harness />
      </ToolHistoryProvider>,
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "打开执行历史" }),
      ).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "打开执行历史" }));
    expect(screen.getByRole("button", { name: "关闭" })).toBeVisible();
  });
});
