import { beforeAll, describe, expect, it } from "vitest";

import { sampleCertificatePem } from "@/test/certificate";
import { sampleCsrPem } from "@/test/csr";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type { PkiFormatResult } from "./types";
import { pkiFormatInputByteLimit } from "./types";
import {
  convertPkiFormat,
  detectPkiArtifactTypes,
  resolvePkiArtifactType,
} from "./transform";

function valueOf(result: ToolExecutionResult<PkiFormatResult>) {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function pem(label: string, bytes: Uint8Array) {
  const base64 = Buffer.from(bytes).toString("base64");
  const body = base64.match(/.{1,64}/gu)?.join("\r\n") ?? "";
  return `-----BEGIN ${label}-----\r\n${body}\r\n-----END ${label}-----\r\n`;
}

function bytesFromPem(source: string) {
  return new Uint8Array(
    Buffer.from(
      source
        .replace(/-----BEGIN [^-]+-----/u, "")
        .replace(/-----END [^-]+-----/u, "")
        .replace(/\s/gu, ""),
      "base64",
    ),
  );
}

let publicDer: Uint8Array<ArrayBuffer>;
let privateDer: Uint8Array<ArrayBuffer>;

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  publicDer = new Uint8Array(
    await crypto.subtle.exportKey("spki", pair.publicKey),
  );
  privateDer = new Uint8Array(
    await crypto.subtle.exportKey("pkcs8", pair.privateKey),
  );
});

