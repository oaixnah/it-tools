import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  DigitalSignatureRequest,
  DigitalSignatureResult,
} from "@/lib/tools/digital-signature/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { chooseSelectOption } from "@/test/select";
import { DigitalSignatureWorkbench } from "./digital-signature";

const hooks = vi.hoisted(() => ({
  presetAdapter: null as null | {
    kind: string;
    version: number;
    capture: () => unknown;
    apply: (value: unknown) => boolean;
  },
  workspaceValues: [] as string[],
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
      useToolWorkspaceTextField: ({ value }: { value: string }) => {
        hooks.workspaceValues.push(value);
      },
    };
  },
);

function responseFor(request: DigitalSignatureRequest): DigitalSignatureResult {
  const dataByteLength =
    request.data.kind === "file"
      ? request.data.bytes.byteLength
      : new TextEncoder().encode(request.data.text).byteLength;
  const verification =
    request.mode === "verify" && request.signature === "bad"
      ? "invalid"
      : "valid";
  return {
    mode: request.mode,
    algorithm: request.algorithm,
    hash: request.hash,
    curve: request.algorithm === "ecdsa" ? request.curve : undefined,
    pssSaltLength:
      request.algorithm === "rsa-pss" ? request.pssSaltLength : undefined,
    dataByteLength,
    fileName: request.data.kind === "file" ? request.data.fileName : undefined,
    encoding: request.encoding,
    signatureFormat:
      request.algorithm === "ecdsa"
        ? request.ecdsaFormat === "auto"
          ? "der"
          : request.ecdsaFormat
        : "raw",
    signatureText: request.mode === "sign" ? "SIGNED_VALUE" : request.signature,
    signatureBytes: new Uint8Array([1, 2, 3]),
    verification,
    key: {
      keyType: request.algorithm === "ecdsa" ? "EC" : "RSA",
      curve: request.algorithm === "ecdsa" ? request.curve : undefined,
      modulusLength: request.algorithm === "ecdsa" ? undefined : 2048,
      thumbprint: "safe-thumbprint",
      source:
        request.mode === "sign"
          ? "private-key"
          : request.verificationKeyKind === "x509-certificate"
            ? "x509-certificate"
            : "public-key",
    },
    certificate:
      request.mode === "verify" &&
      request.verificationKeyKind === "x509-certificate"
        ? {
            subject: "CN=certificate.example",
            serialNumber: "01:02",
            fingerprintSha256: "aa:bb:cc",
            validity: {
              notBefore: "2026-01-01T00:00:00.000Z",
              notAfter: "2026-12-31T00:00:00.000Z",
              status: "current",
            },
            keyUsage: ["key-encipherment"],
            keyUsageAllowsDigitalSignature: false,
            findings: [
              {
                code: "TRUST_NOT_EVALUATED",
                severity: "info",
                path: "trustEvaluation",
              },
            ],
            trustEvaluation: "not-evaluated",
          }
        : undefined,
    warnings:
      request.algorithm === "rsa-pkcs1" ? ["compatibility warning"] : [],
    reportJson: JSON.stringify({ verification }),
  };
}

function fakeExecutor() {
  const execute = vi.fn(async (request: DigitalSignatureRequest) => ({
    ok: true as const,
    value: responseFor(request),
  }));
  return { execute } satisfies ToolExecutor<
    DigitalSignatureRequest,
    DigitalSignatureResult
  >;
}

beforeEach(() => {
  hooks.presetAdapter = null;
  hooks.workspaceValues = [];
  hooks.output = "";
});

