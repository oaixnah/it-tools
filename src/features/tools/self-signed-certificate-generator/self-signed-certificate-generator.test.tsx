import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SelfSignedCertificateGenerationResult } from "@/lib/tools/self-signed-certificate/types";
import { chooseSelectOption } from "@/test/select";
import { SelfSignedCertificateGenerator } from "./self-signed-certificate-generator";

const hooks = vi.hoisted(() => ({
  output: "",
  copyText: vi.fn(async () => undefined),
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
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
    };
  },
);

vi.mock("../text/text-tool-shared", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../text/text-tool-shared")>();
  return { ...actual, copyText: hooks.copyText };
});

const privateMarker = "PRIVATE_CERTIFICATE_KEY_22af";
const result: SelfSignedCertificateGenerationResult = {
  certificatePem:
    "-----BEGIN CERTIFICATE-----\nCERTIFICATE_OUTPUT\n-----END CERTIFICATE-----\n",
  certificateDer: Uint8Array.from([0x30, 1, 2, 3]),
  report: {
    schemaVersion: 1,
    sourceFormat: "der",
    serialNumber: "01:02",
    subject: {
      displayName: "CN=service.example.test",
      attributes: [
        { type: "CN", oid: "2.5.4.3", values: ["service.example.test"] },
      ],
    },
    issuer: {
      displayName: "CN=service.example.test",
      attributes: [
        { type: "CN", oid: "2.5.4.3", values: ["service.example.test"] },
      ],
    },
    validity: {
      notBefore: "2026-07-19T11:55:00.000Z",
      notAfter: "2027-07-19T12:00:00.000Z",
      status: "current",
    },
    signature: { name: "ECDSA", hash: "SHA-256" },
    publicKey: { kind: "ec", name: "EC", namedCurve: "P-256" },
    fingerprints: { sha256: "aa:bb", sha1: "cc:dd" },
    extensions: {
      subjectAlternativeNames: [{ type: "dns", value: "service.example.test" }],
      keyUsage: ["digital-signature"],
      extendedKeyUsage: [{ oid: "1.3.6.1.5.5.7.3.1", name: "server-auth" }],
      basicConstraints: { ca: false, critical: true },
      subjectKeyIdentifier: "aa:bb",
      authorityKeyIdentifier: "aa:bb",
      unknown: [],
    },
    selfSigned: "verified",
    trustEvaluation: "not-evaluated",
    findings: [
      { code: "SELF_SIGNED", severity: "info", path: "selfSigned" },
      {
        code: "TRUST_NOT_EVALUATED",
        severity: "info",
        path: "trustEvaluation",
      },
    ],
  },
  reportJson: "{}",
  generatedKey: {
    privateKeyPem: `-----BEGIN PRIVATE KEY-----\n${privateMarker}\n-----END PRIVATE KEY-----\n`,
    privateKeyDer: Uint8Array.from([4, 5, 6]),
    publicKeyPem:
      "-----BEGIN PUBLIC KEY-----\nPUBLIC\n-----END PUBLIC KEY-----\n",
    publicKeyDer: Uint8Array.from([7, 8, 9]),
  },
};

beforeEach(() => {
  hooks.output = "";
  hooks.copyText.mockClear();
  vi.restoreAllMocks();
});

describe("SelfSignedCertificateGenerator", () => {
  it("generates with safe defaults and hands off only the certificate", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result }));
    render(
      <SelfSignedCertificateGenerator locale="en" executor={{ execute }} />,
    );

    await user.type(
      screen.getByLabelText("Common name (CN)"),
      "service.example.test",
    );
    await user.type(
      screen.getByLabelText("SAN value 1"),
      "service.example.test",
    );
    await user.click(
      screen.getByRole("button", { name: "Generate certificate" }),
    );

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      mode: "generate",
      profile: "tls-server",
      keyAlgorithm: "ecdsa",
      curve: "P-256",
      hash: "SHA-256",
      rsaKeySize: 3072,
      validityDays: 365,
      subject: { commonName: "service.example.test" },
      subjectAlternativeNames: [{ type: "dns", value: "service.example.test" }],
    });
    expect(
      await screen.findByDisplayValue(/CERTIFICATE_OUTPUT/u),
    ).toBeVisible();
    expect(screen.queryByLabelText("Private key PKCS#8 PEM")).toBeNull();
    expect(hooks.output).toBe(result.certificatePem);
    expect(hooks.output).not.toContain(privateMarker);

    await user.click(
      screen.getByRole("button", { name: "Reveal private-key exports" }),
    );
    expect(
      (screen.getByLabelText("Private key PKCS#8 PEM") as HTMLTextAreaElement)
        .value,
    ).toContain(privateMarker);
    await user.click(screen.getByRole("button", { name: "Copy PKCS#8 PEM" }));
    expect(hooks.copyText).toHaveBeenCalledWith(
      result.generatedKey?.privateKeyPem,
      "en",
    );
  });

  it("imports private material without echoing or exporting it", async () => {
    const user = userEvent.setup();
    const imported = { ...result, generatedKey: undefined };
    const execute = vi.fn(async () => ({ ok: true as const, value: imported }));
    render(
      <SelfSignedCertificateGenerator locale="en" executor={{ execute }} />,
    );

    await chooseSelectOption(user, "Key source", "Import a private key");
    await chooseSelectOption(user, "Certificate profile", "TLS client");
    await user.type(
      screen.getByLabelText("Common name (CN)"),
      "client.example.test",
    );
    await user.type(
      screen.getByLabelText("Private JWK or PKCS#8 PEM"),
      privateMarker,
    );
    await user.click(
      screen.getByRole("button", { name: "Generate certificate" }),
    );

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      mode: "import",
      profile: "tls-client",
      source: { kind: "text", text: privateMarker },
    });
    expect(screen.queryByText("Newly generated key material")).toBeNull();
    expect(hooks.output).toBe(imported.certificatePem);
    expect(hooks.output).not.toContain(privateMarker);
  });

  it("shows localized validation errors and clears result bytes", async () => {
    const user = userEvent.setup();
    const privateBytes = result.generatedKey!.privateKeyDer;
    const execute = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false as const,
        error: {
          code: "INVALID_INPUT" as const,
          message: "TLS server certificates require a SAN.",
          path: "subjectAlternativeNames",
        },
      })
      .mockResolvedValueOnce({ ok: true as const, value: result });
    render(
      <SelfSignedCertificateGenerator locale="zh" executor={{ execute }} />,
    );

    await user.click(screen.getByRole("button", { name: "生成证书" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "至少需要一个 DNS 或 IP SAN",
    );
    await user.type(screen.getByLabelText("SAN 值 1"), "example.test");
    await user.click(screen.getByRole("button", { name: "生成证书" }));
    await screen.findByDisplayValue(/CERTIFICATE_OUTPUT/u);
    await user.click(screen.getByRole("button", { name: "清空" }));
    expect(privateBytes).toEqual(Uint8Array.from([0, 0, 0]));
    expect(hooks.output).toBe("");
  });
});
