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
  X509CertificateGenerator,
} from "@peculiar/x509";

import { bytesToBase64 } from "@/lib/tools/binary";
import { inspectCertificate } from "@/lib/tools/certificate/transform";
import {
  generateKeyPair,
  importKeyMaterial,
} from "@/lib/tools/key-pair/transform";
import type { KeyPurpose } from "@/lib/tools/key-pair/types";
import {
  normalizePkiSans,
  normalizePkiSubject,
  pkiName,
} from "@/lib/tools/pki/identity";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  SelfSignedCertificateGenerationOptions,
  SelfSignedCertificateGenerationRequest,
  SelfSignedCertificateGenerationResult,
} from "./types";
import {
  selfSignedCertificateKeyInputByteLimit,
  selfSignedCertificateMaxSanEntries,
  selfSignedCertificateMaxValidityDays,
  selfSignedCertificateMinValidityDays,
} from "./types";

export {
  selfSignedCertificateKeyInputByteLimit,
  selfSignedCertificateMaxSanEntries,
  selfSignedCertificateMaxValidityDays,
  selfSignedCertificateMinValidityDays,
} from "./types";

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<SelfSignedCertificateGenerationResult> {
  return { ok: false, error: { code, message, path } };
}

function validateSourceLimit(request: SelfSignedCertificateGenerationRequest) {
  if (request.mode !== "import") return;
  const bytes =
    request.source.kind === "text"
      ? new TextEncoder().encode(request.source.text).byteLength
      : request.source.bytes.byteLength;
  if (bytes > selfSignedCertificateKeyInputByteLimit) {
    throw new RangeError("Private key input is limited to 1 MiB.");
  }
}

function signingAlgorithm(request: SelfSignedCertificateGenerationRequest) {
  return request.keyAlgorithm === "rsa"
    ? ({ name: "RSASSA-PKCS1-v1_5", hash: request.hash } as const)
    : ({
        name: "ECDSA",
        namedCurve: request.curve,
        hash: request.hash,
      } as const);
}

function importAlgorithm(request: SelfSignedCertificateGenerationRequest) {
  return request.keyAlgorithm === "rsa"
    ? ({ name: "RSASSA-PKCS1-v1_5", hash: request.hash } as const)
    : ({ name: "ECDSA", namedCurve: request.curve } as const);
}

