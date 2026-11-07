import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MemorySavedWorkflowStore } from "@/lib/workspace/saved-workflow-storage";
import {
  createSavedWorkflow,
  serializeSavedWorkflowArtifact,
} from "@/lib/workspace/saved-workflows";
import { SavedWorkflowsWorkbench } from "./saved-workflows-workbench";

const hooks = vi.hoisted(() => ({
  navigate: vi.fn(),
  startRun: vi.fn(() => "#it-tools-workflow-run=test"),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: hooks.toastSuccess },
}));

vi.mock("@/components/layout/offline-link", () => ({
  OfflineLink: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
  usePwaNavigation: () => hooks.navigate,
}));

vi.mock("@/components/layout/saved-workflow-run-provider", () => ({
  useSavedWorkflowRun: () => ({ startRun: hooks.startRun }),
}));

vi.mock("./workflow-sync-panel", () => ({
  WorkflowSyncPanel: () => <div data-testid="workflow-sync-panel" />,
}));

function uuidFactory(seed = 0) {
  let counter = seed;
  return () => {
    counter += 1;
    return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
  };
}

async function chooseTool(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.click(screen.getByRole("combobox"));
  await user.click(await screen.findByRole("option", { name }));
}

describe("SavedWorkflowsWorkbench", () => {
  beforeEach(() => {
    hooks.navigate.mockReset();
    hooks.startRun.mockClear();
    hooks.toastSuccess.mockReset();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it("creates, edits, and opens a compatible local workflow", async () => {
    const user = userEvent.setup();
    const store = new MemorySavedWorkflowStore();
    const storeFactory = async () => store;
    const createId = uuidFactory();
    render(
      <SavedWorkflowsWorkbench
        locale="en"
        storeFactory={storeFactory}
        createId={createId}
        now={() => 1_800_000_000_000}
      />,
    );

    expect(await screen.findByText("No workflows saved yet.")).toBeVisible();
    await user.type(screen.getByLabelText("Workflow name"), "JSON to YAML");
    await chooseTool(user, "JSON Formatter");
    await chooseTool(user, "YAML Formatter");
    await user.click(screen.getByRole("button", { name: "Save workflow" }));

    const card = await screen.findByRole("heading", { name: "JSON to YAML" });
    expect(card).toBeVisible();
    const [saved] = await store.listWorkflows();
    expect(saved).toMatchObject({
      name: "JSON to YAML",
      steps: [{ toolSlug: "json-formatter" }, { toolSlug: "yaml-formatter" }],
    });
    expect(Object.keys(saved!)).toEqual([
      "schemaVersion",
      "id",
      "name",
      "steps",
      "connections",
      "createdAt",
      "updatedAt",
    ]);
    expect(Object.keys(saved!.steps[0]!)).toEqual(["id", "toolSlug"]);

    const workflowCard = card.closest("li")!;
    await user.click(
      within(workflowCard).getByRole("button", { name: "Edit" }),
    );
    await user.clear(screen.getByLabelText("Workflow name"));
    await user.type(screen.getByLabelText("Workflow name"), "API cleanup");
    await user.click(screen.getByRole("button", { name: "Update workflow" }));
    expect(
      await screen.findByRole("heading", { name: "API cleanup" }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Start workflow" }));
    expect(hooks.startRun).toHaveBeenCalledWith(
      expect.objectContaining({ name: "API cleanup" }),
    );
    expect(hooks.navigate).toHaveBeenCalledWith(
      "/en/tools/json-formatter#it-tools-workflow-run=test",
    );
  });

  it("duplicates, exports, and deletes without exposing tool content", async () => {
    const user = userEvent.setup();
    const store = new MemorySavedWorkflowStore();
    const createId = uuidFactory(100);
    const workflow = createSavedWorkflow(
      "Reusable transform",
      ["json-formatter", "yaml-formatter"],
      { createId, now: 1_800_000_000_000 },
    );
    if (!workflow.ok) throw new Error(workflow.error.message);
    await store.writeWorkflow(workflow.value);
    const storeFactory = async () => store;
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const createObjectUrl = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:saved-workflow");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);

    render(
      <SavedWorkflowsWorkbench
        locale="en"
        storeFactory={storeFactory}
        createId={createId}
        now={() => 1_800_000_001_000}
      />,
    );
    const heading = await screen.findByRole("heading", {
      name: "Reusable transform",
    });
    const card = heading.closest("li")!;

    await user.click(within(card).getByRole("button", { name: "Export JSON" }));
    expect(createObjectUrl).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();

    await user.click(within(card).getByRole("button", { name: "Duplicate" }));
    expect(
      await screen.findByRole("heading", { name: "Reusable transform (copy)" }),
    ).toBeVisible();
    expect(await store.listWorkflows()).toHaveLength(2);

    await user.click(within(card).getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete workflow" }));
    await waitFor(async () =>
      expect(await store.listWorkflows()).toHaveLength(1),
    );
    expect(
      screen.queryByRole("heading", { name: "Reusable transform" }),
    ).not.toBeInTheDocument();
  });

  it("imports only a strict current-version artifact", async () => {
    const user = userEvent.setup();
    const store = new MemorySavedWorkflowStore();
    const createId = uuidFactory(200);
    const imported = createSavedWorkflow(
      "Imported path",
      ["json-formatter", "yaml-formatter"],
      { createId: uuidFactory(300), now: 1_800_000_000_000 },
    );
    if (!imported.ok) throw new Error(imported.error.message);
    const storeFactory = async () => store;
    render(
      <SavedWorkflowsWorkbench
        locale="en"
        storeFactory={storeFactory}
        createId={createId}
        now={() => 1_800_000_002_000}
      />,
    );
    await screen.findByText("No workflows saved yet.");

    const input = screen.getByLabelText("Import JSON");
    await user.upload(
      input,
      new File(
        [serializeSavedWorkflowArtifact(imported.value)],
        "workflow.json",
        { type: "application/json" },
      ),
    );
    expect(
      await screen.findByRole("heading", { name: "Imported path" }),
    ).toBeVisible();

    const artifact = JSON.parse(serializeSavedWorkflowArtifact(imported.value));
    artifact.toolInput = "must not be accepted";
    await user.upload(
      input,
      new File([JSON.stringify(artifact)], "unsafe.json", {
        type: "application/json",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Import failed");
    expect(await store.listWorkflows()).toHaveLength(1);
  });
});
