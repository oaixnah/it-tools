import "reflect-metadata";

import {
  BasicConstraintsExtension,
  ChallengePasswordAttribute,
  ExtendedKeyUsage,
  ExtendedKeyUsageExtension,
  KeyUsageFlags,
  KeyUsagesExtension,
  Pkcs10CertificateRequest,
  SubjectAlternativeNameExtension,
  type Name,
} from "@peculiar/x509";

import { base64ToBytes, bytesToBase64 } from "@/lib/tools/binary";
import type {
  CertificateExtendedKeyUsage,
  CertificateKeyUsage,
  CertificateNameAttribute,
} from "@/lib/tools/certificate/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  CsrFinding,
  CsrInspectionOptions,
  CsrInspectionRequest,
  CsrInspectionResult,
  CsrReport,
  CsrSourceFormat,
} from "./types";
import { csrInputByteLimit } from "./types";

export { csrInputByteLimit } from "./types";

const pemPattern =
  /^-----BEGIN (CERTIFICATE REQUEST|NEW CERTIFICATE REQUEST)-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END \1-----$/u;
const extensionRequestOid = "1.2.840.113549.1.9.14";
const challengePasswordOid = "1.2.840.113549.1.9.7";
const knownNameOids: Record<string, string> = {
  CN: "2.5.4.3",
  C: "2.5.4.6",
  L: "2.5.4.7",
  ST: "2.5.4.8",
  O: "2.5.4.10",
  OU: "2.5.4.11",
  STREET: "2.5.4.9",
  E: "1.2.840.113549.1.9.1",
  emailAddress: "1.2.840.113549.1.9.1",
};
const knownExtensionTypes = new Set([
  "2.5.29.15",
  "2.5.29.17",
  "2.5.29.19",
  "2.5.29.37",
]);
const extendedKeyUsageNames: Partial<Record<string, string>> = {
  [ExtendedKeyUsage.serverAuth]: "server-auth",
  [ExtendedKeyUsage.clientAuth]: "client-auth",
  [ExtendedKeyUsage.codeSigning]: "code-signing",
  [ExtendedKeyUsage.emailProtection]: "email-protection",
  [ExtendedKeyUsage.timeStamping]: "time-stamping",
  [ExtendedKeyUsage.ocspSigning]: "ocsp-signing",
  "2.5.29.37.0": "any-extended-key-usage",
};
const keyUsageFlags: Array<[KeyUsageFlags, CertificateKeyUsage]> = [
  [KeyUsageFlags.digitalSignature, "digital-signature"],
  [KeyUsageFlags.nonRepudiation, "content-commitment"],
  [KeyUsageFlags.keyEncipherment, "key-encipherment"],
  [KeyUsageFlags.dataEncipherment, "data-encipherment"],
  [KeyUsageFlags.keyAgreement, "key-agreement"],
  [KeyUsageFlags.keyCertSign, "certificate-signing"],
  [KeyUsageFlags.cRLSign, "crl-signing"],
  [KeyUsageFlags.encipherOnly, "encipher-only"],
  [KeyUsageFlags.decipherOnly, "decipher-only"],
];

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<CsrInspectionResult> {
  return { ok: false, error: { code, message, path } };
}

function byteLengthOfText(value: string) {
  return new TextEncoder().encode(value).byteLength;
}

function assertSingleDerSequence(bytes: Uint8Array<ArrayBuffer>) {
  if (bytes.byteLength < 2 || bytes[0] !== 0x30) {
    throw new Error("The CSR must be one DER SEQUENCE.");
  }
  const firstLength = bytes[1];
  let headerLength = 2;
  let contentLength = 0;
  if ((firstLength & 0x80) === 0) {
    contentLength = firstLength;
  } else {
    const lengthBytes = firstLength & 0x7f;
    if (
      lengthBytes === 0 ||
      lengthBytes > 4 ||
      bytes.byteLength < 2 + lengthBytes ||
      bytes[2] === 0
    ) {
      throw new Error("The CSR uses an invalid DER length.");
    }
    headerLength += lengthBytes;
    for (let index = 0; index < lengthBytes; index += 1) {
      contentLength = contentLength * 256 + bytes[2 + index];
    }
    if (contentLength < 128) {
      throw new Error("The CSR uses a non-canonical DER length.");
    }
  }
  if (headerLength + contentLength !== bytes.byteLength) {
    throw new Error("The CSR contains trailing or truncated DER data.");
  }
}

