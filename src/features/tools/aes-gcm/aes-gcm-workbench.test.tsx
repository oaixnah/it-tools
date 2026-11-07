import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AesGcmRequest, AesGcmResult } from "@/lib/tools/aes-gcm/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import { AesGcmWorkbench } from "./aes-gcm-workbench";

const hooks = vi.hoisted(() => ({
  presetAdapter: null as null | {
    kind: string;
    version: number;
    capture: () => unknown;
    apply: (value: unknown) => boolean;
  },
  workspaceValues: [] as string[],
  workspaceFields: [] as { value: string; persistable: boolean }[],
  output: "",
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
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
      useToolWorkspaceTextField: ({
        value,
        persistable,
      }: {
        value: string;
        persistable: boolean;
      }) => {
        hooks.workspaceValues.push(value);
        hooks.workspaceFields.push({ value, persistable });
      },
    };
  },
);

function resultFor(request: AesGcmRequest): AesGcmResult {
  if (request.operation === "generate-key") {
    return {
      operation: "generate-key",
      algorithm: "AES-GCM",
      keyLength: request.keyLength ?? 256,
      keyBytes: new Uint8Array(32).fill(7),
      jwk: {
        kty: "oct",
        k: "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc",
        alg: "A256GCM",
        use: "enc",
        key_ops: ["encrypt", "decrypt"],
      },
      warnings: [],
      reportJson: '{"operation":"generate-key"}',
    };
  }
  if (request.operation === "encrypt") {
    const inputByteLength =
      request.plaintext.kind === "text"
        ? new TextEncoder().encode(request.plaintext.text).byteLength
        : request.plaintext.bytes.byteLength;
    return {
      operation: "encrypt",
      algorithm: "AES-GCM",
      keyLength: 256,
      inputKind: request.plaintext.kind,
      inputByteLength,
      fileName:
        request.plaintext.kind === "file"
          ? request.plaintext.fileName
          : undefined,
      ivBytes: new Uint8Array(12).fill(1),
      additionalDataBytes: new Uint8Array([2, 3]),
      ciphertextBytes: new Uint8Array([4, 5, 6]),
      tagBytes: new Uint8Array(16).fill(7),
      authentication: "created",
      warnings: request.iv
        ? ["Never reuse the same IV with the same AES-GCM key."]
        : [],
      reportJson: '{"operation":"encrypt"}',
    };
  }
  return {
    operation: "decrypt",
    algorithm: "AES-GCM",
    keyLength: 256,
    outputKind: request.outputKind,
    outputByteLength: 5,
    plaintextBytes: new Uint8Array([104, 101, 108, 108, 111]),
    text: request.outputKind === "text" ? "hello" : undefined,
    authentication: "valid",
    warnings: [],
    reportJson: '{"operation":"decrypt"}',
  };
}

function fakeExecutor(
  execute = vi.fn(async (request: AesGcmRequest) => ({
    ok: true as const,
    value: resultFor(request),
  })),
) {
  return { execute } satisfies ToolExecutor<AesGcmRequest, AesGcmResult>;
}