describe("DigitalSignatureWorkbench", () => {
  it("signs ECDSA by default while presets and workspace exclude the private key", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<DigitalSignatureWorkbench locale="en" executor={executor} />);

    await user.type(screen.getByLabelText("Message to sign"), "hello");
    await user.type(
      screen.getByLabelText("Private JWK or PKCS#8 PEM"),
      "PRIVATE_KEY_MATERIAL",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate signature" }),
    );

    await waitFor(() =>
      expect(screen.getByLabelText("Detached signature")).toHaveValue(
        "SIGNED_VALUE",
      ),
    );
    expect(
      screen.getByText("Signature generated and self-verified"),
    ).toBeVisible();
    expect(executor.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "sign",
        algorithm: "ecdsa",
        hash: "SHA-256",
        curve: "P-256",
        encoding: "base64",
        ecdsaFormat: "der",
        data: { kind: "text", text: "hello" },
        key: { kind: "text", text: "PRIVATE_KEY_MATERIAL" },
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(hooks.presetAdapter?.capture()).toEqual({
      mode: "sign",
      algorithm: "ecdsa",
      hash: "SHA-256",
      curve: "P-256",
      inputKind: "text",
      encoding: "base64",
      ecdsaFormat: "der",
      pssSaltLength: 32,
      verificationKeyKind: "public-key",
    });
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toContain(
      "PRIVATE",
    );
    expect(hooks.workspaceValues).toContain("hello");
    expect(hooks.workspaceValues.join(" ")).not.toContain(
      "PRIVATE_KEY_MATERIAL",
    );
    expect(hooks.output).toBe("SIGNED_VALUE");
  });

  it("verifies signatures and reports mismatches without treating them as errors", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<DigitalSignatureWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Operation", "Verify");
    await user.type(
      screen.getByLabelText("Public JWK or SPKI PEM"),
      "PUBLIC_KEY",
    );
    await user.type(screen.getByLabelText("Detached signature"), "bad");
    await user.click(screen.getByRole("button", { name: "Verify signature" }));

    expect(await screen.findByText("Signature invalid")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(hooks.output).toBe("");
  });

  it("verifies with an explicitly selected certificate without persisting it", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<DigitalSignatureWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Operation", "Verify");
    await chooseSelectOption(
      user,
      "Verification key source",
      "X.509 certificate",
    );
    await user.type(
      screen.getByLabelText("X.509 certificate"),
      "CERTIFICATE_SECRET",
    );
    await user.type(screen.getByLabelText("Detached signature"), "signature");
    await user.click(screen.getByRole("button", { name: "Verify signature" }));

    expect(await screen.findByText("Signature valid")).toBeVisible();
    expect(screen.getByText("CN=certificate.example")).toBeVisible();
    expect(
      screen.getByText(/does not include digitalSignature/u),
    ).toBeVisible();
    expect(executor.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "verify",
        verificationKeyKind: "x509-certificate",
        key: { kind: "text", text: "CERTIFICATE_SECRET" },
      }),
      expect.anything(),
    );
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toContain(
      "CERTIFICATE_SECRET",
    );
    expect(hooks.workspaceValues.join(" ")).not.toContain("CERTIFICATE_SECRET");
  });

  it("defaults old safe presets without a key-source field to public keys", async () => {
    const user = userEvent.setup();
    render(<DigitalSignatureWorkbench locale="en" executor={fakeExecutor()} />);
    await chooseSelectOption(user, "Operation", "Verify");
    await chooseSelectOption(
      user,
      "Verification key source",
      "X.509 certificate",
    );

    let applied = false;
    await act(async () => {
      applied =
        hooks.presetAdapter?.apply({
          mode: "verify",
          algorithm: "ecdsa",
          hash: "SHA-256",
          curve: "P-256",
          inputKind: "text",
          encoding: "base64",
          ecdsaFormat: "auto",
          pssSaltLength: 32,
        }) ?? false;
    });
    expect(applied).toBe(true);
    expect(screen.getByLabelText("Verification key source")).toHaveTextContent(
      "Public JWK / SPKI",
    );
  });

  it("accepts a DER certificate file only in certificate verification mode", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<DigitalSignatureWorkbench locale="en" executor={executor} />);
    await chooseSelectOption(user, "Operation", "Verify");
    await chooseSelectOption(
      user,
      "Verification key source",
      "X.509 certificate",
    );
    await user.upload(
      screen.getByLabelText("Choose certificate file"),
      new File([Uint8Array.of(0x30, 0x01, 0x00)], "certificate.der"),
    );
    await user.type(screen.getByLabelText("Detached signature"), "signature");
    await user.click(screen.getByRole("button", { name: "Verify signature" }));
    await screen.findByText("Signature valid");

    const request = vi.mocked(executor.execute).mock.calls[0]![0];
    expect(request).toMatchObject({
      mode: "verify",
      verificationKeyKind: "x509-certificate",
      key: { kind: "file", fileName: "certificate.der" },
    });
  });

  it("links curve/hash and RSA-PSS defaults in safe settings", async () => {
    const user = userEvent.setup();
    render(<DigitalSignatureWorkbench locale="en" executor={fakeExecutor()} />);

    await chooseSelectOption(user, "Elliptic curve", "P-384");
    expect(hooks.presetAdapter?.capture()).toMatchObject({
      curve: "P-384",
      hash: "SHA-384",
    });
    await chooseSelectOption(user, "Signature algorithm", "RSA-PSS");
    await chooseSelectOption(user, "Hash algorithm", "SHA-512");
    expect(screen.getByLabelText("PSS salt bytes")).toHaveValue(64);
    expect(hooks.presetAdapter?.capture()).toMatchObject({
      algorithm: "rsa-pss",
      hash: "SHA-512",
      pssSaltLength: 64,
    });
  });

  it("passes message and key file bytes without placing them in presets", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    render(<DigitalSignatureWorkbench locale="en" executor={executor} />);

    await chooseSelectOption(user, "Message type", "File");
    await user.upload(
      screen.getByLabelText("Choose message file"),
      new File(["FILE_SECRET"], "message.bin"),
    );
    await user.upload(
      screen.getByLabelText("Choose private-key file"),
      new File(["KEY_SECRET"], "private.jwk"),
    );
    await user.click(
      screen.getByRole("button", { name: "Generate signature" }),
    );
    await screen.findByText("Signature generated and self-verified");

    const request = vi.mocked(executor.execute).mock.calls[0]![0];
    expect(request.data.kind).toBe("file");
    expect(request.key.kind).toBe("file");
    expect(
      request.data.kind === "file"
        ? new TextDecoder().decode(request.data.bytes)
        : "",
    ).toBe("FILE_SECRET");
    expect(
      request.key.kind === "file"
        ? new TextDecoder().decode(request.key.bytes)
        : "",
    ).toBe("KEY_SECRET");
    expect(JSON.stringify(hooks.presetAdapter?.capture())).not.toMatch(
      /FILE_SECRET|KEY_SECRET/u,
    );
  });

  it("copies the encoded signature and downloads encoded and raw forms", async () => {
    const user = userEvent.setup();
    const executor = fakeExecutor();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:signature");
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<DigitalSignatureWorkbench locale="en" executor={executor} />);

    await user.type(
      screen.getByLabelText("Private JWK or PKCS#8 PEM"),
      "PRIVATE_KEY_MATERIAL",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate signature" }),
    );
    await screen.findByText("Signature generated and self-verified");

    await user.click(screen.getByRole("button", { name: "Copy signature" }));
    await user.click(
      screen.getByRole("button", { name: "Download encoded signature" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Download raw signature" }),
    );

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("SIGNED_VALUE"));
    expect(createObjectURL).toHaveBeenCalledTimes(2);
    expect(createObjectURL.mock.calls[0]![0]).toBeInstanceOf(Blob);
    expect(createObjectURL.mock.calls[1]![0]).toBeInstanceOf(Blob);
    expect(click).toHaveBeenCalledTimes(2);
  });
});
