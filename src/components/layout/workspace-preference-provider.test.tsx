import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { workspaceStorageKey } from "@/lib/workspace/storage";
import {
  WorkspaceProvider,
  useWorkspace,
} from "./workspace-preference-provider";

function Harness() {
  const { state, ready, isFavorite, toggleFavorite, recordVisit, clearRecent } =
    useWorkspace();
  return (
    <div>
      <output data-testid="ready">{String(ready)}</output>
      <output data-testid="favorite">
        {String(isFavorite("json-formatter"))}
      </output>
      <output data-testid="recent">
        {state.recent.map((item) => item.slug).join(",")}
      </output>
      <button onClick={() => toggleFavorite("json-formatter")}>favorite</button>
      <button onClick={() => recordVisit("json-formatter")}>visit</button>
      <button onClick={clearRecent}>clear</button>
    </div>
  );
}

function renderHarness() {
  return render(
    <WorkspaceProvider>
      <Harness />
    </WorkspaceProvider>,
  );
}

describe("WorkspaceProvider", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    const storage: Storage = {
      get length() {
        return values.size;
      },
      clear: () => values.clear(),
      getItem: (key) => values.get(key) ?? null,
      key: (index) => [...values.keys()][index] ?? null,
      removeItem: (key) => {
        values.delete(key);
      },
      setItem: (key, value) => {
        values.set(key, String(value));
      },
    };
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: storage,
    });
  });

  it("loads, updates, persists, and clears workspace state", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      workspaceStorageKey,
      JSON.stringify({
        version: 1,
        favorites: ["json-formatter"],
        recent: [{ slug: "yaml-formatter", visitedAt: 1 }],
      }),
    );
    renderHarness();

    await waitFor(() =>
      expect(screen.getByTestId("ready")).toHaveTextContent("true"),
    );
    expect(screen.getByTestId("favorite")).toHaveTextContent("true");
    expect(screen.getByTestId("recent")).toHaveTextContent("yaml-formatter");

    await user.click(screen.getByRole("button", { name: "visit" }));
    expect(screen.getByTestId("recent")).toHaveTextContent("json-formatter");
    await user.click(screen.getByRole("button", { name: "clear" }));
    expect(screen.getByTestId("recent")).toBeEmptyDOMElement();
    await user.click(screen.getByRole("button", { name: "favorite" }));
    expect(screen.getByTestId("favorite")).toHaveTextContent("false");
    expect(
      JSON.parse(window.localStorage.getItem(workspaceStorageKey)!),
    ).toEqual({ version: 1, favorites: [], recent: [] });
  });

  it("synchronizes storage changes from another tab", async () => {
    renderHarness();
    await waitFor(() =>
      expect(screen.getByTestId("ready")).toHaveTextContent("true"),
    );

    fireEvent(
      window,
      new StorageEvent("storage", {
        key: workspaceStorageKey,
        newValue: JSON.stringify({
          version: 1,
          favorites: ["json-formatter"],
          recent: [],
        }),
      }),
    );

    expect(screen.getByTestId("favorite")).toHaveTextContent("true");
  });

  it("keeps session state when localStorage writes fail", async () => {
    const user = userEvent.setup();
    const setItem = vi
      .spyOn(window.localStorage, "setItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    renderHarness();
    await waitFor(() =>
      expect(screen.getByTestId("ready")).toHaveTextContent("true"),
    );

    await user.click(screen.getByRole("button", { name: "favorite" }));
    expect(screen.getByTestId("favorite")).toHaveTextContent("true");
    setItem.mockRestore();
  });
});
