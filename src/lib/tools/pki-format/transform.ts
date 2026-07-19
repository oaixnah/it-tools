import { CertificationRequest } from "@peculiar/asn1-csr";
import { PrivateKeyInfo } from "@peculiar/asn1-pkcs8";
import { AsnParser, AsnSerializer } from "@peculiar/asn1-schema";
import { Certificate, SubjectPublicKeyInfo } from "@peculiar/asn1-x509";

import { base64ToBytes, bytesToBase64 } from "@/lib/tools/binary";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  PkiArtifactType,
  PkiFormatAlgorithm,
  PkiFormatDependencies,
  PkiFormatReport,
  PkiFormatRequest,
  PkiFormatResult,
} from "./types";
import { pkiFormatInputByteLimit } from "./types";

export { pkiFormatInputByteLimit } from "./types";

const artifactTypes: readonly PkiArtifactType[] = [
  "x509-certificate",
  "pkcs10-csr",
  "spki-public-key",
  "pkcs8-private-key",
];

const labels: Record<PkiArtifactType, PkiFormatReport["pemLabel"]> = {
  "x509-certificate": "CERTIFICATE",
  "pkcs10-csr": "CERTIFICATE REQUEST",
  "spki-public-key": "PUBLIC KEY",
  "pkcs8-private-key": "PRIVATE KEY",
};

const labelTypes: Partial<Record<string, PkiArtifactType>> = {
  CERTIFICATE: "x509-certificate",
  "CERTIFICATE REQUEST": "pkcs10-csr",
  "NEW CERTIFICATE REQUEST": "pkcs10-csr",
  "PUBLIC KEY": "spki-public-key",
  "PRIVATE KEY": "pkcs8-private-key",
};

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<PkiFormatResult> {
  return { ok: false, error: { code, message, path } };
}

function bytesEqual(left: Uint8Array, right: Uint8Array) {
  return (
    left.byteLength === right.byteLength &&
    left.every((value, index) => value === right[index])
  );
}

function assertSingleDerSequence(bytes: Uint8Array<ArrayBuffer>) {
  if (bytes.byteLength < 2 || bytes[0] !== 0x30) {
    throw new Error("The input must be one DER SEQUENCE.");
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
      throw new Error("The input uses an invalid DER length.");
    }
    headerLength += lengthBytes;
    for (let index = 0; index < lengthBytes; index += 1) {
      contentLength = contentLength * 256 + bytes[2 + index];
    }
    if (contentLength < 128) {
      throw new Error("The input uses a non-canonical DER length.");
    }
  }
  if (headerLength + contentLength !== bytes.byteLength) {
    throw new Error("The input contains trailing or truncated DER data.");
  }
}