function parsePem(source: string) {
  const normalized = source.trim();
  if (!normalized) throw new Error("The CSR input is empty.");
  if (
    /-----BEGIN (?:PRIVATE KEY|RSA PRIVATE KEY|EC PRIVATE KEY)-----/u.test(
      normalized,
    )
  ) {
    throw new Error("Private keys are not accepted by the CSR inspector.");
  }
  if (/-----BEGIN CERTIFICATE-----/u.test(normalized)) {
    throw new Error(
      "X.509 certificates are not accepted by the CSR inspector.",
    );
  }
  const match = normalized.match(pemPattern);
  if (!match) {
    if ((normalized.match(/-----BEGIN /gu) ?? []).length > 1) {
      throw new Error("Multiple PEM blocks are not supported.");
    }
    throw new Error(
      "A single PKCS#10 CERTIFICATE REQUEST PEM block is required.",
    );
  }
  const compact = match[2].replace(/\s/gu, "");
  const bytes = base64ToBytes(compact) as Uint8Array<ArrayBuffer>;
  if (!bytes.length || bytesToBase64(bytes) !== compact) {
    throw new Error("The CSR PEM Base64 payload is invalid or non-canonical.");
  }
  if (bytes.byteLength > csrInputByteLimit) {
    throw new RangeError("The decoded CSR exceeds the 1 MiB input limit.");
  }
  assertSingleDerSequence(bytes);
  return bytes;
}

function sourceBytes(request: CsrInspectionRequest): {
  bytes: Uint8Array<ArrayBuffer>;
  format: CsrSourceFormat;
} {
  if (request.source.kind === "text") {
    if (!request.source.text.trim()) throw new Error("The CSR input is empty.");
    if (byteLengthOfText(request.source.text) > csrInputByteLimit) {
      throw new RangeError("CSR input is limited to 1 MiB.");
    }
    return { bytes: parsePem(request.source.text), format: "pem" };
  }
  if (!request.source.bytes.byteLength)
    throw new Error("The CSR input is empty.");
  if (request.source.bytes.byteLength > csrInputByteLimit) {
    throw new RangeError("CSR input is limited to 1 MiB.");
  }
  let decoded: string | null = null;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(
      request.source.bytes,
    );
  } catch {
    // Binary DER commonly is not valid UTF-8.
  }
  if (decoded?.includes("-----BEGIN")) {
    return { bytes: parsePem(decoded), format: "pem" };
  }
  assertSingleDerSequence(request.source.bytes);
  return { bytes: request.source.bytes, format: "der" };
}

function nameAttributes(name: Name): CertificateNameAttribute[] {
  return name.toJSON().flatMap((part) =>
    Object.entries(part).map(([type, values]) => ({
      type,
      oid: /^\d+(?:\.\d+)+$/u.test(type) ? type : knownNameOids[type],
      values: [...values],
    })),
  );
}

function formatHex(bytes: BufferSource) {
  const view = ArrayBuffer.isView(bytes)
    ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    : new Uint8Array(bytes);
  return [...view].map((byte) => byte.toString(16).padStart(2, "0")).join(":");
}

function signatureDetails(request: Pkcs10CertificateRequest) {
  try {
    const algorithm = request.signatureAlgorithm as Algorithm & {
      hash?: Algorithm;
    };
    return { name: algorithm.name || "unknown", hash: algorithm.hash?.name };
  } catch {
    return { name: "unknown" };
  }
}

function publicKeyDetails(
  request: Pkcs10CertificateRequest,
): CsrReport["publicKey"] {
  try {
    const algorithm = request.publicKey.algorithm as Algorithm & {
      modulusLength?: number;
      namedCurve?: string;
    };
    if (typeof algorithm.modulusLength === "number") {
      return {
        kind: "rsa",
        name: algorithm.name || "RSA",
        modulusLength: algorithm.modulusLength,
      };
    }
    if (typeof algorithm.namedCurve === "string") {
      return {
        kind: "ec",
        name: algorithm.name || "EC",
        namedCurve: algorithm.namedCurve,
      };
    }
    return { kind: "unknown", name: algorithm.name || "unknown" };
  } catch {
    return { kind: "unknown", name: "unknown" };
  }
}

