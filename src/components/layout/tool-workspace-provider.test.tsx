import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";

import { WorkspaceTextarea } from "@/features/tools/workspace-fields";
import { toolRegistry, type RegisteredTool } from "@/lib/tools/registry";
import { createSavedWorkflow } from "@/lib/workspace/saved-workflows";
import type { ToolHandoff } from "@/lib/workspace/handoff";
import { getSessionWorkspaceDataStore } from "@/lib/workspace/workspace-data-storage";
import {
  SavedWorkflowRunProvider,
  useSavedWorkflowRun,
} from "./saved-workflow-run-provider";
import {
  ToolHandoffProvider,
  ToolWorkflowRunBar,
  ToolWorkspaceButton,
  ToolWorkspaceProvider,
  isFreshToolTextHandoff,
  useToolFileInput,
  useToolFileOutput,
  useToolHandoffSender,
  useToolPresetAdapter,
  useToolTextOutput,
} from "./tool-workspace-provider";
import { WorkspaceProvider } from "./workspace-preference-provider";

const { pathname, push } = vi.hoisted(() => ({
  pathname: { value: "/en/tools/json-formatter" },
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => pathname.value,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function PresetRegistration({
  compact,
  setCompact,
}: {
  compact: boolean;
  setCompact: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  useToolPresetAdapter({
    kind: "test-settings",
    version: 1,
    capture: () => ({ compact }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = (value as Record<string, unknown>).compact;
      if (typeof next !== "boolean") return false;
      setCompact(next);
      return true;
    },
  });
  return null;
}

function Harness({
  initialInput = "initial input",
  output = "",
  withPreset = true,
}: {
  initialInput?: string;
  output?: string;
  withPreset?: boolean;
}) {
  const [input, setInput] = React.useState(initialInput);
  const [compact, setCompact] = React.useState(false);
  useToolTextOutput(output);
  return (
    <>
      {withPreset ? (
        <PresetRegistration compact={compact} setCompact={setCompact} />
      ) : null}
      <ToolWorkspaceButton />
      <WorkspaceTextarea
        aria-label="primary input"
        value={input}
        onChange={(event) => setInput(event.target.value)}
      />
      <button onClick={() => setCompact((value) => !value)}>
        compact: {String(compact)}
      </button>
    </>
  );
}

function WorkspaceHarness({
  initialInput = "initial input",
}: {
  initialInput?: string;
}) {
  return (
    <WorkspaceProvider>
      <ToolHandoffProvider>
        <ToolWorkspaceProvider tool={toolRegistry[0]} locale="en">
          <Harness initialInput={initialInput} />
        </ToolWorkspaceProvider>
      </ToolHandoffProvider>
    </WorkspaceProvider>
  );
}

function HandoffSeeder({ handoff }: { handoff: ToolHandoff }) {
  const setHandoff = useToolHandoffSender();
  return <button onClick={() => setHandoff(handoff)}>seed handoff</button>;
}

function ImportedDraftHarness() {
  const [input, setInput] = React.useState("IMPORTED_PRIVATE_42");
  const [imported, setImported] = React.useState(true);
  return (
    <WorkspaceProvider>
      <ToolHandoffProvider>
        <ToolWorkspaceProvider tool={toolRegistry[0]} locale="en">
          <ToolWorkspaceButton />
          <WorkspaceTextarea
            aria-label="imported input"
            value={input}
            workspacePersistenceDisabled={imported}
            onChange={(event) => {
              setInput(event.target.value);
              setImported(false);
            }}
          />
        </ToolWorkspaceProvider>
      </ToolHandoffProvider>
    </WorkspaceProvider>
  );
}

function ToolHarness({
  slug,
  initialInput,
  output,
  sensitivity,
  withPreset,
}: {
  slug: "json-formatter" | "yaml-formatter" | "jose-inspector";
  initialInput?: string;
  output?: string;
  sensitivity?: "normal" | "personal" | "secret";
  withPreset?: boolean;
}) {
  const registered = toolRegistry.find((tool) => tool.slug === slug)!;
  const tool = (
    sensitivity ? { ...registered, sensitivity } : registered
  ) as RegisteredTool;
  return (
    <WorkspaceProvider>
      <ToolWorkspaceProvider key={tool.slug} tool={tool} locale="en">
        <Harness
          initialInput={initialInput}
          output={output}
          withPreset={withPreset}
        />
      </ToolWorkspaceProvider>
    </WorkspaceProvider>
  );
}

function FileHarness({
  initialFile = null,
  output = null,
}: {
  initialFile?: File | null;
  output?: { blob: Blob; fileName: string; mediaType: string } | null;
}) {
  const [file, setFile] = React.useState<File | null>(initialFile);
  useToolFileInput(file, setFile);
  useToolFileOutput(output);
  return (
    <>
      <ToolWorkspaceButton />
      <p>{file ? `Selected file: ${file.name}` : "No selected file"}</p>
    </>
  );
}

function FileToolHarness({
  slug,
  initialFile,
  output,
}: {
  slug:
    | "image-resizer"
    | "image-compressor"
    | "image-format-converter"
    | "image-crop-rotate"
    | "pdf-metadata-inspector"
    | "pdf-metadata-remover"
    | "pdf-text-watermark"
    | "file-type-inspector"
    | "text-encoding-inspector"
    | "hex-viewer"
    | "archive-inspector"
    | "archive-creator"
    | "archive-entry-extractor";
  initialFile?: File | null;
  output?: { blob: Blob; fileName: string; mediaType: string } | null;
}) {
  const tool = toolRegistry.find((candidate) => candidate.slug === slug)!;
  return (
    <WorkspaceProvider>
      <ToolWorkspaceProvider key={tool.slug} tool={tool} locale="en">
        <FileHarness initialFile={initialFile} output={output} />
      </ToolWorkspaceProvider>
    </WorkspaceProvider>
  );
}

const guidedWorkflow = createSavedWorkflow(
  "JSON release path",
  ["json-formatter", "yaml-formatter"],
  {
    createId: (() => {
      let counter = 0;
      return () => {
        counter += 1;
        return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
      };
    })(),
    now: 1_800_000_000_000,
  },
);
if (!guidedWorkflow.ok) throw new Error(guidedWorkflow.error.message);

function GuidedRunStarter() {
  const { startRun } = useSavedWorkflowRun();
  return (
    <button onClick={() => startRun(guidedWorkflow.value)}>
      Start guided run
    </button>
  );
}

function GuidedToolHarness({
  slug,
  initialInput = "",
  output = "",
}: {
  slug: "json-formatter" | "yaml-formatter";
  initialInput?: string;
  output?: string;
}) {
  const tool = toolRegistry.find((candidate) => candidate.slug === slug)!;
  return (
    <WorkspaceProvider>
      <ToolWorkspaceProvider key={slug} tool={tool} locale="en">
        <ToolWorkflowRunBar tool={tool} locale="en" />
        <Harness initialInput={initialInput} output={output} />
      </ToolWorkspaceProvider>
    </WorkspaceProvider>
  );
}

describe("ToolWorkspaceProvider", () => {
  beforeEach(async () => {
    pathname.value = "/en/tools/json-formatter";
    push.mockReset();
    vi.mocked(toast.error).mockReset();
    const store = getSessionWorkspaceDataStore();
    for (const slug of ["json-formatter", "yaml-formatter"] as const) {
      await store.deleteDraft(slug);
      await store.setSetting({ toolSlug: slug, enabled: false });
      for (const preset of await store.listPresets(slug)) {
        await store.removePreset(preset.id);
      }
    }
  });

  it("rejects malformed, future, and expired handoff snapshots", () => {
    const now = 1_000_000;
    const valid = {
      version: 1 as const,
      sourceTool: "json-formatter" as const,
      outputPortId: "primary-text-output",
      text: "result",
      format: "json",
      createdAt: now,
    };
    expect(isFreshToolTextHandoff(valid, now)).toBe(true);
    expect(
      isFreshToolTextHandoff({ ...valid, sourceTool: "home-discovery" }, now),
    ).toBe(true);
    expect(isFreshToolTextHandoff(null, now)).toBe(false);
    expect(isFreshToolTextHandoff({ ...valid, version: 2 }, now)).toBe(false);
    expect(
      isFreshToolTextHandoff({ ...valid, sourceTool: "missing" }, now),
    ).toBe(false);
    expect(isFreshToolTextHandoff({ ...valid, createdAt: now + 1 }, now)).toBe(
      false,
    );
    expect(
      isFreshToolTextHandoff({ ...valid, createdAt: now - 600_001 }, now),
    ).toBe(false);
  });

  it("opts into automatic drafts and restores an empty primary text input", async () => {
    const user = userEvent.setup();
    const view = render(<WorkspaceHarness initialInput="" />);
    await user.click(
      screen.getByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "Enable drafts" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    const input = screen.getByRole("textbox", { name: "primary input" });
    await user.clear(input);
    await user.type(input, "saved draft");
    await waitFor(
      async () =>
        expect(
          (await getSessionWorkspaceDataStore().getDraft("json-formatter"))
            ?.text,
        ).toBe("saved draft"),
      { timeout: 2_000 },
    );

    view.unmount();
    render(<WorkspaceHarness initialInput="" />);
    expect(
      await screen.findByDisplayValue("saved draft", {}, { timeout: 2_000 }),
    ).toBeVisible();
  });

  it("keeps a non-empty current input instead of restoring an older draft", async () => {
    const store = getSessionWorkspaceDataStore();
    await store.setSetting({ toolSlug: "json-formatter", enabled: true });
    await store.writeDraft({
      toolSlug: "json-formatter",
      adapterVersion: 1,
      text: "older draft",
      updatedAt: Date.now(),
    });

    render(<WorkspaceHarness initialInput="current input" />);

    const input = await screen.findByDisplayValue("current input");
    await new Promise((resolve) => window.setTimeout(resolve, 800));
    expect(input).toHaveValue("current input");
    expect(
      (await getSessionWorkspaceDataStore().getDraft("json-formatter"))?.text,
    ).toBe("current input");
  });

  it("does not apply a same-source handoff to the source tool or a later target", async () => {
    const user = userEvent.setup();
    const handoff: ToolHandoff = {
      version: 1,
      sourceTool: "json-formatter",
      outputPortId: "primary-text-output",
      text: "stale handoff",
      createdAt: Date.now() - 30_000,
    };
    const view = render(
      <ToolHandoffProvider>
        <HandoffSeeder handoff={handoff} />
        <ToolHarness slug="json-formatter" initialInput="current input" />
      </ToolHandoffProvider>,
    );

    await user.click(screen.getByRole("button", { name: "seed handoff" }));
    expect(screen.getByDisplayValue("current input")).toBeVisible();

    view.rerender(
      <ToolHandoffProvider>
        <HandoffSeeder handoff={handoff} />
        <ToolHarness slug="yaml-formatter" initialInput="" />
      </ToolHandoffProvider>,
    );

    await new Promise((resolve) => window.setTimeout(resolve, 200));
    expect(screen.getByRole("textbox", { name: "primary input" })).toHaveValue(
      "",
    );
  });

  it("keeps local edits when another tab updates the same draft", async () => {
    const user = userEvent.setup();
    render(<WorkspaceHarness />);
    await user.click(
      screen.getByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "Enable drafts" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    const input = screen.getByRole("textbox", { name: "primary input" });
    await user.clear(input);
    await user.type(input, "local edit");

    await getSessionWorkspaceDataStore().writeDraft({
      toolSlug: "json-formatter",
      adapterVersion: 1,
      text: "remote draft",
      updatedAt: Date.now() + 1_000,
    });
    const signal = JSON.stringify({
      toolSlug: "json-formatter",
      nonce: "remote",
    });
    window.localStorage.setItem("it-tools-workspace-data-signal-v1", signal);
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "it-tools-workspace-data-signal-v1",
        newValue: signal,
      }),
    );

    await new Promise((resolve) => window.setTimeout(resolve, 300));
    expect(input).toHaveValue("local edit");
  });

  it("does not recreate a deleted draft while the input is unchanged", async () => {
    const user = userEvent.setup();
    render(<WorkspaceHarness />);
    await user.click(
      screen.getByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "Enable drafts" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    const input = screen.getByRole("textbox", { name: "primary input" });
    await user.clear(input);
    await user.type(input, "personal draft");
    await waitFor(
      async () =>
        expect(
          (await getSessionWorkspaceDataStore().getDraft("json-formatter"))
            ?.text,
        ).toBe("personal draft"),
      { timeout: 2_000 },
    );

    await user.click(
      screen.getByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "Delete draft" }));
    await new Promise((resolve) => window.setTimeout(resolve, 700));
    expect(
      await getSessionWorkspaceDataStore().getDraft("json-formatter"),
    ).toBeUndefined();
  });

  it("pauses draft capture for an unedited import and resumes after editing", async () => {
    const user = userEvent.setup();
    render(<ImportedDraftHarness />);
    await user.click(
      screen.getByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "Enable drafts" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    await new Promise((resolve) => window.setTimeout(resolve, 700));
    expect(
      await getSessionWorkspaceDataStore().getDraft("json-formatter"),
    ).toBeUndefined();

    const input = screen.getByRole("textbox", { name: "imported input" });
    await user.type(input, " edited");
    await waitFor(
      async () =>
        expect(
          (await getSessionWorkspaceDataStore().getDraft("json-formatter"))
            ?.text,
        ).toBe("IMPORTED_PRIVATE_42 edited"),
      { timeout: 2_000 },
    );
  });

  it("stores only declared preset settings and applies an updated preset", async () => {
    const user = userEvent.setup();
    render(<WorkspaceHarness />);
    await user.click(screen.getByRole("button", { name: /compact: false/ }));
    await user.click(
      screen.getByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("tab", { name: "Presets" }));
    await user.type(screen.getByPlaceholderText("Preset name"), "Compact");
    await user.click(
      screen.getByRole("button", { name: "Save or update current settings" }),
    );
    const [preset] =
      await getSessionWorkspaceDataStore().listPresets("json-formatter");
    expect(preset?.state).toEqual({ compact: true });
    expect(JSON.stringify(preset)).not.toContain("initial input");

    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: /compact: true/ }));
    await user.click(
      screen.getByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("tab", { name: "Presets" }));
    await user.click(screen.getByRole("button", { name: "Apply preset" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: /compact: true/ })).toBeVisible();
  });

  it("requires confirmation for personal drafts and can disable and delete them", async () => {
    const user = userEvent.setup();
    render(
      <ToolHandoffProvider>
        <ToolHarness slug="json-formatter" sensitivity="personal" />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "Enable drafts" }));
    expect(
      screen.getByRole("heading", { name: "Confirm local draft storage" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Enable" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.change(screen.getByRole("textbox", { name: "primary input" }), {
      target: { value: "personal draft" },
    });
    await waitFor(
      async () =>
        expect(
          (await getSessionWorkspaceDataStore().getDraft("json-formatter"))
            ?.text,
        ).toBe("personal draft"),
      { timeout: 2_000 },
    );
    await user.click(
      screen.getByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "Delete draft" }));
    await waitFor(async () =>
      expect(
        await getSessionWorkspaceDataStore().getDraft("json-formatter"),
      ).toBeUndefined(),
    );
    await user.click(screen.getByRole("button", { name: "Disable drafts" }));
    expect(
      await getSessionWorkspaceDataStore().getSetting("json-formatter"),
    ).toEqual({
      toolSlug: "json-formatter",
      enabled: false,
    });
  });

  it("keeps secret drafts in the session store and reports oversized input", async () => {
    const user = userEvent.setup();
    render(
      <ToolHandoffProvider>
        <ToolHarness slug="jose-inspector" />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    expect(screen.getByText(/Current session only/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Enable drafts" }));
    await user.click(screen.getByRole("button", { name: "Enable" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.change(screen.getByRole("textbox", { name: "primary input" }), {
      target: { value: "x".repeat(256 * 1024) },
    });
    await waitFor(
      () =>
        expect(toast.error).toHaveBeenCalledWith(
          "The draft exceeds 256 KiB and was not saved.",
        ),
      {
        timeout: 2_000,
      },
    );
  });

  it("does not expose presets without a safe adapter", async () => {
    const user = userEvent.setup();
    render(
      <ToolHandoffProvider>
        <ToolHarness slug="json-formatter" withPreset={false} />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("tab", { name: "Presets" }));
    expect(
      screen.getByText("This tool declares no safe preset fields."),
    ).toBeVisible();
    expect(
      screen.queryByPlaceholderText("Preset name"),
    ).not.toBeInTheDocument();
  });

  it("updates and removes a same-name preset and rejects incompatible snapshots", async () => {
    const store = getSessionWorkspaceDataStore();
    await store.writePreset({
      id: "incompatible",
      toolSlug: "json-formatter",
      name: "Wrong version",
      kind: "test-settings",
      adapterVersion: 2,
      state: { compact: true },
      updatedAt: 1,
    });
    const user = userEvent.setup();
    render(<WorkspaceHarness />);
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("tab", { name: "Presets" }));
    await user.click(screen.getByRole("button", { name: "Apply preset" }));
    expect(toast.error).toHaveBeenCalledWith(
      "This workspace data is incompatible with the current tool.",
    );
    await user.click(screen.getByRole("button", { name: "Delete preset" }));
    await waitFor(async () =>
      expect(await store.listPresets("json-formatter")).toEqual([]),
    );
  });

  it("hands text to an empty target without persistence", async () => {
    const user = userEvent.setup();
    const view = render(
      <ToolHandoffProvider>
        <ToolHarness slug="json-formatter" output="handoff result" />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "YAML Formatter" }));
    expect(push).toHaveBeenCalledWith("/en/tools/yaml-formatter");

    view.rerender(
      <ToolHandoffProvider>
        <ToolHarness slug="yaml-formatter" initialInput="" />
      </ToolHandoffProvider>,
    );
    expect(await screen.findByDisplayValue("handoff result")).toBeVisible();
  });

  it("prefers a pending handoff over an existing draft", async () => {
    const user = userEvent.setup();
    const store = getSessionWorkspaceDataStore();
    await store.setSetting({ toolSlug: "yaml-formatter", enabled: true });
    await store.writeDraft({
      toolSlug: "yaml-formatter",
      adapterVersion: 1,
      text: "old draft",
      updatedAt: Date.now(),
    });

    const view = render(
      <ToolHandoffProvider>
        <ToolHarness slug="json-formatter" output="handoff result" />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "YAML Formatter" }));
    view.rerender(
      <ToolHandoffProvider>
        <ToolHarness slug="yaml-formatter" initialInput="" />
      </ToolHandoffProvider>,
    );

    expect(await screen.findByDisplayValue("handoff result")).toBeVisible();
    expect(screen.queryByDisplayValue("old draft")).not.toBeInTheDocument();
  });

  it("dismisses the overwrite prompt when closed and does not reopen it", async () => {
    const user = userEvent.setup();
    const view = render(
      <ToolHandoffProvider>
        <ToolHarness slug="json-formatter" output="replacement" />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "YAML Formatter" }));
    view.rerender(
      <ToolHandoffProvider>
        <ToolHarness slug="yaml-formatter" initialInput="occupied" />
      </ToolHandoffProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Replace target input?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(
      screen.queryByRole("heading", { name: "Replace target input?" }),
    ).not.toBeInTheDocument();

    await user.type(screen.getByDisplayValue("occupied"), "x");
    await new Promise((resolve) => window.setTimeout(resolve, 100));
    expect(
      screen.queryByRole("heading", { name: "Replace target input?" }),
    ).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("occupiedx")).toBeVisible();
  });

  it("guides an in-memory workflow through explicit handoff and completion", async () => {
    const user = userEvent.setup();
    const view = render(
      <ToolHandoffProvider>
        <SavedWorkflowRunProvider>
          <GuidedRunStarter />
          <GuidedToolHarness slug="json-formatter" output="guided result" />
        </SavedWorkflowRunProvider>
      </ToolHandoffProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Start guided run" }));
    const progress = screen.getByRole("region", {
      name: "Workflow progress: JSON release path",
    });
    expect(progress).toHaveTextContent("Step 1 of 2");
    expect(progress).toHaveTextContent("Next: YAML Formatter");
    await user.click(
      within(progress).getByRole("button", { name: "Send to YAML Formatter" }),
    );
    expect(push).toHaveBeenCalledWith("/en/tools/yaml-formatter");

    pathname.value = "/en/tools/yaml-formatter";
    view.rerender(
      <ToolHandoffProvider>
        <SavedWorkflowRunProvider>
          <GuidedRunStarter />
          <GuidedToolHarness slug="yaml-formatter" />
        </SavedWorkflowRunProvider>
      </ToolHandoffProvider>,
    );
    expect(await screen.findByDisplayValue("guided result")).toBeVisible();
    const finalProgress = screen.getByRole("region", {
      name: "Workflow progress: JSON release path",
    });
    expect(finalProgress).toHaveTextContent("Step 2 of 2");
    await user.click(
      within(finalProgress).getByRole("button", { name: "Finish workflow" }),
    );
    expect(
      screen.queryByRole("region", {
        name: "Workflow progress: JSON release path",
      }),
    ).not.toBeInTheDocument();
  });

  it("does not advance the guided workflow when the target discards the handoff", async () => {
    const user = userEvent.setup();
    const view = render(
      <ToolHandoffProvider>
        <SavedWorkflowRunProvider>
          <GuidedRunStarter />
          <GuidedToolHarness slug="json-formatter" output="guided result" />
        </SavedWorkflowRunProvider>
      </ToolHandoffProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Start guided run" }));
    await user.click(
      within(
        screen.getByRole("region", {
          name: "Workflow progress: JSON release path",
        }),
      ).getByRole("button", { name: "Send to YAML Formatter" }),
    );

    pathname.value = "/en/tools/yaml-formatter";
    view.rerender(
      <ToolHandoffProvider>
        <SavedWorkflowRunProvider>
          <GuidedRunStarter />
          <GuidedToolHarness slug="yaml-formatter" initialInput="occupied" />
        </SavedWorkflowRunProvider>
      </ToolHandoffProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Replace target input?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Discard handoff" }));

    const progress = screen.getByRole("region", {
      name: "Workflow progress: JSON release path",
    });
    expect(progress).toHaveTextContent("Step 1 of 2");
    expect(progress).toHaveTextContent("Workflow paused on another tool");
    expect(progress).not.toHaveTextContent("Step 2 of 2");
  });

  it("asks before replacing non-empty target input and supports discard", async () => {
    const user = userEvent.setup();
    const view = render(
      <ToolHandoffProvider>
        <ToolHarness slug="json-formatter" output="replacement" />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "YAML Formatter" }));
    view.rerender(
      <ToolHandoffProvider>
        <ToolHarness slug="yaml-formatter" initialInput="occupied" />
      </ToolHandoffProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Replace target input?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Discard handoff" }));
    expect(screen.getByDisplayValue("occupied")).toBeVisible();
  });

  it("asks before replacing non-empty target input and applies on confirmation", async () => {
    const user = userEvent.setup();
    const view = render(
      <ToolHandoffProvider>
        <ToolHarness slug="json-formatter" output="replacement" />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(screen.getByRole("button", { name: "YAML Formatter" }));
    view.rerender(
      <ToolHandoffProvider>
        <ToolHarness slug="yaml-formatter" initialInput="occupied" />
      </ToolHandoffProvider>,
    );
    await user.click(await screen.findByRole("button", { name: "Replace" }));
    expect(screen.getByDisplayValue("replacement")).toBeVisible();
  });

  it("hands an image file to a compatible empty tool without persistence", async () => {
    const user = userEvent.setup();
    const output = {
      blob: new Blob(["jpeg-result"], { type: "image/jpeg" }),
      fileName: "resized-image.jpg",
      mediaType: "image/jpeg",
    };
    const view = render(
      <ToolHandoffProvider>
        <FileToolHarness slug="image-resizer" output={output} />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    expect(screen.getByText("resized-image.jpg")).toBeVisible();
    expect(screen.getByText(/Current app memory only/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "PDF Merger" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Image Compressor" }));
    expect(push).toHaveBeenCalledWith("/en/tools/image-compressor");

    view.rerender(
      <ToolHandoffProvider>
        <FileToolHarness slug="image-compressor" />
      </ToolHandoffProvider>,
    );
    expect(
      await screen.findByText("Selected file: resized-image.jpg"),
    ).toBeVisible();
  });

  it("requires confirmation before replacing a selected file", async () => {
    const user = userEvent.setup();
    const output = {
      blob: new Blob(["webp-result"], { type: "image/webp" }),
      fileName: "converted-image.webp",
      mediaType: "image/webp",
    };
    const view = render(
      <ToolHandoffProvider>
        <FileToolHarness slug="image-format-converter" output={output} />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Image Crop & Rotate" }),
    );
    view.rerender(
      <ToolHandoffProvider>
        <FileToolHarness
          slug="image-crop-rotate"
          initialFile={new File(["old"], "existing.png", { type: "image/png" })}
        />
      </ToolHandoffProvider>,
    );
    expect(
      await screen.findByText(/already has a file.*replaces it in memory/i),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Replace" }));
    expect(
      await screen.findByText("Selected file: converted-image.webp"),
    ).toBeVisible();
  });

  it("hands a processed PDF to a compatible empty inspector", async () => {
    const user = userEvent.setup();
    const output = {
      blob: new Blob(["%PDF-cleared"], { type: "application/pdf" }),
      fileName: "metadata-cleared.pdf",
      mediaType: "application/pdf",
    };
    const view = render(
      <ToolHandoffProvider>
        <FileToolHarness slug="pdf-metadata-remover" output={output} />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    expect(screen.getByText("metadata-cleared.pdf")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Image Compressor" }),
    ).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "PDF Metadata Inspector" }),
    );
    expect(push).toHaveBeenCalledWith("/en/tools/pdf-metadata-inspector");

    view.rerender(
      <ToolHandoffProvider>
        <FileToolHarness slug="pdf-metadata-inspector" />
      </ToolHandoffProvider>,
    );
    expect(
      await screen.findByText("Selected file: metadata-cleared.pdf"),
    ).toBeVisible();
  });

  it("hides PDF targets that cannot accept the actual result size", async () => {
    const user = userEvent.setup();
    const oversized = new Blob(["%PDF-large"], { type: "application/pdf" });
    Object.defineProperty(oversized, "size", {
      value: 25 * 1024 * 1024 + 1,
    });
    render(
      <ToolHandoffProvider>
        <FileToolHarness
          slug="pdf-text-watermark"
          output={{
            blob: oversized,
            fileName: "watermarked.pdf",
            mediaType: "application/pdf",
          }}
        />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    expect(
      screen.queryByRole("button", { name: "PDF Metadata Inspector" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "PDF Metadata Remover" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: /All compatible tools/ }),
    ).toHaveTextContent("3");
  });

  it("offers Archive Creator as a cross-format destination", async () => {
    const user = userEvent.setup();
    const output = {
      blob: new Blob(["jpeg-result"], { type: "image/jpeg" }),
      fileName: "resized-image.jpg",
      mediaType: "image/jpeg",
    };
    const view = render(
      <ToolHandoffProvider>
        <FileToolHarness slug="image-resizer" output={output} />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Search compatible tools" }),
      "archive creator",
    );
    await user.click(screen.getByRole("button", { name: "Archive Creator" }));
    expect(push).toHaveBeenCalledWith("/en/tools/archive-creator");

    view.rerender(
      <ToolHandoffProvider>
        <FileToolHarness slug="archive-creator" />
      </ToolHandoffProvider>,
    );
    expect(
      await screen.findByText("Selected file: resized-image.jpg"),
    ).toBeVisible();
  });

  it("hands a created archive to the extractor", async () => {
    const user = userEvent.setup();
    const output = {
      blob: new Blob(["zip-result"], { type: "application/zip" }),
      fileName: "archive.zip",
      mediaType: "application/zip",
    };
    const view = render(
      <ToolHandoffProvider>
        <FileToolHarness slug="archive-creator" output={output} />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    expect(
      screen.getByRole("button", { name: "Archive Inspector" }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Archive Entry Extractor" }),
    );
    expect(push).toHaveBeenCalledWith("/en/tools/archive-entry-extractor");

    view.rerender(
      <ToolHandoffProvider>
        <FileToolHarness slug="archive-entry-extractor" />
      </ToolHandoffProvider>,
    );
    expect(await screen.findByText("Selected file: archive.zip")).toBeVisible();
  });

  it("offers an extracted binary to all three file inspectors", async () => {
    const user = userEvent.setup();
    const output = {
      blob: new Blob(["private extracted bytes"], {
        type: "application/octet-stream",
      }),
      fileName: "extracted-entry.bin",
      mediaType: "application/octet-stream",
    };
    const view = render(
      <ToolHandoffProvider>
        <FileToolHarness slug="archive-entry-extractor" output={output} />
      </ToolHandoffProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Open continuous workspace" }),
    );
    await user.click(
      screen.getByRole("button", { name: /All compatible tools/ }),
    );
    expect(
      screen.getByRole("button", { name: "File Type Inspector" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Text Encoding Inspector" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Hex Viewer" }));
    expect(push).toHaveBeenCalledWith("/en/tools/hex-viewer");

    view.rerender(
      <ToolHandoffProvider>
        <FileToolHarness slug="hex-viewer" />
      </ToolHandoffProvider>,
    );
    expect(
      await screen.findByText("Selected file: extracted-entry.bin"),
    ).toBeVisible();
  });
});
