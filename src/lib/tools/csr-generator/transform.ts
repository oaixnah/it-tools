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
import {
  normalizePkiSans,
  normalizePkiSubject,
  pkiName,
} from "@/lib/tools/pki/identity";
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

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<CsrGenerationResult> {
  return { ok: false, error: { code, message, path } };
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
    subject = normalizePkiSubject(request.subject);
    sans = normalizePkiSans(
      request.subjectAlternativeNames,
      csrGeneratorMaxSanEntries,
      "CSR",
    );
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
    const name = pkiName(subject);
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
