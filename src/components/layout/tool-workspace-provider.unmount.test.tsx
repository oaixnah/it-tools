import { render } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import type { WorkspaceDataStore } from "@/lib/workspace/workspace-data-storage";
import { toolRegistry } from "@/lib/tools/registry";
import {
  ToolHandoffProvider,
  ToolWorkspaceProvider,
} from "./tool-workspace-provider";
import { WorkspaceProvider } from "./workspace-preference-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/en/tools/json-formatter",
  useRouter: () => ({ push: vi.fn() }),
}));

const deferred = vi.hoisted(() => {
  let resolve!: (store: WorkspaceDataStore) => void;
  const promise = new Promise<WorkspaceDataStore>((next) => {
    resolve = next;
  });
  return { promise, resolve };
});

const close = vi.hoisted(() => vi.fn());

const store = {
  persistent: true,
  getDraft: vi.fn(async () => undefined),
  writeDraft: vi.fn(async () => ({ ok: false, reason: "unavailable" })),
  deleteDraft: vi.fn(async () => undefined),
  getSetting: vi.fn(async () => undefined),
  setSetting: vi.fn(async () => undefined),
  listPresets: vi.fn(async () => []),
  writePreset: vi.fn(async () => ({ ok: false, reason: "unavailable" })),
  removePreset: vi.fn(async () => undefined),
  close,
} as unknown as WorkspaceDataStore;

vi.mock("@/lib/workspace/workspace-data-storage", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/lib/workspace/workspace-data-storage")
    >();
  return {
    ...actual,
    createWorkspaceDataStore: vi.fn(() => deferred.promise),
  };
});

describe("ToolWorkspaceProvider lifecycle", () => {
  it("closes a persistent store that finishes opening after unmount", async () => {
    const tool = toolRegistry.find(
      (candidate) => candidate.slug === "json-formatter",
    )!;
    const view = render(
      <WorkspaceProvider>
        <ToolHandoffProvider>
          <ToolWorkspaceProvider tool={tool} locale="en">
            <div />
          </ToolWorkspaceProvider>
        </ToolHandoffProvider>
      </WorkspaceProvider>,
    );

    view.unmount();
    deferred.resolve(store);
    await new Promise((resolve) => window.setTimeout(resolve, 0));

    expect(close).toHaveBeenCalledOnce();
  });
});