function pemFor(label: PkiFormatReport["pemLabel"], bytes: Uint8Array) {
  const body =
    bytesToBase64(bytes)
      .match(/.{1,64}/gu)
      ?.join("\n") ?? "";
  return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----\n`;
}

function parsePem(source: string) {
  const normalized = source.trim();
  if (!normalized) throw new Error("EMPTY:The PEM input is empty.");
  if ((normalized.match(/-----BEGIN /gu) ?? []).length !== 1) {
    throw new Error("A single PEM block is required.");
  }
  const match = normalized.match(
    /^-----BEGIN ([A-Z0-9 ]+)-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END \1-----$/u,
  );
  if (!match) throw new Error("The PEM block is malformed.");
  const artifactType = labelTypes[match[1]];
  if (!artifactType) {
    const label = match[1];
    if (label === "ENCRYPTED PRIVATE KEY") {
      throw new Error("Encrypted private keys are not supported.");
    }
    if (
      label === "RSA PRIVATE KEY" ||
      label === "RSA PUBLIC KEY" ||
      label === "EC PRIVATE KEY"
    ) {
      throw new Error("PKCS#1 and SEC1 key formats are not supported.");
    }
    if (label === "PKCS12" || label === "PFX") {
      throw new Error("PKCS#12 and PFX containers are not supported.");
    }
    if (label === "PKCS7" || label === "CMS") {
      throw new Error("PKCS#7 and CMS containers are not supported.");
    }
    throw new Error(`The PEM label ${label} is not supported.`);
  }
  const compact = match[2].replace(/\s/gu, "");
  const bytes = base64ToBytes(compact) as Uint8Array<ArrayBuffer>;
  if (!bytes.byteLength || bytesToBase64(bytes) !== compact) {
    throw new Error("The PEM Base64 payload is invalid or non-canonical.");
  }
  if (bytes.byteLength > pkiFormatInputByteLimit) {
    throw new RangeError("The decoded object exceeds the 1 MiB input limit.");
  }
  assertSingleDerSequence(bytes);
  return { bytes, artifactType };
}

function sourceData(request: PkiFormatRequest): {
  bytes: Uint8Array<ArrayBuffer>;
  sourceFormat: "pem" | "der";
  pemType?: PkiArtifactType;
} {
  if (request.source.kind === "text") {
    if (!request.source.text.trim())
      throw new Error("EMPTY:The PEM input is empty.");
    if (
      new TextEncoder().encode(request.source.text).byteLength >
      pkiFormatInputByteLimit
    ) {
      throw new RangeError("Input is limited to 1 MiB.");
    }
    const parsed = parsePem(request.source.text);
    return {
      bytes: parsed.bytes,
      sourceFormat: "pem",
      pemType: parsed.artifactType,
    };
  }

  if (!request.source.bytes.byteLength)
    throw new Error("EMPTY:The file is empty.");
  if (request.source.bytes.byteLength > pkiFormatInputByteLimit) {
    throw new RangeError("Input is limited to 1 MiB.");
  }
  let text: string | undefined;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(
      request.source.bytes,
    );
  } catch {
    // Binary DER commonly is not valid UTF-8.
  }
  if (text?.includes("-----BEGIN ")) {
    const parsed = parsePem(text);
    return {
      bytes: parsed.bytes,
      sourceFormat: "pem",
      pemType: parsed.artifactType,
    };
  }
  assertSingleDerSequence(request.source.bytes);
  return { bytes: request.source.bytes, sourceFormat: "der" };
}

function parseArtifact(
  bytes: Uint8Array<ArrayBuffer>,
  artifactType: PkiArtifactType,
) {
  let value: unknown;
  let algorithms: PkiFormatAlgorithm[];
  switch (artifactType) {
    case "x509-certificate": {
      const certificate = AsnParser.parse(bytes, Certificate);
      value = certificate;
      algorithms = [
        { role: "signature", oid: certificate.signatureAlgorithm.algorithm },
        {
          role: "public-key",
          oid: certificate.tbsCertificate.subjectPublicKeyInfo.algorithm
            .algorithm,
        },
      ];
      break;
    }
    case "pkcs10-csr": {
      const csr = AsnParser.parse(bytes, CertificationRequest);
      if (csr.certificationRequestInfo.version !== 0) {
        throw new Error("Only PKCS#10 version 1 requests are supported.");
      }
      value = csr;
      algorithms = [
        { role: "signature", oid: csr.signatureAlgorithm.algorithm },
        {
          role: "public-key",
          oid: csr.certificationRequestInfo.subjectPKInfo.algorithm.algorithm,
        },
      ];
      break;
    }
    case "spki-public-key": {
      const publicKey = AsnParser.parse(bytes, SubjectPublicKeyInfo);
      value = publicKey;
      algorithms = [{ role: "public-key", oid: publicKey.algorithm.algorithm }];
      break;
    }
    case "pkcs8-private-key": {
      const privateKey = AsnParser.parse(bytes, PrivateKeyInfo);
      if (privateKey.version !== 0) {
        throw new Error(
          "Only unencrypted PKCS#8 PrivateKeyInfo version 1 is supported.",
        );
      }
      value = privateKey;
      algorithms = [
        { role: "private-key", oid: privateKey.privateKeyAlgorithm.algorithm },
      ];
      break;
    }
  }
  const serialized = new Uint8Array(AsnSerializer.serialize(value));
  if (!bytesEqual(serialized, bytes)) {
    throw new Error(
      "The ASN.1 object is not canonical DER for the selected type.",
    );
  }
  return algorithms;
}

export function detectPkiArtifactTypes(bytes: Uint8Array<ArrayBuffer>) {
  return artifactTypes.filter((artifactType) => {
    try {
      parseArtifact(bytes, artifactType);
      return true;
    } catch {
      return false;
    }
  });
}

export function resolvePkiArtifactType(
  candidates: readonly PkiArtifactType[],
  hint?: PkiArtifactType,
) {
  if (hint) {
    if (!candidates.includes(hint)) {
      throw new Error(
        "The selected object type does not match the DER structure.",
      );
    }
    return hint;
  }
  return candidates.length === 1 ? candidates[0] : undefined;
}

function formatHex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join(":");
}

export async function convertPkiFormat(
  request: PkiFormatRequest,
  dependencies: PkiFormatDependencies = {},
): Promise<ToolExecutionResult<PkiFormatResult>> {
  let source: ReturnType<typeof sourceData>;
  try {
    source = sourceData(request);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The input is invalid.";
    if (message.startsWith("EMPTY:")) {
      return failure("EMPTY_INPUT", message.slice(6), "input");
    }
    if (error instanceof RangeError) {
      return failure("LIMIT_EXCEEDED", message, "input");
    }
    return failure("INVALID_INPUT", message, "input");
  }

  const candidates = source.pemType
    ? [source.pemType]
    : detectPkiArtifactTypes(source.bytes);
  if (!candidates.length) {
    return failure(
      "INVALID_INPUT",
      "The DER object is not a supported X.509, PKCS#10, SPKI, or PKCS#8 structure.",
      "input",
    );
  }
  if (!source.pemType && candidates.length > 1 && !request.artifactHint) {
    return { ok: true, value: { status: "ambiguous", candidates } };
  }

  let artifactType: PkiArtifactType;
  let algorithms: PkiFormatAlgorithm[];
  try {
    artifactType =
      source.pemType ??
      resolvePkiArtifactType(candidates, request.artifactHint)!;
    algorithms = parseArtifact(source.bytes, artifactType);
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      error instanceof Error ? error.message : "The object type is invalid.",
      request.artifactHint ? "artifactHint" : "input",
    );
  }

  const crypto =
    dependencies.crypto === undefined ? globalThis.crypto : dependencies.crypto;
  if (!crypto?.subtle) {
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  }
  try {
    const digest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", source.bytes),
    );
    const report: PkiFormatReport = {
      schemaVersion: 1,
      artifactType,
      sourceFormat: source.sourceFormat,
      pemLabel: labels[artifactType],
      byteLength: source.bytes.byteLength,
      algorithms,
      sha256: formatHex(digest),
      privateMaterial: artifactType === "pkcs8-private-key",
    };
    return {
      ok: true,
      value: {
        status: "converted",
        report,
        reportJson: JSON.stringify(report, null, 2),
        normalizedPem: pemFor(report.pemLabel, source.bytes),
        der: source.bytes.slice(),
      },
    };
  } catch {
    return failure("INTERNAL_ERROR", "SHA-256 is unavailable.", "crypto");
  }
}
