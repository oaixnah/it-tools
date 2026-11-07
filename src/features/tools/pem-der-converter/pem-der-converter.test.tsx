import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PkiFormatResult } from "@/lib/tools/pki-format/types";
import { PemDerConverter } from "./pem-der-converter";

const hooks = vi.hoisted(() => ({
  output: "",
  copyText: vi.fn(async () => undefined),
}));

vi.mock("../text/text-tool-shared", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../text/text-tool-shared")>();
  return { ...actual, copyText: hooks.copyText };
});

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

const publicResult: Extract<PkiFormatResult, { status: "converted" }> = {
  status: "converted",
  report: {
    schemaVersion: 1,
    artifactType: "x509-certificate",
    sourceFormat: "pem",
    pemLabel: "CERTIFICATE",
    byteLength: 3,
    algorithms: [
      { role: "signature", oid: "1.2.840.113549.1.1.11" },
      { role: "public-key", oid: "1.2.840.113549.1.1.1" },
    ],
    sha256: "aa:bb",
    privateMaterial: false,
  },
  reportJson: '{"artifactType":"x509-certificate"}',
  normalizedPem:
    "-----BEGIN CERTIFICATE-----\nAQID\n-----END CERTIFICATE-----\n",
  der: Uint8Array.from([1, 2, 3]),
};

const privateResult: Extract<PkiFormatResult, { status: "converted" }> = {
  ...publicResult,
  report: {
    ...publicResult.report,
    artifactType: "pkcs8-private-key",
    pemLabel: "PRIVATE KEY",
    algorithms: [{ role: "private-key", oid: "1.2.840.10045.2.1" }],
    privateMaterial: true,
  },
  normalizedPem:
    "-----BEGIN PRIVATE KEY-----\nAQID\n-----END PRIVATE KEY-----\n",
};

beforeEach(() => {
  hooks.output = "";
  hooks.copyText.mockClear();
  vi.restoreAllMocks();
});