beforeEach(() => {
  hooks.presetAdapter = null;
  hooks.workspaceValues = [];
  hooks.workspaceFields = [];
  hooks.output = "";
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    () => undefined,
  );
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:aes-gcm");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});

describe("AesGcmWorkbench", () => {
  it("generates and loads a hidden key without exposing it to presets or workspace", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<AesGcmWorkbench locale="en" executor={executor} />);

    await user.click(screen.getByRole("button", { name: "Generate new key" }));

    await waitFor(() =>
      expect(screen.getByLabelText("AES key")).toHaveValue(
        "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc",
      ),
    );
    expect(screen.getByRole("button", { name: "Show key" })).toBeVisible();
    expect(
      screen.getAllByText("Key generated and loaded into this session"),
    ).toHaveLength(2);
    expect(hooks.presetAdapter?.capture()).toMatchObject({
      operation: "encrypt",
      keyKind: "encoded",
      keyEncoding: "base64url",
      keyLength: 256,
    });
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toContain(
      "BwcHB",
    );
    expect(hooks.workspaceValues.join(" ")).not.toContain("BwcHB");
    expect(hooks.output).toBe("");

    await chooseSelectOption(user, "Key encoding", "Hex");
    expect(screen.getByLabelText("AES key")).toHaveValue("07".repeat(32));
    await chooseSelectOption(user, "Key format", "oct JWK");
    expect(
      (screen.getByLabelText("AES key") as HTMLTextAreaElement).value,
    ).toContain('"kty": "oct"');

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("AES key")).toHaveValue("");
    expect(
      screen.queryByText("Key generated and loaded into this session"),
    ).toBeNull();
  });

  it("encrypts text with AAD and a manual IV, then exposes only the JSON package", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<AesGcmWorkbench locale="en" executor={executor} />);

    await user.type(screen.getByLabelText("AES key"), "KEY_MATERIAL");
    await user.type(
      screen.getByLabelText("Plaintext to encrypt"),
      "private text",
    );
    await chooseSelectOption(
      user,
      "Additional authenticated data (AAD)",
      "AAD text",
    );
    await user.type(
      screen.getByRole("textbox", {
        name: "Additional authenticated data (AAD)",
      }),
      "context",
    );
    const manualIvCheckbox = screen.getByRole("checkbox", {
      name: "Provide IV manually",
    });
    expect(manualIvCheckbox).toHaveAttribute(
      "aria-label",
      "Provide IV manually",
    );
    expect(screen.queryByLabelText("IV")).toBeNull();
    await user.click(manualIvCheckbox);
    expect(screen.getByLabelText("IV")).toBeVisible();
    await user.type(screen.getByLabelText("IV"), "AQEBAQEBAQEBAQEB");
    await user.click(screen.getByRole("button", { name: "Encrypt" }));

    await waitFor(() =>
      expect(executor.execute).toHaveBeenLastCalledWith(
        {
          operation: "encrypt",
          key: {
            kind: "encoded",
            encoded: { encoding: "base64url", value: "KEY_MATERIAL" },
          },
          plaintext: { kind: "text", text: "private text" },
          iv: { encoding: "base64url", value: "AQEBAQEBAQEBAQEB" },
          additionalData: { kind: "text", text: "context" },
        },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      ),
    );
    expect(
      (screen.getByLabelText("Canonical JSON package") as HTMLTextAreaElement)
        .value,
    ).toContain('"format": "it-tools-aes-gcm"');
    expect(screen.getByText(/Never reuse the same IV/u)).toBeVisible();
    expect(hooks.output).toContain('"ciphertext":');
    expect(hooks.output).not.toContain("KEY_MATERIAL");
    expect(hooks.workspaceValues.join(" ")).toContain("private text");
    expect(hooks.workspaceValues.join(" ")).not.toContain("KEY_MATERIAL");
  });

  it("encrypts a file, preserves its local download name, and rejects oversized files", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<AesGcmWorkbench locale="en" executor={executor} />);

    await user.type(screen.getByLabelText("AES key"), "KEY");
    await chooseSelectOption(user, "Plaintext type", "File");
    const input = screen.getByLabelText("Choose plaintext file");
    await user.upload(
      input,
      new File([new Uint8Array([1, 2, 3])], "plain.bin"),
    );
    await user.click(screen.getByRole("button", { name: "Encrypt" }));

    await waitFor(() => expect(executor.execute).toHaveBeenCalled());
    expect(vi.mocked(executor.execute).mock.calls.at(-1)?.[0]).toMatchObject({
      operation: "encrypt",
      plaintext: { kind: "file", fileName: "plain.bin" },
    });
    await user.click(
      screen.getByRole("button", { name: "Download ciphertext" }),
    );
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));

    const oversized = new File(["x"], "too-large.bin");
    Object.defineProperty(oversized, "size", { value: 50 * 1024 * 1024 + 1 });
    await user.upload(input, oversized);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Files are limited to 50 MiB.",
    );
  });

  it("imports a JSON package, decrypts it, and publishes authenticated text", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<AesGcmWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Operation", "Decrypt");
    await user.type(screen.getByLabelText("AES key"), "KEY");
    await user.type(screen.getByLabelText("AES-GCM JSON package"), "existing");
    await user.upload(
      screen.getByLabelText("Import JSON package"),
      new File([new Uint8Array([0xc3, 0x28])], "invalid.json", {
        type: "application/json",
      }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The file is not valid UTF-8 text.",
    );
    const json = '{"format":"it-tools-aes-gcm","version":1}';
    const jsonFile = new File([json], "package.json", {
      type: "application/json",
    });
    await user.upload(screen.getByLabelText("Import JSON package"), jsonFile);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("AES-GCM JSON package")).toHaveValue(
      "existing",
    );
    await user.upload(screen.getByLabelText("Import JSON package"), jsonFile);
    await user.click(screen.getByRole("button", { name: "Replace field" }));
    await waitFor(() =>
      expect(screen.getByLabelText("AES-GCM JSON package")).toHaveValue(json),
    );
    expect(hooks.workspaceFields).toContainEqual({
      value: json,
      persistable: false,
    });
    await user.click(
      screen.getByRole("button", { name: "Authenticate and decrypt" }),
    );

    await waitFor(() =>
      expect(executor.execute).toHaveBeenLastCalledWith(
        {
          operation: "decrypt",
          key: {
            kind: "encoded",
            encoded: { encoding: "base64url", value: "KEY" },
          },
          source: { kind: "envelope", json },
          outputKind: "text",
        },
        expect.anything(),
      ),
    );
    expect(screen.getByLabelText("Result")).toHaveValue("hello");
    expect(hooks.output).toBe("hello");
  });

  it("builds a raw ciphertext-file request and downloads binary plaintext", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<AesGcmWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Operation", "Decrypt");
    await user.type(screen.getByLabelText("AES key"), "KEY");
    await chooseSelectOption(user, "Ciphertext source", "Raw fields");
    await user.type(screen.getByLabelText("IV"), "AQEBAQEBAQEBAQEB");
    await chooseSelectOption(user, "Ciphertext type", "File");
    await user.upload(
      screen.getByLabelText("Choose ciphertext file"),
      new File([new Uint8Array([1, 2, 3])], "cipher.bin"),
    );
    await user.type(
      screen.getByLabelText("Authentication tag"),
      "BwcHBwcHBwcHBwcHBwcHBw",
    );
    await chooseSelectOption(user, "Plaintext output", "File");
    await user.click(
      screen.getByRole("button", { name: "Authenticate and decrypt" }),
    );

    await waitFor(() => expect(executor.execute).toHaveBeenCalled());
    const request = vi.mocked(executor.execute).mock.calls.at(-1)?.[0];
    expect(request).toMatchObject({
      operation: "decrypt",
      source: {
        kind: "fields",
        iv: { encoding: "base64url", value: "AQEBAQEBAQEBAQEB" },
        ciphertext: { kind: "file", fileName: "cipher.bin" },
        tag: { encoding: "base64url", value: "BwcHBwcHBwcHBwcHBwcHBw" },
      },
      outputKind: "file",
    });
    await user.click(
      screen.getByRole("button", { name: "Download plaintext" }),
    );
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(hooks.output).toBe("");
  });

  it("asks for file output when authenticated plaintext is not UTF-8", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message:
          "The authenticated plaintext is not valid UTF-8; choose file output.",
        path: "outputKind",
      },
    }));
    render(<AesGcmWorkbench locale="en" executor={fakeExecutor(execute)} />);

    await chooseSelectOption(user, "Operation", "Decrypt");
    await user.type(screen.getByLabelText("AES key"), "KEY");
    fireEvent.change(screen.getByLabelText("AES-GCM JSON package"), {
      target: { value: "{}" },
    });
    await user.click(
      screen.getByRole("button", { name: "Authenticate and decrypt" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The authenticated plaintext is not valid UTF-8; choose file output.",
    );
  });

  it("localizes authentication failures and cancels active work", async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    const execute = vi.fn(
      (_request: AesGcmRequest, options?: { signal?: AbortSignal }) => {
        signal = options?.signal;
        return new Promise<never>(() => undefined);
      },
    );
    render(<AesGcmWorkbench locale="zh" executor={fakeExecutor(execute)} />);

    await user.type(screen.getByLabelText("AES 密钥"), "KEY");
    await user.click(screen.getByRole("button", { name: "加密" }));
    await user.click(screen.getByRole("button", { name: "取消" }));
    expect(signal?.aborted).toBe(true);

    const failure = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message:
          "AES-GCM authentication failed. The key, IV, additional data, ciphertext, or tag does not match.",
      },
    }));
    await act(async () => {
      render(<AesGcmWorkbench locale="zh" executor={fakeExecutor(failure)} />);
    });
    const keys = screen.getAllByLabelText("AES 密钥");
    await user.type(keys.at(-1)!, "KEY");
    const encryptButtons = screen.getAllByRole("button", { name: "加密" });
    await user.click(encryptButtons.at(-1)!);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "AES-GCM 认证失败",
    );
  });
});
