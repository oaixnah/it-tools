import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  CsrInspectionRequest,
  CsrInspectionResult,
} from "@/lib/tools/csr/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { CsrInspector } from "./csr-inspector";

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

const result: CsrInspectionResult = {
  report: {
    schemaVersion: 1,
    sourceFormat: "pem",
    subject: {
      displayName: "CN=csr.example.test, O=Example",
      attributes: [
        { type: "CN", oid: "2.5.4.3", values: ["csr.example.test"] },
      ],
    },
    signature: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", status: "valid" },
    publicKey: { kind: "rsa", name: "RSA", modulusLength: 2048 },
    fingerprints: { csrSha256: "aa:bb", spkiSha256: "cc:dd" },
    attributes: [
      {
        oid: "1.2.840.113549.1.9.14",
        name: "extension-request",
        valueCount: 1,
        byteLength: 20,
        sensitive: false,
      },
      {
        oid: "1.2.840.113549.1.9.7",
        name: "challenge-password",
        valueCount: 1,
        byteLength: 12,
        sensitive: true,
      },
    ],
    challengePassword: { present: true, length: 10, redacted: true },
    requestedExtensions: {
      subjectAlternativeNames: [{ type: "dns", value: "csr.example.test" }],
      keyUsage: ["digital-signature"],
      extendedKeyUsage: [{ oid: "1.3.6.1.5.5.7.3.1", name: "server-auth" }],
      basicConstraints: { ca: false, critical: true },
      unknown: [],
    },
    findings: [
      {
        code: "CHALLENGE_PASSWORD_PRESENT",
        severity: "warning",
        path: "challengePassword",
        details: { length: 10 },
      },
      { code: "CA_POLICY_NOT_EVALUATED", severity: "info", path: "findings" },
    ],
  },
  reportJson:
    '{"challengePassword":{"present":true,"length":10,"redacted":true}}',
  normalizedPem:
    "-----BEGIN CERTIFICATE REQUEST-----\nSESSION_ONLY_SECRET\n-----END CERTIFICATE REQUEST-----\n",
};

beforeEach(() => {
  hooks.output = "";
  hooks.copyText.mockClear();
  hooks.recordSuccess.mockClear();
  hooks.restore = null;
  vi.restoreAllMocks();
});

describe("CsrInspector", () => {
  it("inspects pasted CSR, exposes only JSON output, and keeps history summaries redacted", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result }));
    render(<CsrInspector locale="en" executor={{ execute }} />);

    await user.type(
      screen.getByLabelText("PKCS#10 CSR"),
      "-----BEGIN CERTIFICATE REQUEST-----\nINPUT_SECRET\n-----END CERTIFICATE REQUEST-----",
    );
    await user.click(screen.getByRole("button", { name: "Inspect CSR" }));

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      source: { kind: "text", text: expect.stringContaining("INPUT_SECRET") },
    });
    expect(
      await screen.findByText("CN=csr.example.test, O=Example"),
    ).toBeVisible();
    expect(screen.getByText("DNS: csr.example.test")).toBeVisible();
    expect(screen.getByText("Present (value redacted)")).toBeVisible();
    expect(hooks.output).toBe(result.reportJson);
    expect(hooks.recordSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        input: { sourceFormat: "pem" },
        output: { signatureStatus: "valid", warningCount: 1 },
        detail: "RSA 2048 · CN=csr.example.test, O=Example",
        snapshot: {
          version: 1,
          kind: "csr-inspector",
          state: { normalizedPem: result.normalizedPem, result },
        },
      }),
    );
    const summary = hooks.recordSuccess.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(
      JSON.stringify({
        input: summary.input,
        output: summary.output,
        detail: summary.detail,
      }),
    ).not.toContain("INPUT_SECRET");
    expect(result.reportJson).not.toContain("SESSION_ONLY_SECRET");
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
    render(<CsrInspector locale="en" executor={{ execute }} />);
    const file = new File(
      [Uint8Array.from([0x30, 0x03, 1, 2, 3])],
      "sample.csr",
      { type: "application/pkcs10" },
    );

    await user.upload(screen.getByLabelText("Choose CSR file"), file);
    expect(screen.getByText("sample.csr")).toBeVisible();
    expect(screen.queryByLabelText("PKCS#10 CSR")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Inspect CSR" }));

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    const request = execute.mock.calls[0]?.[0] as CsrInspectionRequest;
    expect(request.source).toMatchObject({
      kind: "file",
      fileName: "sample.csr",
    });
    if (request.source.kind === "file")
      expect([...request.source.bytes]).toEqual([0x30, 0x03, 1, 2, 3]);
  });

  it("restores session-only normalized PEM and report", async () => {
    render(<CsrInspector locale="en" executor={{ execute: vi.fn() }} />);
    act(() =>
      hooks.restore?.restore({
        version: 1,
        kind: "csr-inspector",
        state: { normalizedPem: result.normalizedPem, result },
      }),
    );
    expect(screen.getByLabelText("PKCS#10 CSR")).toHaveValue(
      result.normalizedPem,
    );
    expect(
      await screen.findByText("CN=csr.example.test, O=Example"),
    ).toBeVisible();
    await waitFor(() => expect(hooks.output).toBe(result.reportJson));
  });

  it("localizes private-key errors and clears output", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message: "Private keys are not accepted by the CSR inspector.",
        path: "input",
      },
    }));
    render(<CsrInspector locale="zh" executor={{ execute }} />);
    await user.type(screen.getByLabelText("PKCS#10 CSR"), "PRIVATE");
    await user.click(screen.getByRole("button", { name: "检查 CSR" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "不接受私钥输入",
    );
    expect(hooks.output).toBe("");
  });

  it("enables copy and downloads only after success", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({ ok: true as const, value: result }));
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:csr");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    render(<CsrInspector locale="en" executor={{ execute }} />);
    expect(
      screen.getByRole("button", { name: "Download JSON" }),
    ).toBeDisabled();
    await user.type(screen.getByLabelText("PKCS#10 CSR"), "CSR");
    await user.click(screen.getByRole("button", { name: "Inspect CSR" }));
    await screen.findByText("CN=csr.example.test, O=Example");
    await user.click(screen.getByRole("button", { name: "Copy JSON report" }));
    await user.click(screen.getByRole("button", { name: "Copy CSR SHA-256" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));
    await user.click(
      screen.getByRole("button", { name: "Download normalized PEM" }),
    );
    expect(hooks.copyText).toHaveBeenNthCalledWith(1, result.reportJson, "en");
    expect(hooks.copyText).toHaveBeenNthCalledWith(
      2,
      result.report.fingerprints.csrSha256,
      "en",
    );
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(2);
  });
});
