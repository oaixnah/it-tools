import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CsrGenerationResult } from "@/lib/tools/csr-generator/types";
import { chooseSelectOption } from "@/test/select";
import { CsrGenerator } from "./csr-generator";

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

const privateMarker = "PRIVATE_CSR_KEY_97ad";
const result: CsrGenerationResult = {
  csrPem:
    "-----BEGIN CERTIFICATE REQUEST-----\nCSR_OUTPUT\n-----END CERTIFICATE REQUEST-----\n",
  csrDer: Uint8Array.from([0x30, 1, 2, 3]),
  report: {
    schemaVersion: 1,
    sourceFormat: "der",
    subject: {
      displayName: "CN=service.example.test",
      attributes: [
        { type: "CN", oid: "2.5.4.3", values: ["service.example.test"] },
      ],
    },
    signature: { name: "ECDSA", hash: "SHA-256", status: "valid" },
    publicKey: { kind: "ec", name: "EC", namedCurve: "P-256" },
    fingerprints: { csrSha256: "aa:bb", spkiSha256: "cc:dd" },
    attributes: [],
    challengePassword: { present: false, redacted: true },
    requestedExtensions: {
      subjectAlternativeNames: [{ type: "dns", value: "service.example.test" }],
      keyUsage: [],
      extendedKeyUsage: [],
      unknown: [],
    },
    findings: [
      { code: "CA_POLICY_NOT_EVALUATED", severity: "info", path: "findings" },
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

describe("CsrGenerator", () => {
  it("generates with safe defaults and exposes only CSR PEM to workspace handoff", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result }));
    render(<CsrGenerator locale="en" executor={{ execute }} />);

    await user.type(
      screen.getByLabelText("Common name (CN)"),
      "service.example.test",
    );
    await user.type(
      screen.getByLabelText("SAN value 1"),
      "service.example.test",
    );
    await user.click(screen.getByRole("button", { name: "Generate CSR" }));

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      mode: "generate",
      keyAlgorithm: "ecdsa",
      curve: "P-256",
      hash: "SHA-256",
      rsaKeySize: 3072,
      subject: { commonName: "service.example.test" },
      subjectAlternativeNames: [{ type: "dns", value: "service.example.test" }],
    });
    expect(await screen.findByDisplayValue(/CSR_OUTPUT/u)).toBeVisible();
    expect(screen.queryByLabelText("Private key PKCS#8 PEM")).toBeNull();
    expect(hooks.output).toBe(result.csrPem);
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

  it("imports pasted PKCS#8 without exposing private material in outputs", async () => {
    const user = userEvent.setup();
    const imported = { ...result, generatedKey: undefined };
    const execute = vi.fn(async () => ({ ok: true as const, value: imported }));
    render(<CsrGenerator locale="en" executor={{ execute }} />);

    await chooseSelectOption(user, "Key source", "Import a private key");
    await user.type(
      screen.getByLabelText("Common name (CN)"),
      "import.example.test",
    );
    await user.type(
      screen.getByLabelText("Private JWK or PKCS#8 PEM"),
      privateMarker,
    );
    await user.click(screen.getByRole("button", { name: "Generate CSR" }));

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      mode: "import",
      source: { kind: "text", text: privateMarker },
    });
    expect(screen.queryByText("Newly generated key material")).toBeNull();
    expect(hooks.output).toBe(imported.csrPem);
    expect(hooks.output).not.toContain(privateMarker);
  });

  it("downloads private material only after reveal and clears output", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result }));
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:csr");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    render(<CsrGenerator locale="en" executor={{ execute }} />);

    await user.type(
      screen.getByLabelText("Common name (CN)"),
      "service.example.test",
    );
    await user.click(screen.getByRole("button", { name: "Generate CSR" }));
    await screen.findByDisplayValue(/CSR_OUTPUT/u);
    expect(
      screen.queryByRole("button", { name: "Download private-key PEM" }),
    ).toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Reveal private-key exports" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Download private-key PEM" }),
    );
    expect(URL.createObjectURL).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByDisplayValue(/CSR_OUTPUT/u)).toBeNull();
    expect(hooks.output).toBe("");
  });
});
