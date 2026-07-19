import "reflect-metadata";

import {
  Pkcs10CertificateRequestGenerator,
  SubjectAlternativeNameExtension,
} from "@peculiar/x509";

import { inspectCsr } from "@/lib/tools/csr/transform";
import {
  generateKeyPair,
  importKeyMaterial,
} from "@/lib/tools/key-pair/transform";
import type { KeyPurpose } from "@/lib/tools/key-pair/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  CsrGenerationOptions,
  CsrGenerationRequest,
  CsrGenerationResult,
  CsrGeneratorSanEntry,
  CsrGeneratorSubject,
} from "./types";
import {
  csrGeneratorKeyInputByteLimit,
  csrGeneratorMaxSanEntries,
} from "./types";

export {
  csrGeneratorKeyInputByteLimit,
  csrGeneratorMaxSanEntries,
} from "./types";

const subjectFields: Array<[keyof CsrGeneratorSubject, string, string]> = [
  ["country", "C", "Country"],
  ["stateOrProvince", "ST", "State or province"],
  ["locality", "L", "Locality"],
  ["organization", "O", "Organization"],
  ["organizationalUnit", "OU", "Organizational unit"],
  ["commonName", "CN", "Common name"],
];

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<CsrGenerationResult> {
  return { ok: false, error: { code, message, path } };
}

function normalizedSubject(subject: CsrGeneratorSubject) {
  const normalized = { ...subject };
  for (const [field, , label] of subjectFields) {
    const value = subject[field].trim();
    if (value.length > 256) {
      throw new Error(`${label} is limited to 256 characters.`);
    }
    if (/\p{Cc}/u.test(value)) {
      throw new Error(`${label} must not contain control characters.`);
    }
    normalized[field] = value;
  }
  if (normalized.country && !/^[A-Za-z]{2}$/u.test(normalized.country)) {
    throw new Error("Country must contain exactly two ASCII letters.");
  }
  normalized.country = normalized.country.toUpperCase();
  return normalized;
}

function normalizeDns(value: string) {
  if (![...value].every((character) => character.codePointAt(0)! <= 0x7f)) {
    throw new Error("DNS names must use ASCII or Punycode.");
  }
  const normalized = value.toLowerCase();
  if (normalized.length > 253) {
    throw new Error("DNS names are limited to 253 characters.");
  }
  const hostname = normalized.startsWith("*.")
    ? normalized.slice(2)
    : normalized;
  if (normalized.includes("*") && !normalized.startsWith("*.")) {
    throw new Error(
      "A DNS wildcard is only allowed as the left-most '*.' label.",
    );
  }
  if (!hostname || hostname.startsWith(".") || hostname.endsWith(".")) {
    throw new Error("The DNS name is invalid.");
  }
  for (const label of hostname.split(".")) {
    if (
      label.length === 0 ||
      label.length > 63 ||
      !/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/u.test(label)
    ) {
      throw new Error("The DNS name contains an invalid label.");
    }
  }
  return normalized;
}

function normalizeIp(value: string) {
  if (value.includes("%"))
    throw new Error("Scoped IP addresses are unsupported.");
  if (value.includes(":")) {
    try {
      const parsed = new URL(`http://[${value}]/`);
      if (!parsed.hostname.includes(":")) throw new Error();
      return value.toLowerCase();
    } catch {
      throw new Error("The IPv6 address is invalid.");
    }
  }
  const parts = value.split(".");
  if (
    parts.length !== 4 ||
    parts.some(
      (part) =>
        !/^\d{1,3}$/u.test(part) || Number(part) < 0 || Number(part) > 255,
    )
  ) {
    throw new Error("The IPv4 address is invalid.");
  }
  return parts.map((part) => String(Number(part))).join(".");
}

function normalizeEmail(value: string) {
  if (value.length > 254) {
    throw new Error("Email SAN values are limited to 254 characters.");
  }
  if (!/^[\x21-\x7E]+@[A-Za-z0-9.-]+$/u.test(value)) {
    throw new Error("The email SAN must be one ASCII email address.");
  }
  const separator = value.lastIndexOf("@");
  const local = value.slice(0, separator);
  const domain = normalizeDns(value.slice(separator + 1));
  return `${local}@${domain}`;
}

function normalizeUrl(value: string) {
  if (value.length > 2048) {
    throw new Error("URI SAN values are limited to 2048 characters.");
  }
  if (!/^[A-Za-z][A-Za-z\d+.-]*:/u.test(value) || /\s/u.test(value)) {
    throw new Error("The URI SAN must be an absolute URI without whitespace.");
  }
  try {
    new URL(value);
  } catch {
    throw new Error("The URI SAN is invalid.");
  }
  return value;
}

function normalizedSans(entries: CsrGeneratorSanEntry[]) {
  if (entries.length > csrGeneratorMaxSanEntries) {
    throw new RangeError(
      `A CSR is limited to ${csrGeneratorMaxSanEntries} subject alternative names.`,
    );
  }
  const output: CsrGeneratorSanEntry[] = [];
  const seen = new Set<string>();
  for (const [index, entry] of entries.entries()) {
    const value = entry.value.trim();
    if (!value) throw new Error(`SAN entry ${index + 1} is empty.`);
    let normalized: string;
    switch (entry.type) {
      case "dns":
        normalized = normalizeDns(value);
        break;
      case "ip":
        normalized = normalizeIp(value);
        break;
      case "email":
        normalized = normalizeEmail(value);
        break;
      case "url":
        normalized = normalizeUrl(value);
        break;
      default:
        throw new Error(`SAN entry ${index + 1} has an unsupported type.`);
    }
    const identity = `${entry.type}:${normalized.toLowerCase()}`;
    if (seen.has(identity)) {
      throw new Error(`SAN entry ${index + 1} duplicates an earlier value.`);
    }
    seen.add(identity);
    output.push({ type: entry.type, value: normalized });
  }
  return output;
}