function keyUsages(flags: KeyUsageFlags | undefined) {
  if (flags === undefined) return [];
  return keyUsageFlags
    .filter(([flag]) => (flags & flag) === flag)
    .map(([, name]) => name);
}

function extendedKeyUsages(
  values: readonly string[] | undefined,
): CertificateExtendedKeyUsage[] {
  return (values ?? []).map((oid) => ({
    oid,
    name: extendedKeyUsageNames[oid],
  }));
}

export function evaluateCsrFindings(report: Omit<CsrReport, "findings">) {
  const findings: CsrFinding[] = [];
  if (report.signature.status === "invalid") {
    findings.push({
      code: "SIGNATURE_INVALID",
      severity: "warning",
      path: "signature.status",
    });
  } else if (report.signature.status === "indeterminate") {
    findings.push({
      code: "SIGNATURE_INDETERMINATE",
      severity: "warning",
      path: "signature.status",
    });
  }
  const signatureText =
    `${report.signature.name} ${report.signature.hash ?? ""}`.toUpperCase();
  if (
    signatureText.includes("MD5") ||
    signatureText.includes("SHA-1") ||
    signatureText.includes("SHA1")
  ) {
    findings.push({
      code: "WEAK_SIGNATURE_HASH",
      severity: "warning",
      path: "signature.hash",
      details: { algorithm: report.signature.hash ?? report.signature.name },
    });
  } else if (
    !new Set(["RSASSA-PKCS1-V1_5", "RSA-PSS", "ECDSA", "EDDSA"]).has(
      report.signature.name.toUpperCase(),
    )
  ) {
    findings.push({
      code: "UNKNOWN_SIGNATURE_ALGORITHM",
      severity: "warning",
      path: "signature",
    });
  }
  if (
    report.publicKey.kind === "rsa" &&
    (report.publicKey.modulusLength ?? 0) < 2048
  ) {
    findings.push({
      code: "WEAK_RSA_KEY",
      severity: "warning",
      path: "publicKey.modulusLength",
      details: { bits: report.publicKey.modulusLength ?? 0 },
    });
  } else if (
    report.publicKey.kind === "unknown" ||
    (report.publicKey.kind === "ec" &&
      !["P-256", "P-384", "P-521"].includes(report.publicKey.namedCurve ?? ""))
  ) {
    findings.push({
      code: "UNSUPPORTED_PUBLIC_KEY",
      severity: "warning",
      path: "publicKey",
      details: { algorithm: report.publicKey.name },
    });
  }
  for (const extension of report.requestedExtensions.unknown.filter(
    (item) => item.critical,
  )) {
    findings.push({
      code: "UNKNOWN_CRITICAL_EXTENSION",
      severity: "warning",
      path: "requestedExtensions.unknown",
      details: { oid: extension.oid },
    });
  }
  if (
    report.requestedExtensions.basicConstraints?.ca ||
    report.requestedExtensions.keyUsage.includes("certificate-signing") ||
    report.requestedExtensions.keyUsage.includes("crl-signing")
  ) {
    findings.push({
      code: "CA_CAPABILITY_REQUESTED",
      severity: "warning",
      path: "requestedExtensions",
    });
  }
  if (report.challengePassword.present) {
    findings.push({
      code: "CHALLENGE_PASSWORD_PRESENT",
      severity: "warning",
      path: "challengePassword",
      details: { length: report.challengePassword.length ?? 0 },
    });
  }
  findings.push({
    code: "CA_POLICY_NOT_EVALUATED",
    severity: "info",
    path: "findings",
  });
  return findings;
}

