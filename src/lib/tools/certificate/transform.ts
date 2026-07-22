import "reflect-metadata";

import {
  AuthorityKeyIdentifierExtension,
  BasicConstraintsExtension,
  ExtendedKeyUsage,
  ExtendedKeyUsageExtension,
  KeyUsageFlags,
  KeyUsagesExtension,
  SubjectAlternativeNameExtension,
  SubjectKeyIdentifierExtension,
  X509Certificate,
  type Name,
} from "@peculiar/x509";

import { base64ToBytes, bytesToBase64 } from "@/lib/tools/binary";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  CertificateExtendedKeyUsage,
  CertificateFinding,
  CertificateInspectionOptions,
  CertificateInspectionRequest,
  CertificateInspectionResult,
  CertificateKeyUsage,
  CertificateNameAttribute,
  CertificateReport,
  CertificateSourceFormat,
} from "./types";
import { certificateInputByteLimit } from "./types";

export { certificateInputByteLimit } from "./types";
export const certificateExpiryWarningDays = 30;

const pemPattern =
  /^-----BEGIN CERTIFICATE-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END CERTIFICATE-----$/u;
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
  "2.5.29.14",
  "2.5.29.15",
  "2.5.29.17",
  "2.5.29.19",
  "2.5.29.35",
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
): ToolExecutionResult<CertificateInspectionResult> {
  return { ok: false, error: { code, message, path } };
}

function byteLengthOfText(value: string) {
  return new TextEncoder().encode(value).byteLength;
}

function parsePem(source: string) {
  const normalized = source.trim();
  if (!normalized) throw new Error("The certificate input is empty.");
  if (
    /-----BEGIN (?:PRIVATE KEY|RSA PRIVATE KEY|EC PRIVATE KEY)-----/u.test(
      normalized,
    )
  ) {
    throw new Error(
      "Private keys are not accepted by the certificate inspector.",
    );
  }
  if (
    /-----BEGIN CERTIFICATE REQUEST-----|-----BEGIN NEW CERTIFICATE REQUEST-----/u.test(
      normalized,
    )
  ) {
    throw new Error(
      "Certificate signing requests are not accepted by this tool.",
    );
  }
  const match = normalized.match(pemPattern);
  if (!match) {
    if ((normalized.match(/-----BEGIN CERTIFICATE-----/gu) ?? []).length > 1) {
      throw new Error(
        "Certificate chains and multiple PEM blocks are not supported.",
      );
    }
    throw new Error(
      "A single CERTIFICATE PEM block is required for text input.",
    );
  }
  const compact = match[1].replace(/\s/gu, "");
  const bytes = base64ToBytes(compact) as Uint8Array<ArrayBuffer>;
  if (!bytes.length || bytesToBase64(bytes) !== compact) {
    throw new Error(
      "The certificate PEM Base64 payload is invalid or non-canonical.",
    );
  }
  if (bytes.byteLength > certificateInputByteLimit) {
    throw new RangeError(
      "The decoded certificate exceeds the 1 MiB input limit.",
    );
  }
  return bytes;
}

function sourceBytes(request: CertificateInspectionRequest): {
  bytes: Uint8Array<ArrayBuffer>;
  format: CertificateSourceFormat;
} {
  if (request.source.kind === "text") {
    if (!request.source.text.trim())
      throw new Error("The certificate input is empty.");
    if (byteLengthOfText(request.source.text) > certificateInputByteLimit) {
      throw new RangeError("Certificate input is limited to 1 MiB.");
    }
    return { bytes: parsePem(request.source.text), format: "pem" };
  }
  if (!request.source.bytes.byteLength)
    throw new Error("The certificate input is empty.");
  if (request.source.bytes.byteLength > certificateInputByteLimit) {
    throw new RangeError("Certificate input is limited to 1 MiB.");
  }
  let decoded: string | null = null;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(
      request.source.bytes,
    );
  } catch {
    // Binary DER is expected to be invalid UTF-8 in many cases.
  }
  if (decoded?.includes("-----BEGIN")) {
    return { bytes: parsePem(decoded), format: "pem" };
  }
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

function formatIdentifier(value: string | undefined) {
  if (!value) return undefined;
  return value
    .replace(/[^A-Fa-f0-9]/gu, "")
    .match(/.{1,2}/gu)
    ?.join(":")
    .toLowerCase();
}