function validateSourceLimit(request: CsrGenerationRequest) {
  if (request.mode !== "import") return;
  const bytes =
    request.source.kind === "text"
      ? new TextEncoder().encode(request.source.text).byteLength
      : request.source.bytes.byteLength;
  if (bytes > csrGeneratorKeyInputByteLimit) {
    throw new RangeError("Private key input is limited to 1 MiB.");
  }
}

function cryptoAlgorithm(request: CsrGenerationRequest) {
  return request.keyAlgorithm === "rsa"
    ? ({ name: "RSASSA-PKCS1-v1_5", hash: request.hash } as const)
    : ({
        name: "ECDSA",
        namedCurve: request.curve,
        hash: request.hash,
      } as const);
}

function importAlgorithm(request: CsrGenerationRequest) {
  return request.keyAlgorithm === "rsa"
    ? ({ name: "RSASSA-PKCS1-v1_5", hash: request.hash } as const)
    : ({ name: "ECDSA", namedCurve: request.curve } as const);
}

export async function generateCsr(
  request: CsrGenerationRequest,
  options: CsrGenerationOptions = {},
): Promise<ToolExecutionResult<CsrGenerationResult>> {
  let subject: CsrGeneratorSubject;
  let sans: CsrGeneratorSanEntry[];
  try {
    subject = normalizedSubject(request.subject);
    sans = normalizedSans(request.subjectAlternativeNames);
    validateSourceLimit(request);
    if (!Object.values(subject).some(Boolean) && sans.length === 0) {
      return failure(
        "EMPTY_INPUT",
        "Enter at least one Subject field or subject alternative name.",
        "identity",
      );
    }
  } catch (error) {
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      error instanceof Error ? error.message : "The CSR fields are invalid.",
      "identity",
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

  const purpose: KeyPurpose =
    request.keyAlgorithm === "rsa" ? "rsa-pkcs1" : "ecdsa";
  const keyResult =
    request.mode === "generate"
      ? await generateKeyPair(
          {
            purpose,
            rsaKeySize: request.rsaKeySize,
            hash: request.hash,
            curve: request.curve,
          },
          { subtle: crypto.subtle },
        )
      : await importKeyMaterial(
          {
            purpose,
            hash: request.hash,
            curve: request.curve,
            derKeyKind: "private",
            source: request.source,
          },
          { subtle: crypto.subtle },
        );
  if (!keyResult.ok) {
    return failure(
      keyResult.error.code === "LIMIT_EXCEEDED"
        ? "LIMIT_EXCEEDED"
        : keyResult.error.code === "INTERNAL_ERROR"
          ? "INTERNAL_ERROR"
          : "INVALID_INPUT",
      keyResult.error.message,
      request.mode === "generate" ? "key" : "privateKey",
    );
  }
  if (!keyResult.value.privateKey) {
    return failure(
      "INVALID_INPUT",
      "A private JWK or PKCS#8 private key is required.",
      "privateKey",
    );
  }

  try {
    const algorithm = importAlgorithm(request);
    const privateKey = await crypto.subtle.importKey(
      "jwk",
      keyResult.value.privateKey.jwk,
      algorithm,
      true,
      ["sign"],
    );
    const publicKey = await crypto.subtle.importKey(
      "jwk",
      keyResult.value.publicKey.jwk,
      algorithm,
      true,
      ["verify"],
    );
    const name = subjectFields.flatMap(([field, shortName]) =>
      subject[field] ? [{ [shortName]: [subject[field]] }] : [],
    );
    const extensions = sans.length
      ? [new SubjectAlternativeNameExtension(sans)]
      : undefined;
    const csr = await Pkcs10CertificateRequestGenerator.create(
      {
        name,
        keys: { privateKey, publicKey },
        signingAlgorithm: cryptoAlgorithm(request),
        extensions,
      },
      crypto,
    );
    const csrDer = new Uint8Array(csr.rawData.slice(0));
    const inspection = await inspectCsr(
      { source: { kind: "file", bytes: csrDer, fileName: "request.csr" } },
      { crypto },
    );
    if (
      !inspection.ok ||
      inspection.value.report.signature.status !== "valid"
    ) {
      return failure(
        "INTERNAL_ERROR",
        "The generated CSR could not be verified.",
        "verification",
      );
    }
    return {
      ok: true,
      value: {
        csrPem: inspection.value.normalizedPem,
        csrDer,
        report: inspection.value.report,
        reportJson: inspection.value.reportJson,
        generatedKey:
          request.mode === "generate"
            ? {
                privateKeyPem: keyResult.value.privateKey.pem,
                privateKeyDer: keyResult.value.privateKey.der,
                publicKeyPem: keyResult.value.publicKey.pem,
                publicKeyDer: keyResult.value.publicKey.der,
              }
            : undefined,
      },
    };
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      `The CSR could not be generated: ${
        error instanceof Error ? error.message : "Unknown generation error"
      }`,
      "csr",
    );
  }
}
