import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HashRequest, HashResult } from "@/lib/tools/hash-hmac/types";
import type {
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutor,
} from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { chooseSelectOption } from "@/test/select";
import { HashHmacWorkbench } from "./hash-hmac";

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
  recordSuccess: vi.fn(async (_entry: unknown) => undefined),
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

function resultFor(request: HashRequest): HashResult {
  const text = request.input.kind === "file" ? "file-digest" : "text-digest";
  return {
    mode: request.mode,
    algorithm: request.algorithm,
    outputEncoding: request.outputEncoding,
    digest: text,
    text,
    byteLength:
      request.input.kind === "file"
        ? request.input.bytes.byteLength
        : new TextEncoder().encode(request.input.text).byteLength,
    fileName:
      request.input.kind === "file" ? request.input.fileName : undefined,
    downloadName: "sha256.txt",
    match: request.expected?.trim() ? request.expected.trim() === text : null,
  };
}

function fakeExecutor() {
  const execute = vi.fn(async (request: HashRequest) => ({
    ok: true as const,
    value: resultFor(request),
  }));
  return { execute } satisfies ToolExecutor<HashRequest, HashResult>;
}

beforeEach(() => {
  hooks.historyAdapter = null;
  hooks.presetAdapter = null;
  hooks.recordSuccess.mockClear();
});

afterEach(() => vi.restoreAllMocks());