function signatureDetails(certificate: X509Certificate) {
  try {
    const algorithm = certificate.signatureAlgorithm as Algorithm & {
      hash?: Algorithm;
    };
    return {
      name: algorithm.name || "unknown",
      hash: algorithm.hash?.name,
    };
  } catch {
    return { name: "unknown" };
  }
}

function publicKeyDetails(
  certificate: X509Certificate,
): CertificateReport["publicKey"] {
  try {
    const algorithm = certificate.publicKey.algorithm as Algorithm & {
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

export function evaluateCertificateFindings(
  report: Omit<CertificateReport, "findings">,
  now: Date,
) {
  const findings: CertificateFinding[] = [];
  const notBefore = Date.parse(report.validity.notBefore);
  const notAfter = Date.parse(report.validity.notAfter);
  const nowTime = now.getTime();
  if (nowTime < notBefore) {
    findings.push({
      code: "NOT_YET_VALID",
      severity: "warning",
      path: "validity.notBefore",
    });
  } else if (nowTime >= notAfter) {
    findings.push({
      code: "EXPIRED",
      severity: "warning",
      path: "validity.notAfter",
    });
  } else if (
    notAfter - nowTime <=
    certificateExpiryWarningDays * 24 * 60 * 60 * 1000
  ) {
    findings.push({
      code: "EXPIRING_SOON",
      severity: "info",
      path: "validity.notAfter",
      details: {
        days: Math.max(
          0,
          Math.ceil((notAfter - nowTime) / (24 * 60 * 60 * 1000)),
        ),
      },
    });
  }

  const signatureText =
    `${report.signature.name} ${report.signature.hash ?? ""}`.toUpperCase();
  const knownSignatureAlgorithms = new Set([
    "RSASSA-PKCS1-V1_5",
    "RSA-PSS",
    "ECDSA",
    "EDDSA",
  ]);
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
    !knownSignatureAlgorithms.has(report.signature.name.toUpperCase())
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

  for (const extension of report.extensions.unknown.filter(
    (item) => item.critical,
  )) {
    findings.push({
      code: "UNKNOWN_CRITICAL_EXTENSION",
      severity: "warning",
      path: "extensions.unknown",
      details: { oid: extension.oid },
    });
  }
  const usages = report.extensions.keyUsage;
  const constraints = report.extensions.basicConstraints;
  const keyCertSign = usages.includes("certificate-signing");
  if (
    (keyCertSign && constraints?.ca !== true) ||
    (constraints?.ca === true && usages.length > 0 && !keyCertSign) ||
    (constraints?.pathLength !== undefined && (!constraints.ca || !keyCertSign))
  ) {
    findings.push({
      code: "KEY_USAGE_BASIC_CONSTRAINTS_MISMATCH",
      severity: "warning",
      path: "extensions.basicConstraints",
    });
  }

  if (report.selfSigned === "verified") {
    findings.push({
      code: "SELF_SIGNED",
      severity: "info",
      path: "selfSigned",
    });
  } else if (report.selfSigned === "signature-invalid") {
    findings.push({
      code: "SELF_ISSUED_SIGNATURE_INVALID",
      severity: "warning",
      path: "selfSigned",
    });
  } else if (report.selfSigned === "indeterminate") {
    findings.push({
      code: "SELF_SIGNED_INDETERMINATE",
      severity: "info",
      path: "selfSigned",
    });
  }
  findings.push({
    code: "TRUST_NOT_EVALUATED",
    severity: "info",
    path: "trustEvaluation",
  });
  return findings;
}

export async function inspectCertificate(
  request: CertificateInspectionRequest,
  options: CertificateInspectionOptions = {},
): Promise<ToolExecutionResult<CertificateInspectionResult>> {
  let source: ReturnType<typeof sourceBytes>;
  try {
    source = sourceBytes(request);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "The certificate input is invalid.";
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
  const requestedNow = request.referenceTime
    ? new Date(request.referenceTime)
    : options.now;
  const now = requestedNow ?? new Date();
  if (!Number.isFinite(now.getTime())) {
    return failure(
      "INVALID_INPUT",
      "The certificate reference time is invalid.",
      "referenceTime",
    );
  }

  try {
    const certificate = new X509Certificate(source.bytes);
    const notBefore = certificate.notBefore;
    const notAfter = certificate.notAfter;
    if (
      !Number.isFinite(notBefore.getTime()) ||
      !Number.isFinite(notAfter.getTime())
    ) {
      throw new Error("The certificate validity period is invalid.");
    }
    const extensions = certificate.extensions;
    const duplicateTypes = [
      ...new Set(
        extensions
          .map((item) => item.type)
          .filter((type, index, all) => all.indexOf(type) !== index),
      ),
    ];
    const san = certificate.getExtension(SubjectAlternativeNameExtension);
    const keyUsage = certificate.getExtension(KeyUsagesExtension);
    const eku = certificate.getExtension(ExtendedKeyUsageExtension);
    const basicConstraints = certificate.getExtension(
      BasicConstraintsExtension,
    );
    const ski = certificate.getExtension(SubjectKeyIdentifierExtension);
    const aki = certificate.getExtension(AuthorityKeyIdentifierExtension);
    let selfSigned: CertificateReport["selfSigned"] = "not-self-issued";
    if (certificate.subject === certificate.issuer) {
      try {
        selfSigned = (await certificate.isSelfSigned(crypto))
          ? "verified"
          : "signature-invalid";
      } catch {
        selfSigned = "indeterminate";
      }
    }
    const validityStatus: CertificateReport["validity"]["status"] =
      now < notBefore
        ? "not-yet-valid"
        : now >= notAfter
          ? "expired"
          : "current";
    const baseReport: Omit<CertificateReport, "findings"> = {
      schemaVersion: 1,
      sourceFormat: source.format,
      serialNumber:
        formatIdentifier(certificate.serialNumber) ?? certificate.serialNumber,
      subject: {
        displayName: certificate.subject,
        attributes: nameAttributes(certificate.subjectName),
      },
      issuer: {
        displayName: certificate.issuer,
        attributes: nameAttributes(certificate.issuerName),
      },
      validity: {
        notBefore: notBefore.toISOString(),
        notAfter: notAfter.toISOString(),
        status: validityStatus,
      },
      signature: signatureDetails(certificate),
      publicKey: publicKeyDetails(certificate),
      fingerprints: {
        sha256: formatHex(
          await crypto.subtle.digest("SHA-256", certificate.rawData),
        ),
        sha1: formatHex(
          await crypto.subtle.digest("SHA-1", certificate.rawData),
        ),
      },
      extensions: {
        subjectAlternativeNames:
          san?.names.items.map((item) => ({
            type: item.type,
            value: item.value,
          })) ?? [],
        keyUsage: keyUsages(keyUsage?.usages),
        extendedKeyUsage: extendedKeyUsages(eku?.usages.map(String)),
        basicConstraints: basicConstraints
          ? {
              ca: basicConstraints.ca,
              pathLength: basicConstraints.pathLength,
              critical: basicConstraints.critical,
            }
          : undefined,
        subjectKeyIdentifier: formatIdentifier(ski?.keyId),
        authorityKeyIdentifier: formatIdentifier(aki?.keyId),
        unknown: extensions
          .filter((item) => !knownExtensionTypes.has(item.type))
          .map((item) => ({
            oid: item.type,
            critical: item.critical,
            byteLength: item.value.byteLength,
          })),
      },
      selfSigned,
      trustEvaluation: "not-evaluated",
    };
    const findings = evaluateCertificateFindings(baseReport, now);
    for (const oid of duplicateTypes) {
      findings.splice(findings.length - 1, 0, {
        code: "DUPLICATE_EXTENSION",
        severity: "warning",
        path: "extensions",
        details: { oid },
      });
    }
    const report: CertificateReport = { ...baseReport, findings };
    return {
      ok: true,
      value: {
        report,
        reportJson: JSON.stringify(report, null, 2),
        normalizedPem: certificate.toString("pem"),
        publicKeySpki: new Uint8Array(
          certificate.publicKey.rawData.slice(0),
        ) as Uint8Array<ArrayBuffer>,
      },
    };
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      `The X.509 certificate could not be parsed: ${error instanceof Error ? error.message : "Unknown parser error"}`,
      "certificate",
    );
  }
}