export async function inspectCsr(
  input: CsrInspectionRequest,
  options: CsrInspectionOptions = {},
): Promise<ToolExecutionResult<CsrInspectionResult>> {
  let source: ReturnType<typeof sourceBytes>;
  try {
    source = sourceBytes(input);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The CSR input is invalid.";
    return failure(
      error instanceof RangeError
        ? "LIMIT_EXCEEDED"
        : message.includes("empty")
          ? "EMPTY_INPUT"
          : "INVALID_INPUT",
      message,
      "input",
    );
  }
  const crypto =
    options.crypto === undefined ? globalThis.crypto : options.crypto;
  if (!crypto?.subtle) {
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  }

  try {
    const request = new Pkcs10CertificateRequest(source.bytes);
    let signatureStatus: CsrReport["signature"]["status"];
    try {
      signatureStatus = (await request.verify(crypto)) ? "valid" : "invalid";
    } catch {
      signatureStatus = "indeterminate";
    }
    const extensions = request.extensions;
    const duplicateTypes = [
      ...new Set(
        extensions
          .map((item) => item.type)
          .filter((type, index, all) => all.indexOf(type) !== index),
      ),
    ];
    const san = extensions.find(
      (item) => item instanceof SubjectAlternativeNameExtension,
    );
    const keyUsage = extensions.find(
      (item) => item instanceof KeyUsagesExtension,
    );
    const eku = extensions.find(
      (item) => item instanceof ExtendedKeyUsageExtension,
    );
    const basicConstraints = extensions.find(
      (item) => item instanceof BasicConstraintsExtension,
    );
    const challenge = request.attributes.find(
      (item) => item instanceof ChallengePasswordAttribute,
    );
    const baseReport: Omit<CsrReport, "findings"> = {
      schemaVersion: 1,
      sourceFormat: source.format,
      subject: {
        displayName: request.subject,
        attributes: nameAttributes(request.subjectName),
      },
      signature: { ...signatureDetails(request), status: signatureStatus },
      publicKey: publicKeyDetails(request),
      fingerprints: {
        csrSha256: formatHex(
          await crypto.subtle.digest("SHA-256", request.rawData),
        ),
        spkiSha256: formatHex(
          await request.publicKey.getThumbprint("SHA-256", crypto),
        ),
      },
      attributes: request.attributes.map((attribute) => ({
        oid: attribute.type,
        name:
          attribute.type === extensionRequestOid
            ? "extension-request"
            : attribute.type === challengePasswordOid
              ? "challenge-password"
              : undefined,
        valueCount: attribute.values.length,
        byteLength: attribute.values.reduce(
          (total, value) => total + value.byteLength,
          0,
        ),
        sensitive: attribute.type === challengePasswordOid,
      })),
      challengePassword: {
        present: Boolean(challenge),
        length:
          challenge instanceof ChallengePasswordAttribute
            ? challenge.password.length
            : undefined,
        redacted: true,
      },
      requestedExtensions: {
        subjectAlternativeNames:
          san instanceof SubjectAlternativeNameExtension
            ? san.names.items.map((item) => ({
                type: item.type,
                value: item.value,
              }))
            : [],
        keyUsage:
          keyUsage instanceof KeyUsagesExtension
            ? keyUsages(keyUsage.usages)
            : [],
        extendedKeyUsage:
          eku instanceof ExtendedKeyUsageExtension
            ? extendedKeyUsages(eku.usages.map(String))
            : [],
        basicConstraints:
          basicConstraints instanceof BasicConstraintsExtension
            ? {
                ca: basicConstraints.ca,
                pathLength: basicConstraints.pathLength,
                critical: basicConstraints.critical,
              }
            : undefined,
        unknown: extensions
          .filter((item) => !knownExtensionTypes.has(item.type))
          .map((item) => ({
            oid: item.type,
            critical: item.critical,
            byteLength: item.value.byteLength,
          })),
      },
    };
    const findings = evaluateCsrFindings(baseReport);
    for (const oid of duplicateTypes) {
      findings.splice(findings.length - 1, 0, {
        code: "DUPLICATE_EXTENSION",
        severity: "warning",
        path: "requestedExtensions",
        details: { oid },
      });
    }
    const report: CsrReport = { ...baseReport, findings };
    return {
      ok: true,
      value: {
        report,
        reportJson: JSON.stringify(report, null, 2),
        normalizedPem: request.toString("pem"),
      },
    };
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      `The PKCS#10 CSR could not be parsed: ${error instanceof Error ? error.message : "Unknown parser error"}`,
      "csr",
    );
  }
}