describe("convertPkiFormat", () => {
  it("identifies and normalizes X.509 and PKCS#10 PEM objects", async () => {
    const certificate = valueOf(
      await convertPkiFormat({
        source: { kind: "text", text: sampleCertificatePem },
      }),
    );
    expect(certificate.status).toBe("converted");
    if (certificate.status !== "converted") return;
    expect(certificate.report).toMatchObject({
      artifactType: "x509-certificate",
      sourceFormat: "pem",
      pemLabel: "CERTIFICATE",
      privateMaterial: false,
      algorithms: expect.arrayContaining([
        expect.objectContaining({ role: "signature" }),
        expect.objectContaining({ role: "public-key" }),
      ]),
    });
    expect(certificate.normalizedPem).toMatch(
      /^-----BEGIN CERTIFICATE-----\n(?:[A-Za-z0-9+/=]+\n)+-----END CERTIFICATE-----\n$/u,
    );
    expect(certificate.der).toEqual(bytesFromPem(sampleCertificatePem));
    expect(certificate.report.sha256).toMatch(
      /^(?:[0-9a-f]{2}:){31}[0-9a-f]{2}$/u,
    );

    const legacyLabel = sampleCsrPem
      .replace("BEGIN CERTIFICATE REQUEST", "BEGIN NEW CERTIFICATE REQUEST")
      .replace("END CERTIFICATE REQUEST", "END NEW CERTIFICATE REQUEST");
    const csr = valueOf(
      await convertPkiFormat({ source: { kind: "text", text: legacyLabel } }),
    );
    expect(csr.status).toBe("converted");
    if (csr.status === "converted") {
      expect(csr.report.artifactType).toBe("pkcs10-csr");
      expect(csr.report.pemLabel).toBe("CERTIFICATE REQUEST");
      expect(csr.normalizedPem).toContain("BEGIN CERTIFICATE REQUEST");
      expect(csr.normalizedPem).not.toContain("NEW CERTIFICATE REQUEST");
    }
  });

  it("auto-detects SPKI and PKCS#8 DER and preserves exact bytes", async () => {
    const publicKey = valueOf(
      await convertPkiFormat({
        source: { kind: "file", bytes: publicDer, fileName: "public.der" },
      }),
    );
    expect(publicKey.status).toBe("converted");
    if (publicKey.status === "converted") {
      expect(publicKey.report).toMatchObject({
        artifactType: "spki-public-key",
        sourceFormat: "der",
        pemLabel: "PUBLIC KEY",
        algorithms: [{ role: "public-key", oid: "1.2.840.10045.2.1" }],
      });
      expect(publicKey.der).toEqual(publicDer);
    }

    const privateKey = valueOf(
      await convertPkiFormat({
        source: { kind: "file", bytes: privateDer, fileName: "private.der" },
      }),
    );
    expect(privateKey.status).toBe("converted");
    if (privateKey.status === "converted") {
      expect(privateKey.report).toMatchObject({
        artifactType: "pkcs8-private-key",
        sourceFormat: "der",
        pemLabel: "PRIVATE KEY",
        privateMaterial: true,
      });
      expect(privateKey.reportJson).not.toContain(privateKey.normalizedPem);
      expect(privateKey.reportJson).not.toContain(
        Buffer.from(privateDer).toString("base64"),
      );
    }
  });

  it("round-trips all four artifact types byte-for-byte through PEM and DER", async () => {
    const artifacts = [
      {
        type: "x509-certificate" as const,
        der: bytesFromPem(sampleCertificatePem),
        pem: sampleCertificatePem,
      },
      {
        type: "pkcs10-csr" as const,
        der: bytesFromPem(sampleCsrPem),
        pem: sampleCsrPem,
      },
      {
        type: "spki-public-key" as const,
        der: publicDer,
        pem: pem("PUBLIC KEY", publicDer),
      },
      {
        type: "pkcs8-private-key" as const,
        der: privateDer,
        pem: pem("PRIVATE KEY", privateDer),
      },
    ];

    for (const artifact of artifacts) {
      const fromPem = valueOf(
        await convertPkiFormat({
          source: { kind: "text", text: `\n ${artifact.pem}\n` },
        }),
      );
      const fromDer = valueOf(
        await convertPkiFormat({
          source: {
            kind: "file",
            bytes: artifact.der,
            fileName: `${artifact.type}.der`,
          },
        }),
      );

      expect(fromPem.status).toBe("converted");
      expect(fromDer.status).toBe("converted");
      if (fromPem.status !== "converted" || fromDer.status !== "converted") {
        continue;
      }
      expect(fromPem.report.artifactType).toBe(artifact.type);
      expect(fromDer.report.artifactType).toBe(artifact.type);
      expect(fromPem.der).toEqual(artifact.der);
      expect(fromDer.der).toEqual(artifact.der);
      expect(fromPem.normalizedPem).toBe(fromDer.normalizedPem);
      expect(fromPem.report.algorithms).not.toHaveLength(0);
      expect(
        fromPem.report.algorithms.every((algorithm) =>
          /^\d+(?:\.\d+)+$/u.test(algorithm.oid),
        ),
      ).toBe(true);
    }
  });

  it("accepts uploaded PEM and validates an explicit DER hint", async () => {
    const uploaded = valueOf(
      await convertPkiFormat({
        source: {
          kind: "file",
          bytes: new TextEncoder().encode(pem("PUBLIC KEY", publicDer)),
          fileName: "public.pem",
        },
      }),
    );
    expect(
      uploaded.status === "converted" && uploaded.report.sourceFormat,
    ).toBe("pem");

    const hinted = valueOf(
      await convertPkiFormat({
        source: { kind: "file", bytes: publicDer, fileName: "public.der" },
        artifactHint: "spki-public-key",
      }),
    );
    expect(hinted.status === "converted" && hinted.report.artifactType).toBe(
      "spki-public-key",
    );
  });

  it("resolves unique and ambiguous candidate sets without guessing", () => {
    expect(resolvePkiArtifactType(["spki-public-key"])).toBe("spki-public-key");
    expect(
      resolvePkiArtifactType(
        ["spki-public-key", "pkcs8-private-key"],
        "pkcs8-private-key",
      ),
    ).toBe("pkcs8-private-key");
    expect(
      resolvePkiArtifactType(["spki-public-key", "pkcs8-private-key"]),
    ).toBeUndefined();
    expect(() =>
      resolvePkiArtifactType(["spki-public-key"], "pkcs8-private-key"),
    ).toThrow(/does not match/u);
    expect(detectPkiArtifactTypes(publicDer)).toEqual(["spki-public-key"]);
  });

  it.each([
    ["ENCRYPTED PRIVATE KEY", "Encrypted private keys"],
    ["RSA PRIVATE KEY", "PKCS#1 and SEC1"],
    ["RSA PUBLIC KEY", "PKCS#1 and SEC1"],
    ["EC PRIVATE KEY", "PKCS#1 and SEC1"],
    ["PKCS12", "PKCS#12 and PFX"],
    ["PKCS7", "PKCS#7 and CMS"],
  ])("rejects unsupported %s PEM blocks", async (label, message) => {
    const result = await convertPkiFormat({
      source: { kind: "text", text: pem(label, privateDer) },
    });
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: expect.stringContaining(message),
      },
    });
  });

  it("rejects empty, malformed, mislabeled, multiple, and oversized input", async () => {
    await expect(
      convertPkiFormat({ source: { kind: "text", text: "" } }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT" },
    });
    await expect(
      convertPkiFormat({
        source: {
          kind: "text",
          text: "-----BEGIN PUBLIC KEY-----\nAA=A\n-----END PUBLIC KEY-----",
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await expect(
      convertPkiFormat({
        source: {
          kind: "text",
          text: pem("PUBLIC KEY", bytesFromPem(sampleCertificatePem)),
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await expect(
      convertPkiFormat({
        source: {
          kind: "text",
          text: `${pem("PUBLIC KEY", publicDer)}${pem("PUBLIC KEY", publicDer)}`,
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await expect(
      convertPkiFormat({
        source: {
          kind: "file",
          bytes: new Uint8Array(pkiFormatInputByteLimit + 1),
          fileName: "large.der",
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "LIMIT_EXCEEDED" } });
  });

  it("rejects truncated, trailing, and unknown DER structures", async () => {
    for (const bytes of [
      publicDer.slice(0, -1),
      Uint8Array.from([...publicDer, 0]),
      Uint8Array.from([0x30, 0x03, 0x02, 0x01, 0x01]),
    ]) {
      const result = await convertPkiFormat({
        source: { kind: "file", bytes, fileName: "invalid.der" },
      });
      expect(result.ok).toBe(false);
    }
  });

  it("fails closed when Web Crypto is unavailable", async () => {
    const result = await convertPkiFormat(
      { source: { kind: "text", text: pem("PUBLIC KEY", publicDer) } },
      { crypto: null },
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "crypto" },
    });
  });
});