function randomSerialNumber(crypto: Crypto) {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  bytes[0] &= 0x7f;
  if (bytes.every((byte) => byte === 0)) bytes[bytes.length - 1] = 1;
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function profileUsages(request: SelfSignedCertificateGenerationRequest) {
  const server = request.profile !== "tls-client";
  const client = request.profile !== "tls-server";
  const keyUsage =
    KeyUsageFlags.digitalSignature |
    (server && request.keyAlgorithm === "rsa"
      ? KeyUsageFlags.keyEncipherment
      : 0);
  const extendedKeyUsage = [
    ...(server ? [ExtendedKeyUsage.serverAuth] : []),
    ...(client ? [ExtendedKeyUsage.clientAuth] : []),
  ];
  return { server, keyUsage, extendedKeyUsage };
}

function expectedKeyUsage(request: SelfSignedCertificateGenerationRequest) {
  const usages = ["digital-signature"];
  if (request.profile !== "tls-client" && request.keyAlgorithm === "rsa") {
    usages.push("key-encipherment");
  }
  return usages;
}

function sameJson(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export async function generateSelfSignedCertificate(
  request: SelfSignedCertificateGenerationRequest,
  options: SelfSignedCertificateGenerationOptions = {},
): Promise<ToolExecutionResult<SelfSignedCertificateGenerationResult>> {
  let subject;
  let sans;
  try {
    subject = normalizePkiSubject(request.subject);
    sans = normalizePkiSans(
      request.subjectAlternativeNames,
      selfSignedCertificateMaxSanEntries,
      "certificate",
    );
    validateSourceLimit(request);
    if (!Object.values(subject).some(Boolean) && sans.length === 0) {
      return failure(
        "EMPTY_INPUT",
        "Enter at least one Subject field or subject alternative name.",
        "identity",
      );
    }
    const { server } = profileUsages(request);
    if (server && !sans.some((entry) => ["dns", "ip"].includes(entry.type))) {
      return failure(
        "INVALID_INPUT",
        "TLS server certificates require at least one DNS or IP subject alternative name.",
        "subjectAlternativeNames",
      );
    }
    if (
      !Number.isInteger(request.validityDays) ||
      request.validityDays < selfSignedCertificateMinValidityDays ||
      request.validityDays > selfSignedCertificateMaxValidityDays
    ) {
      return failure(
        "INVALID_INPUT",
        `Validity must be an integer from ${selfSignedCertificateMinValidityDays} to ${selfSignedCertificateMaxValidityDays} days.`,
        "validityDays",
      );
    }
  } catch (error) {
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      error instanceof Error
        ? error.message
        : "The certificate fields are invalid.",
      "identity",
    );
  }

  const crypto =
    options.crypto === undefined ? globalThis.crypto : options.crypto;
  if (!crypto?.subtle || typeof crypto.getRandomValues !== "function") {
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  }
  const now = options.now ? new Date(options.now) : new Date();
  if (!Number.isFinite(now.getTime())) {
    return failure(
      "INVALID_INPUT",
      "The certificate reference time is invalid.",
      "validityDays",
    );
  }
  now.setMilliseconds(0);
  const notBefore = new Date(now.getTime() - 5 * 60 * 1000);
  const notAfter = new Date(
    now.getTime() + request.validityDays * 24 * 60 * 60 * 1000,
  );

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
    const usages = profileUsages(request);
    const extensions = [
      new BasicConstraintsExtension(false, undefined, true),
      new KeyUsagesExtension(usages.keyUsage, true),
      new ExtendedKeyUsageExtension(usages.extendedKeyUsage, false),
      ...(sans.length ? [new SubjectAlternativeNameExtension(sans)] : []),
      await SubjectKeyIdentifierExtension.create(publicKey, false, crypto),
      await AuthorityKeyIdentifierExtension.create(publicKey, false, crypto),
    ];
    const certificate = await X509CertificateGenerator.createSelfSigned(
      {
        name: pkiName(subject),
        keys: { privateKey, publicKey },
        serialNumber: randomSerialNumber(crypto),
        notBefore,
        notAfter,
        signingAlgorithm: signingAlgorithm(request),
        extensions,
      },
      crypto,
    );
    const certificateDer = new Uint8Array(certificate.rawData.slice(0));
    if (
      certificate.publicKey.toString("base64") !==
      bytesToBase64(keyResult.value.publicKey.der)
    ) {
      return failure(
        "INTERNAL_ERROR",
        "The generated certificate public key did not match the requested key.",
        "verification",
      );
    }
    const inspection = await inspectCertificate(
      {
        source: {
          kind: "file",
          bytes: certificateDer,
          fileName: "certificate.der",
        },
        referenceTime: now.toISOString(),
      },
      { crypto, now },
    );
    const expectedEku = usages.extendedKeyUsage.map((oid) => String(oid));
    const verified =
      inspection.ok &&
      inspection.value.report.selfSigned === "verified" &&
      sameJson(certificate.subjectName.toJSON(), pkiName(subject)) &&
      inspection.value.report.subject.displayName ===
        inspection.value.report.issuer.displayName &&
      inspection.value.report.validity.notBefore === notBefore.toISOString() &&
      inspection.value.report.validity.notAfter === notAfter.toISOString() &&
      inspection.value.report.extensions.basicConstraints?.ca === false &&
      inspection.value.report.extensions.basicConstraints.critical === true &&
      sameJson(
        inspection.value.report.extensions.subjectAlternativeNames,
        sans,
      ) &&
      sameJson(
        inspection.value.report.extensions.keyUsage,
        expectedKeyUsage(request),
      ) &&
      sameJson(
        inspection.value.report.extensions.extendedKeyUsage.map(
          (item) => item.oid,
        ),
        expectedEku,
      ) &&
      inspection.value.report.extensions.subjectKeyIdentifier !== undefined &&
      inspection.value.report.extensions.subjectKeyIdentifier ===
        inspection.value.report.extensions.authorityKeyIdentifier;
    if (!inspection.ok || !verified) {
      return failure(
        "INTERNAL_ERROR",
        "The generated certificate could not be verified against the requested identity and extensions.",
        "verification",
      );
    }
    return {
      ok: true,
      value: {
        certificatePem: inspection.value.normalizedPem,
        certificateDer,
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
      `The self-signed certificate could not be generated: ${
        error instanceof Error ? error.message : "Unknown generation error"
      }`,
      "certificate",
    );
  }
}
