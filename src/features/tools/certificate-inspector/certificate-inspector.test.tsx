import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CertificateInspectionRequest,
  CertificateInspectionResult,
} from "@/lib/tools/certificate/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { CertificateInspector } from "./certificate-inspector";

const hooks = vi.hoisted(() => ({
  output: "",
  copyText: vi.fn(async () => undefined),
  recordSuccess: vi.fn(async () => undefined),
  restore: null as null | {
    kind: string;
    hasContent: () => boolean;
    restore: (snapshot: ToolHistorySnapshot) => void;
  },
}));

vi.mock("../text/text-tool-shared", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../text/text-tool-shared")>();
  return { ...actual, copyText: hooks.copyText };
});

vi.mock("@/components/layout/tool-history-provider", () => ({
  useToolExecutionHistory: () => ({
    recordSuccess: hooks.recordSuccess,
    registerRestore: (adapter: NonNullable<typeof hooks.restore>) => {
      hooks.restore = adapter;
      return () => {
        hooks.restore = null;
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
      useToolTextOutput: (value: string) => {
        hooks.output = value;
      },
    };
  },
);

const result: CertificateInspectionResult = {
  publicKeySpki: new Uint8Array([1, 2, 3]),
  report: {
    schemaVersion: 1,
    sourceFormat: "pem",
    serialNumber: "01:02",
    subject: {
      displayName: "CN=example.test, O=Example",
      attributes: [{ type: "CN", oid: "2.5.4.3", values: ["example.test"] }],
    },
    issuer: {
      displayName: "CN=Example CA",
      attributes: [{ type: "CN", oid: "2.5.4.3", values: ["Example CA"] }],
    },
    validity: {
      notBefore: "2026-01-01T00:00:00.000Z",
      notAfter: "2027-01-01T00:00:00.000Z",
      status: "current",
    },
    signature: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    publicKey: {
      kind: "rsa",
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
    },
    fingerprints: { sha256: "aa:bb", sha1: "cc:dd" },
    extensions: {
      subjectAlternativeNames: [{ type: "dns", value: "example.test" }],
      keyUsage: ["digital-signature", "key-encipherment"],
      extendedKeyUsage: [{ oid: "1.3.6.1.5.5.7.3.1", name: "server-auth" }],
      basicConstraints: { ca: false, critical: true },
      subjectKeyIdentifier: "01:02",
      authorityKeyIdentifier: "03:04",
      unknown: [],
    },
    selfSigned: "not-self-issued",
    trustEvaluation: "not-evaluated",
    findings: [
      {
        code: "TRUST_NOT_EVALUATED",
        severity: "info",
        path: "trustEvaluation",
      },
    ],
  },
  reportJson: '{"schemaVersion":1}',
  normalizedPem:
    "-----BEGIN CERTIFICATE-----\nNORMALIZED\n-----END CERTIFICATE-----\n",
};

beforeEach(() => {
  hooks.output = "";
  hooks.copyText.mockClear();
  hooks.recordSuccess.mockClear();
  hooks.restore = null;
  vi.restoreAllMocks();
});

describe("CertificateInspector", () => {
  it("inspects pasted PEM, exposes JSON output, and records only normalized history", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result }));
    render(<CertificateInspector locale="en" executor={{ execute }} />);

    await user.type(
      screen.getByLabelText("X.509 certificate"),
      "-----BEGIN CERTIFICATE-----\nINPUT\n-----END CERTIFICATE-----",
    );
    await user.click(
      screen.getByRole("button", { name: "Inspect certificate" }),
    );

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      source: { kind: "text", text: expect.stringContaining("INPUT") },
      referenceTime: expect.any(String),
    });
    expect(await screen.findByText("CN=example.test, O=Example")).toBeVisible();
    expect(screen.getByText("DNS: example.test")).toBeVisible();
    expect(hooks.output).toBe(result.reportJson);
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        input: { sourceFormat: "pem" },
        snapshot: {
          version: 1,
          kind: "certificate-inspector",
          state: {
            normalizedPem: result.normalizedPem,
            result,
          },
        },
      }),
    );
    expect(JSON.stringify(hooks.recordSuccess.mock.calls[0])).not.toContain(
      "INPUT",
    );
  });

  it("uploads DER bytes without registering file content as a draft", async () => {
    const user = userEvent.setup();
    const fileResult = {
      ...result,
      report: { ...result.report, sourceFormat: "der" as const },
    };
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: fileResult,
    }));
    render(<CertificateInspector locale="en" executor={{ execute }} />);
    const file = new File(
      [Uint8Array.from([0x30, 0x03, 1, 2, 3])],
      "sample.der",
      {
        type: "application/octet-stream",
      },
    );

    await user.upload(screen.getByLabelText("Choose certificate file"), file);
    expect(screen.getByText("sample.der")).toBeVisible();
    expect(screen.queryByLabelText("X.509 certificate")).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Inspect certificate" }),
    );

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    const request = execute.mock.calls[0]?.[0] as CertificateInspectionRequest;
    expect(request.source).toMatchObject({
      kind: "file",
      fileName: "sample.der",
    });
    if (request.source.kind === "file") {
      expect([...request.source.bytes]).toEqual([0x30, 0x03, 1, 2, 3]);
    }
    expect(hooks.output).toBe(fileResult.reportJson);
  });

  it("restores normalized PEM and its report from an enabled history snapshot", async () => {
    render(
      <CertificateInspector locale="en" executor={{ execute: vi.fn() }} />,
    );

    act(() =>
      hooks.restore?.restore({
        version: 1,
        kind: "certificate-inspector",
        state: { normalizedPem: result.normalizedPem, result },
      }),
    );

    expect(screen.getByLabelText("X.509 certificate")).toHaveValue(
      result.normalizedPem,
    );
    expect(await screen.findByText("CN=example.test, O=Example")).toBeVisible();
    await waitFor(() => expect(hooks.output).toBe(result.reportJson));
  });

  it("localizes parser errors and clears output", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message: "Private keys are not accepted by the certificate inspector.",
        path: "input",
      },
    }));
    render(<CertificateInspector locale="zh" executor={{ execute }} />);

    await user.type(screen.getByLabelText("X.509 证书"), "PRIVATE");
    await user.click(screen.getByRole("button", { name: "检查证书" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "不接受私钥输入",
    );
    expect(hooks.output).toBe("");
  });

  it("provides report downloads only after a successful inspection", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result }));
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:certificate");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    render(<CertificateInspector locale="en" executor={{ execute }} />);

    expect(
      screen.getByRole("button", { name: "Download JSON" }),
    ).toBeDisabled();
    await user.type(screen.getByLabelText("X.509 certificate"), "CERTIFICATE");
    await user.click(
      screen.getByRole("button", { name: "Inspect certificate" }),
    );
    await screen.findByText("CN=example.test, O=Example");
    await user.click(screen.getByRole("button", { name: "Copy JSON report" }));
    await user.click(screen.getByRole("button", { name: "Copy SHA-256" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));
    await user.click(
      screen.getByRole("button", { name: "Download normalized PEM" }),
    );
    expect(hooks.copyText).toHaveBeenNthCalledWith(1, result.reportJson, "en");
    expect(hooks.copyText).toHaveBeenNthCalledWith(
      2,
      result.report.fingerprints.sha256,
      "en",
    );
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(hooks.output).toBe("");
  });
});
