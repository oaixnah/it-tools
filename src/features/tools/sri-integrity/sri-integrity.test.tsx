import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SriRequest, SriResult } from "@/lib/tools/sri-integrity/types";
import type { ToolExecutor } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { SriIntegrityTool } from "./sri-integrity";

const hooks = vi.hoisted(() => ({
  historyAdapter: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
  presetAdapter: null as null | {
    kind: string;
    version: number;
    capture: () => unknown;
    apply: (value: unknown) => boolean;
  },
  recordSuccess: vi.fn(async () => undefined),
}));

vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: hooks.recordSuccess,
    registerRestore: (adapter: typeof hooks.historyAdapter) => {
      hooks.historyAdapter = adapter;
      return () => {
        hooks.historyAdapter = null;
      };
    },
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
      useToolPresetAdapter: (adapter: typeof hooks.presetAdapter) => {
        hooks.presetAdapter = adapter;
      },
    };
  },
);

function responseFor(request: SriRequest): SriResult {
  const byteLength =
    request.input.kind === "file"
      ? request.input.bytes.byteLength
      : new TextEncoder().encode(request.input.text).byteLength;
  const fileName =
    request.input.kind === "file" ? request.input.fileName : undefined;
  if (request.mode === "generate") {
    const digests = request.algorithms.map((algorithm) => ({
      algorithm,
      digest: `${algorithm}-digest`,
      metadata: `${algorithm}-${algorithm}-digest`,
    }));
    return {
      mode: request.mode,
      digests,
      text: digests.map((digest) => digest.metadata).join(" "),
      byteLength,
      fileName,
      downloadName: "sri-integrity.txt",
    };
  }
  return {
    mode: request.mode,
    digests: [
      {
        algorithm: "sha512",
        digest: "actual",
        metadata: "sha512-actual",
      },
    ],
    text: "sha512-actual",
    byteLength,
    fileName,
    downloadName: "sri-integrity.txt",
    verification: {
      status: request.metadata.includes("actual") ? "matched" : "mismatched",
      strongestAlgorithm: "sha512",
      candidateCount: 1,
      ignoredTokenCount: 0,
    },
  };
}

function fakeExecutor() {
  const execute = vi.fn(async (request: SriRequest) => ({
    ok: true as const,
    value: responseFor(request),
  }));
  return { execute } satisfies ToolExecutor<SriRequest, SriResult>;
}

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.recordSuccess.mockClear();
});

afterEach(() => vi.restoreAllMocks());

describe("SriIntegrityTool", () => {
  it("generates SHA-384 metadata by default and captures only safe presets", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<SriIntegrityTool locale="en" executor={executor} />);

    await user.type(
      screen.getByLabelText("Resource text (UTF-8)"),
      "private asset",
    );
    await user.click(screen.getByRole("button", { name: "Generate metadata" }));

    await waitFor(() =>
      expect(screen.getByLabelText("Computed SRI metadata")).toHaveValue(
        "sha384-sha384-digest",
      ),
    );
    expect(screen.getByText("SRI metadata generated")).toBeVisible();
    expect(executor.execute).toHaveBeenCalledWith(
      {
        mode: "generate",
        input: { kind: "text", text: "private asset" },
        algorithms: ["sha384"],
      },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(hooks.presetAdapter?.capture()).toEqual({
      mode: "generate",
      inputKind: "text",
      algorithms: ["sha384"],
    });
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toContain(
      "private asset",
    );
  });

  it("selects multiple algorithms and verifies strongest metadata", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<SriIntegrityTool locale="en" executor={executor} />);

    await user.click(screen.getByLabelText("sha512"));
    await user.click(screen.getByRole("button", { name: "Generate metadata" }));
    await expect(
      screen.findByLabelText("Computed SRI metadata"),
    ).resolves.toHaveValue("sha384-sha384-digest sha512-sha512-digest");

    await chooseSelectOption(user, "Mode", "Verify");
    await user.type(screen.getByLabelText("SRI metadata"), "sha512-actual");
    await user.click(screen.getByRole("button", { name: "Verify metadata" }));
    await waitFor(() =>
      expect(screen.getByText("Strongest metadata matches")).toBeVisible(),
    );
    expect(screen.getByText(/Strongest algorithm: sha512/)).toBeVisible();
  });

  it("hashes file bytes without placing them in history records", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<SriIntegrityTool locale="en" executor={executor} />);

    await chooseSelectOption(user, "Input type", "File");
    await user.upload(
      screen.getByLabelText("Choose file"),
      new File(["PRIVATE_FILE_BYTES"], "asset.js"),
    );
    await user.click(screen.getByRole("button", { name: "Generate metadata" }));
    await waitFor(() => expect(hooks.recordSuccess).toHaveBeenCalledOnce());
    const request = vi.mocked(executor.execute).mock.calls[0]?.[0];
    expect(
      request?.input.kind === "file"
        ? new TextDecoder().decode(request.input.bytes)
        : "",
    ).toBe("PRIVATE_FILE_BYTES");
    expect(
      JSON.stringify(hooks.recordSuccess.mock.calls[0]?.[0]),
    ).not.toContain("PRIVATE_FILE_BYTES");
    expect(screen.getByText("Input bytes: 18 · asset.js")).toBeVisible();
  });

  it("localizes errors and cancels active calculations", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<SriRequest, SriResult> = {
      execute: (_request, options) =>
        new Promise((resolve) => {
          options?.signal?.addEventListener(
            "abort",
            () =>
              resolve({
                ok: false,
                error: { code: "CANCELLED", message: "cancelled" },
              }),
            { once: true },
          );
        }),
    };
    render(<SriIntegrityTool locale="zh" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "生成 metadata" }));
    await user.click(screen.getByRole("button", { name: "取消" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("SRI 计算已取消"),
    );
  });

  it("restores session text, metadata, settings, and result", () => {
    render(<SriIntegrityTool locale="en" executor={fakeExecutor()} />);
    const restored = responseFor({
      mode: "verify",
      input: { kind: "text", text: "restored asset" },
      metadata: "sha512-wrong",
    });

    act(() =>
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "sri-integrity",
        state: {
          settings: {
            mode: "verify",
            inputKind: "text",
            algorithms: ["sha256", "sha512"],
          },
          sourceText: "restored asset",
          metadata: "sha512-wrong",
          result: restored,
        },
      }),
    );

    expect(screen.getByLabelText("Resource text (UTF-8)")).toHaveValue(
      "restored asset",
    );
    expect(screen.getByLabelText("SRI metadata")).toHaveValue("sha512-wrong");
    expect(screen.getByText("Strongest metadata does not match")).toBeVisible();
  });
});