describe("HashHmacWorkbench", () => {
  it("calculates text HMACs while keeping the key out of presets and history", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<HashHmacWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Mode", "HMAC");
    await user.type(screen.getByLabelText("HMAC Key"), "super-secret-key");
    await user.type(screen.getByLabelText("UTF-8 text"), "private message");
    await user.type(
      screen.getByLabelText("Expected digest (optional)"),
      "text-digest",
    );
    await user.click(screen.getByRole("button", { name: "Calculate" }));

    await expect(screen.findByLabelText("Digest result")).resolves.toHaveValue(
      "text-digest",
    );
    expect(screen.getByText("Matches expected digest")).toBeVisible();
    expect(executor.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "hmac",
        key: { encoding: "text", value: "super-secret-key" },
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    const preset = hooks.presetAdapter?.capture();
    expect(preset).toEqual({
      mode: "hmac",
      algorithm: "SHA-256",
      inputKind: "text",
      outputEncoding: "hex",
      keyEncoding: "text",
    });
    expect(JSON.stringify(preset)).not.toContain("super-secret-key");
    expect(
      JSON.stringify(hooks.recordSuccess.mock.calls[0]?.[0]),
    ).not.toContain("super-secret-key");
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "hash",
        input: expect.objectContaining({
          mode: "hmac",
          inputKind: "text",
          byteLength: 15,
        }),
        snapshot: expect.objectContaining({ kind: "hash-hmac" }),
      }),
    );
  });

  it("hashes raw file bytes without recording uploaded content", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:hash");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    render(<HashHmacWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Input type", "File");
    await user.upload(
      screen.getByLabelText("Choose file"),
      new File(["PRIVATE_FILE_BYTES"], "sample.bin"),
    );
    await user.click(screen.getByRole("button", { name: "Calculate" }));

    await waitFor(() =>
      expect(screen.getByLabelText("Digest result")).toHaveValue("file-digest"),
    );
    const request = vi.mocked(executor.execute).mock.calls[0]?.[0];
    expect(request?.input).toMatchObject({
      kind: "file",
      fileName: "sample.bin",
    });
    expect(
      request?.input.kind === "file"
        ? new TextDecoder().decode(request.input.bytes)
        : "",
    ).toBe("PRIVATE_FILE_BYTES");
    expect(
      JSON.stringify(hooks.recordSuccess.mock.calls[0]?.[0]),
    ).not.toContain("PRIVATE_FILE_BYTES");

    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(click).toHaveBeenCalledOnce();
  });

  it("hashes a bounded file batch with partial failure and private history summaries", async () => {
    const user = userEvent.setup();
    const downloadNames: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function captureDownloadName() {
        downloadNames.push(this.download);
      },
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:hash-batch");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const executor: ToolExecutor<HashRequest, HashResult> = {
      execute: vi.fn(async (request) =>
        request.input.kind === "file" && request.input.fileName === "broken.bin"
          ? {
              ok: false as const,
              error: {
                code: "INTERNAL_ERROR" as const,
                message: "Synthetic item failure.",
              },
            }
          : { ok: true as const, value: resultFor(request) },
      ),
    };
    render(<HashHmacWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Mode", "HMAC");
    await user.type(screen.getByLabelText("HMAC Key"), "PRIVATE_BATCH_KEY");
    await chooseSelectOption(user, "Input type", "File batch");
    await user.upload(screen.getByLabelText("Choose batch files"), [
      new File(["PRIVATE_A"], "first.bin"),
      new File(["PRIVATE_B"], "copy.bin"),
      new File(["PRIVATE_C"], "broken.bin"),
    ]);

    expect(hooks.historyAdapter?.hasContent()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Calculate batch" }));

    await expect(
      screen.findByText("2 succeeded · 1 failed · 0 cancelled"),
    ).resolves.toBeVisible();
    expect(screen.getByText("1 candidate duplicate group")).toBeVisible();
    expect(screen.getByText("Synthetic item failure.")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Download manifest" }),
    ).toBeEnabled();
    await user.click(
      screen.getByRole("button", { name: "Download digest for first.bin" }),
    );
    await user.click(screen.getByRole("button", { name: "Download manifest" }));
    expect(downloadNames).toEqual([
      "it-tools-hmac-batch-001-sha-256.txt",
      "it-tools-hmac-batch-sha-256.json",
    ]);
    await waitFor(() => expect(hooks.recordSuccess).toHaveBeenCalledOnce());
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.objectContaining({
          inputKind: "batch",
          files: 3,
          byteLength: 27,
        }),
        output: {
          succeeded: 2,
          failed: 1,
          cancelled: 0,
          duplicateCandidateGroups: 1,
        },
      }),
    );
    const persisted = JSON.stringify(hooks.recordSuccess.mock.calls[0]?.[0]);
    for (const privateValue of [
      "PRIVATE_BATCH_KEY",
      "PRIVATE_A",
      "first.bin",
      "file-digest",
    ]) {
      expect(persisted).not.toContain(privateValue);
    }
  });

  it("rejects one-file batches and cancels active batch items", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(
      (_request: HashRequest, options?: ToolExecutionOptions) =>
        new Promise<ToolExecutionResult<HashResult>>((resolve) => {
          options?.signal?.addEventListener(
            "abort",
            () => resolve(cancelledExecution()),
            { once: true },
          );
        }),
    );
    const executor = { execute } satisfies ToolExecutor<
      HashRequest,
      HashResult
    >;
    render(<HashHmacWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Input type", "File batch");
    const input = screen.getByLabelText("Choose batch files");
    await user.upload(input, new File(["one"], "one.bin"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Batch mode needs at least 2 files",
    );

    await user.upload(input, [
      new File(["first"], "first.bin"),
      new File(["second"], "second.bin"),
    ]);
    await user.click(screen.getByRole("button", { name: "Calculate batch" }));
    await waitFor(() => expect(execute).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole("button", { name: "Cancel all" }));

    await expect(
      screen.findByText("0 succeeded · 0 failed · 2 cancelled"),
    ).resolves.toBeVisible();
    expect(hooks.recordSuccess).not.toHaveBeenCalled();
  });

  it("warns about SHA-1 and localizes invalid HMAC keys", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<HashRequest, HashResult> = {
      execute: async () => ({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "An HMAC key is required.",
          path: "key",
        },
      }),
    };
    render(<HashHmacWorkbench locale="zh" executor={executor} />);

    await chooseSelectOption(user, "算法", "SHA-1");
    expect(screen.getByText(/此算法仅应用于兼容性校验/)).toBeVisible();
    await chooseSelectOption(user, "模式", "HMAC");
    await user.click(screen.getByRole("button", { name: "计算" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("HMAC Key 不能为空"),
    );
  });

  it("shows checksum guidance and resets unsupported algorithms for HMAC", async () => {
    const user = userEvent.setup();
    render(<HashHmacWorkbench locale="en" executor={fakeExecutor()} />);

    await chooseSelectOption(user, "Algorithm", "CRC-32C");
    expect(
      screen.getByText(/detects accidental corruption only/),
    ).toBeVisible();
    expect(screen.getByText(/downloads on first online use/)).toBeVisible();
    expect(hooks.presetAdapter?.capture()).toMatchObject({
      mode: "hash",
      algorithm: "CRC-32C",
    });
    expect(
      hooks.presetAdapter?.apply({
        mode: "hmac",
        algorithm: "MD5",
        inputKind: "text",
        outputEncoding: "hex",
        keyEncoding: "text",
      }),
    ).toBe(false);

    await chooseSelectOption(user, "Mode", "HMAC");
    expect(screen.getByLabelText("Algorithm")).toHaveTextContent("SHA-256");
    await user.click(screen.getByLabelText("Algorithm"));
    expect(screen.queryByRole("option", { name: "CRC-32C" })).toBeNull();
    expect(screen.getByRole("option", { name: "SHA-512" })).toBeVisible();
    await user.keyboard("{Escape}");
  });

  it("cancels an active calculation", async () => {
    const user = userEvent.setup();
    const executor: ToolExecutor<HashRequest, HashResult> = {
      execute: (_request, options) =>
        new Promise((resolve) => {
          options?.signal?.addEventListener(
            "abort",
            () =>
              resolve({
                ok: false,
                error: { code: "CANCELLED", message: "Processing cancelled." },
              }),
            { once: true },
          );
        }),
    };
    render(<HashHmacWorkbench locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Calculate" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Processing cancelled.",
      ),
    );
  });

  it("restores session text and results but clears HMAC keys", async () => {
    const user = userEvent.setup();
    render(<HashHmacWorkbench locale="en" executor={fakeExecutor()} />);
    await chooseSelectOption(user, "Mode", "HMAC");
    await user.type(screen.getByLabelText("HMAC Key"), "temporary-key");

    act(() =>
      hooks.historyAdapter?.restore({
        version: 1,
        kind: "hash-hmac",
        state: {
          settings: {
            mode: "hmac",
            algorithm: "SHA-512",
            inputKind: "text",
            outputEncoding: "base64",
            keyEncoding: "base64",
          },
          sourceText: "restored text",
          expected: "restored expected",
          result: {
            mode: "hmac",
            algorithm: "SHA-512",
            outputEncoding: "base64",
            digest: "restored digest",
            text: "restored digest",
            byteLength: 13,
            downloadName: "hmac-sha512.txt",
            match: false,
          },
        },
      }),
    );

    expect(screen.getByLabelText("HMAC Key")).toHaveValue("");
    expect(screen.getByLabelText("UTF-8 text")).toHaveValue("restored text");
    expect(screen.getByLabelText("Digest result")).toHaveValue(
      "restored digest",
    );
    expect(screen.getByText("Does not match expected digest")).toBeVisible();
  });
});

function cancelledExecution() {
  return {
    ok: false as const,
    error: { code: "CANCELLED" as const, message: "Processing cancelled." },
  };
}