describe("PemDerConverter", () => {
  it("converts pasted public PEM and exposes only its normalized public output", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: publicResult,
    }));
    render(<PemDerConverter locale="en" executor={{ execute }} />);

    await user.type(
      screen.getByLabelText("PEM object"),
      "-----BEGIN CERTIFICATE-----",
    );
    await user.click(
      screen.getByRole("button", { name: "Inspect and convert" }),
    );

    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute.mock.calls[0]?.[0]).toMatchObject({
      source: {
        kind: "text",
        text: expect.stringContaining("BEGIN CERTIFICATE"),
      },
    });
    expect(await screen.findByText("X.509 certificate")).toBeVisible();
    expect(screen.getByText(/1\.2\.840\.113549\.1\.1\.11/u)).toBeVisible();
    expect(screen.getByLabelText("Normalized PEM")).toHaveValue(
      publicResult.normalizedPem,
    );
    expect(hooks.output).toBe(publicResult.normalizedPem);
    expect(
      screen.getByRole("link", { name: "Open detailed inspector" }),
    ).toHaveAttribute("href", "/en/tools/certificate-inspector");
  });

  it("uploads DER bytes without registering file data as a draft", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: {
        ...publicResult,
        report: { ...publicResult.report, sourceFormat: "der" as const },
      },
    }));
    render(<PemDerConverter locale="en" executor={{ execute }} />);

    await user.upload(
      screen.getByLabelText("Choose PEM or DER file"),
      new File([Uint8Array.from([0x30, 1, 0])], "object.der"),
    );
    expect(screen.getByText("object.der")).toBeVisible();
    expect(screen.queryByLabelText("PEM object")).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Inspect and convert" }),
    );
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    const request = execute.mock.calls[0]?.[0];
    expect(request?.source).toMatchObject({
      kind: "file",
      fileName: "object.der",
    });
    if (request?.source.kind === "file") {
      expect([...request.source.bytes]).toEqual([0x30, 1, 0]);
    }
  });

  it("requires an explicit type confirmation for ambiguous DER", async () => {
    const user = userEvent.setup();
    const execute = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        value: {
          status: "ambiguous",
          candidates: ["spki-public-key", "pkcs8-private-key"],
        },
      })
      .mockResolvedValueOnce({ ok: true, value: publicResult });
    render(<PemDerConverter locale="en" executor={{ execute }} />);

    await user.upload(
      screen.getByLabelText("Choose PEM or DER file"),
      new File([Uint8Array.from([0x30, 1, 0])], "ambiguous.der"),
    );
    await user.click(
      screen.getByRole("button", { name: "Inspect and convert" }),
    );
    expect(
      await screen.findByText(/matches more than one object type/u),
    ).toBeVisible();
    await user.click(screen.getByLabelText("Object type"));
    await user.click(
      screen.getByRole("option", { name: "PKCS#8 private key" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Confirm object type" }),
    );

    await waitFor(() => expect(execute).toHaveBeenCalledTimes(2));
    expect(execute.mock.calls[1]?.[0]).toMatchObject({
      artifactHint: "pkcs8-private-key",
    });
  });

  it("hides private PEM by default and never registers it for handoff", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: privateResult,
    }));
    render(<PemDerConverter locale="en" executor={{ execute }} />);

    await user.type(screen.getByLabelText("PEM object"), "PRIVATE");
    await user.click(
      screen.getByRole("button", { name: "Inspect and convert" }),
    );
    expect(await screen.findByText("PKCS#8 private key")).toBeVisible();
    expect(screen.queryByLabelText("Normalized PEM")).toBeNull();
    expect(hooks.output).toBe("");

    await user.click(
      screen.getByRole("button", { name: "Show private-key PEM" }),
    );
    expect(screen.getByLabelText("Normalized PEM")).toHaveValue(
      privateResult.normalizedPem,
    );
    await user.click(screen.getByRole("button", { name: "Copy PEM" }));
    expect(hooks.copyText).toHaveBeenCalledWith(
      privateResult.normalizedPem,
      "en",
    );
    expect(hooks.output).toBe("");
  });

  it("copies safe summaries, downloads each representation, and clears output", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: true as const,
      value: publicResult,
    }));
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:pki");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    render(<PemDerConverter locale="en" executor={{ execute }} />);

    await user.type(screen.getByLabelText("PEM object"), "CERTIFICATE");
    await user.click(
      screen.getByRole("button", { name: "Inspect and convert" }),
    );
    await screen.findByText("X.509 certificate");
    await user.click(screen.getByRole("button", { name: "Copy JSON summary" }));
    await user.click(screen.getByRole("button", { name: "Copy SHA-256" }));
    await user.click(screen.getByRole("button", { name: "Download JSON" }));
    await user.click(screen.getByRole("button", { name: "Download PEM" }));
    await user.click(screen.getByRole("button", { name: "Download DER" }));
    expect(hooks.copyText).toHaveBeenNthCalledWith(
      1,
      publicResult.reportJson,
      "en",
    );
    expect(hooks.copyText).toHaveBeenNthCalledWith(2, "aa:bb", "en");
    expect(URL.createObjectURL).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("PEM object")).toHaveValue("");
    expect(screen.queryByText("X.509 certificate")).toBeNull();
    expect(hooks.output).toBe("");
  });

  it("localizes parser failures", async () => {
    const user = userEvent.setup();
    const execute = vi.fn(async () => ({
      ok: false as const,
      error: {
        code: "INVALID_INPUT" as const,
        message: "Encrypted private keys are not supported.",
        path: "input",
      },
    }));
    render(<PemDerConverter locale="zh" executor={{ execute }} />);
    await user.type(screen.getByLabelText("PEM 对象"), "ENCRYPTED");
    await user.click(screen.getByRole("button", { name: "识别并转换" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "首版不支持加密私钥",
    );
  });
});
