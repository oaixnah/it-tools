import type { JoseSignature } from "@/lib/tools/encoding/types";
import { maxEncodingInputBytes } from "@/lib/tools/encoding/types";
import {
  hasJwsVerificationBlockingIssues,
  prepareJwsVerification,
  type JoseReport,
  type PreparedJwsSignature,
} from "@/lib/tools/encoding/jose";
import {
  computeJwkThumbprint,
  importKeyMaterial,
  keyInputByteLimit,
} from "@/lib/tools/key-pair/transform";
import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  isSupportedJoseAlgorithm,
  joseAlgorithmDetails,
  joseImportAlgorithm,
  joseOperationAlgorithm,
  type SupportedJoseAlgorithm,
} from "./algorithms";
import type {
  JoseDetachedPayload,
  JoseVerificationCryptoDependencies,
  JoseVerificationRequest,
  JoseVerificationResult,
  JoseVerificationSource,
} from "./types";

export const joseDetachedTextByteLimit = 5 * 1024 * 1024;
export const joseDetachedFileByteLimit = 50 * 1024 * 1024;
export const joseVerificationKeyByteLimit = keyInputByteLimit;
export const joseVerificationMaxJwksKeys = 100;

type ParsedJwk = JsonWebKey & { kid?: string };

interface ParsedJwkSource {
  kind: "single" | "set";
  keys: ParsedJwk[];
}

const encoder = new TextEncoder();

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<JoseVerificationResult> {
  return { ok: false, error: { code, message, path } };
}

function byteLength(source: JoseVerificationSource) {
  return source.kind === "text"
    ? encoder.encode(source.text).byteLength
    : source.bytes.byteLength;
}

function sourceText(source: JoseVerificationSource) {
  if (source.kind === "text") return source.text;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(source.bytes);
  } catch {
    throw new Error("The JWK or JWKS file must contain UTF-8 JSON.");
  }
}

function detachedBytes(payload?: JoseDetachedPayload) {
  if (!payload) return undefined;
  const bytes =
    payload.kind === "text" ? encoder.encode(payload.text) : payload.bytes;
  const limit =
    payload.kind === "text"
      ? joseDetachedTextByteLimit
      : joseDetachedFileByteLimit;
  if (bytes.byteLength > limit) {
    throw new RangeError(
      payload.kind === "text"
        ? "Detached text is limited to 5 MiB."
        : "Detached files are limited to 50 MiB.",
    );
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function containsPrivateMaterial(jwk: ParsedJwk) {
  if (jwk.kty === "EC") return typeof jwk.d === "string" && jwk.d.length > 0;
  if (jwk.kty !== "RSA") return false;
  return [jwk.d, jwk.p, jwk.q, jwk.dp, jwk.dq, jwk.qi].some(
    (value) => typeof value === "string" && value.length > 0,
  );
}

function parseJwkSource(source: JoseVerificationSource): ParsedJwkSource {
  let value: unknown;
  try {
    value = JSON.parse(sourceText(source));
  } catch (error) {
    throw new Error(
      error instanceof SyntaxError
        ? "The JWK or JWKS JSON is invalid."
        : (error as Error).message,
    );
  }
  if (!isObject(value)) throw new Error("A JWK or JWKS object is required.");
  const isSet = "keys" in value;
  const keys = isSet ? value.keys : [value];
  if (!Array.isArray(keys) || keys.length === 0) {
    throw new Error("A JWKS must contain at least one key.");
  }
  if (keys.length > joseVerificationMaxJwksKeys) {
    throw new RangeError(
      `A JWKS is limited to ${joseVerificationMaxJwksKeys} keys.`,
    );
  }
  if (keys.some((key) => !isObject(key))) {
    throw new Error("Every JWKS entry must be a JWK object.");
  }
  const jwks = keys as ParsedJwk[];
  if (jwks.some(containsPrivateMaterial)) {
    throw new Error(
      "RSA and EC private JWK values are not accepted for verification.",
    );
  }
  return { kind: isSet ? "set" : "single", keys: jwks };
}

function jwkCompatible(jwk: ParsedJwk, algorithm: SupportedJoseAlgorithm) {
  const details = joseAlgorithmDetails[algorithm];
  if (jwk.kty !== details.keyType) return false;
  if (jwk.alg && jwk.alg !== algorithm) return false;
  if (jwk.use && jwk.use !== "sig") return false;
  if (jwk.key_ops && !jwk.key_ops.includes("verify")) return false;
  if (details.keyType === "EC" && jwk.crv !== details.curve) return false;
  if (details.keyType === "oct") return typeof jwk.k === "string" && !!jwk.k;
  if (details.keyType === "RSA") return Boolean(jwk.n && jwk.e);
  return Boolean(jwk.x && jwk.y);
}

function selectJwk(
  source: ParsedJwkSource,
  signature: PreparedJwsSignature,
  algorithm: SupportedJoseAlgorithm,
) {
  if (source.kind === "single") {
    return jwkCompatible(source.keys[0]!, algorithm)
      ? { key: source.keys[0]! }
      : { status: "key-incompatible" as const };
  }
  if (signature.keyId !== undefined) {
    const matches = source.keys.filter((key) => key.kid === signature.keyId);
    if (matches.length === 0) return { status: "key-not-found" as const };
    if (matches.length > 1) return { status: "ambiguous-key" as const };
    return jwkCompatible(matches[0]!, algorithm)
      ? { key: matches[0]! }
      : { status: "key-incompatible" as const };
  }
  const compatible = source.keys.filter((key) => jwkCompatible(key, algorithm));
  if (compatible.length === 0) return { status: "key-not-found" as const };
  if (compatible.length > 1) return { status: "ambiguous-key" as const };
  return { key: compatible[0]! };
}

function decodeBase64Url(value: string) {
  if (!/^[A-Za-z0-9_-]+$/u.test(value) || value.length % 4 === 1) {
    throw new Error("The oct JWK k value is not valid Base64URL.");
  }
  const padded = value
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const decoded = globalThis.atob(padded);
  const bytes = Uint8Array.from(decoded, (character) =>
    character.charCodeAt(0),
  );
  if (bytes.byteLength === 0) throw new Error("The oct JWK key is empty.");
  return bytes as Uint8Array<ArrayBuffer>;
}

function equalBytes(left: Uint8Array, right: Uint8Array) {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

async function verifyWithJwk(
  signature: PreparedJwsSignature,
  algorithm: SupportedJoseAlgorithm,
  jwk: ParsedJwk,
  subtle: SubtleCrypto,
) {
  const details = joseAlgorithmDetails[algorithm];
  if (details.family === "hmac") {
    const cryptoKey = await subtle.importKey(
      "raw",
      decodeBase64Url(jwk.k!),
      { name: "HMAC", hash: details.hash },
      false,
      ["sign"],
    );
    const digest = new Uint8Array(
      await subtle.sign("HMAC", cryptoKey, signature.signingInput),
    );
    return {
      valid: equalBytes(digest, signature.signature),
      keyType: "oct" as const,
    };
  }
  const cryptoKey = await subtle.importKey(
    "jwk",
    jwk,
    joseImportAlgorithm(details),
    false,
    ["verify"],
  );
  const valid = await subtle.verify(
    joseOperationAlgorithm(details),
    cryptoKey,
    signature.signature,
    signature.signingInput,
  );
  return {
    valid,
    keyType: details.keyType,
    keyThumbprint: await computeJwkThumbprint(jwk, { subtle }),
  };
}

async function verifyWithPublicKey(
  signature: PreparedJwsSignature,
  algorithm: SupportedJoseAlgorithm,
  source: JoseVerificationSource,
  subtle: SubtleCrypto,
) {
  const details = joseAlgorithmDetails[algorithm];
  if (!details.purpose) throw new Error("HMAC requires an oct JWK.");
  const imported = await importKeyMaterial(
    {
      purpose: details.purpose,
      hash: details.hash,
      curve: details.curve,
      derKeyKind: "public",
      source,
    },
    { subtle },
  );
  if (!imported.ok) throw new Error(imported.error.message);
  if (
    imported.value.report.sourceFormat !== "spki-pem" &&
    imported.value.report.sourceFormat !== "spki-der"
  ) {
    throw new Error("Verification requires an SPKI PEM or DER public key.");
  }
  if (imported.value.privateKey) {
    throw new Error("Verification requires a public JWK or SPKI public key.");
  }
  const cryptoKey = await subtle.importKey(
    "jwk",
    imported.value.publicKey.jwk,
    joseImportAlgorithm(details),
    false,
    ["verify"],
  );
  const valid = await subtle.verify(
    joseOperationAlgorithm(details),
    cryptoKey,
    signature.signature,
    signature.signingInput,
  );
  return {
    valid,
    keyType: details.keyType,
    keyThumbprint: imported.value.report.thumbprint,
  };
}

function finalizeReport(report: JoseReport): JoseVerificationResult {
  const reportJson = JSON.stringify(report, null, 2);
  const outputBytes = encoder.encode(reportJson).byteLength;
  const finalReport = {
    ...report,
    stats: { ...report.stats, outputBytes },
  };
  return {
    report: finalReport,
    reportJson: JSON.stringify(finalReport, null, 2),
  };
}

function blockedReport(report: JoseReport, message: string) {
  return finalizeReport({
    ...report,
    signatures: report.signatures.map((signature) => ({
      ...signature,
      verification: { status: "structure-blocked", message },
    })),
    verification: {
      status: "blocked",
      attempted: 0,
      valid: 0,
      invalid: 0,
      unresolved: report.signatures.length,
    },
  });
}

export function createJoseVerificationReportJson(report: JoseReport) {
  return JSON.stringify(report, null, 2);
}

export async function executeJoseVerificationRequest(
  request: JoseVerificationRequest,
  dependencies: JoseVerificationCryptoDependencies = {},
): Promise<ToolExecutionResult<JoseVerificationResult>> {
  if (encoder.encode(request.source).byteLength > maxEncodingInputBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      "JOSE input is limited to 5 MiB.",
      "source",
    );
  }
  if (byteLength(request.key.source) > joseVerificationKeyByteLimit) {
    return failure("LIMIT_EXCEEDED", "Key input is limited to 1 MiB.", "key");
  }
  let payload: Uint8Array<ArrayBuffer> | undefined;
  try {
    payload = detachedBytes(request.detachedPayload);
  } catch (error) {
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      (error as Error).message,
      "detachedPayload",
    );
  }

  let prepared: ReturnType<typeof prepareJwsVerification>;
  try {
    prepared = prepareJwsVerification(
      request.source,
      request.referenceTimeSeconds,
      payload,
    );
  } catch (error) {
    const message = (error as Error).message;
    return failure(
      message.includes("detached payload") ? "EMPTY_INPUT" : "INVALID_INPUT",
      message,
      message.includes("detached payload") ? "detachedPayload" : "source",
    );
  }
  if (prepared.report.family !== "jws") {
    return failure(
      "INVALID_INPUT",
      "Only JWS signatures can be verified; JWE remains encrypted.",
      "source",
    );
  }
  if (hasJwsVerificationBlockingIssues(prepared.report)) {
    return {
      ok: true,
      value: blockedReport(
        prepared.report,
        "Signature verification is blocked by JWS structure errors.",
      ),
    };
  }

  const subtle =
    dependencies.subtle === undefined
      ? globalThis.crypto?.subtle
      : dependencies.subtle;
  if (!subtle) {
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  }

  let jwkSource: ParsedJwkSource | undefined;
  if (request.key.kind === "jwk-or-jwks") {
    try {
      jwkSource = parseJwkSource(request.key.source);
    } catch (error) {
      return failure(
        error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
        (error as Error).message,
        "key",
      );
    }
  }

  const outcomes: Array<
    PreparedJwsSignature & { verification: JoseSignature["verification"] }
  > = [];
  for (const signature of prepared.signatures) {
    if (!isSupportedJoseAlgorithm(signature.algorithm)) {
      outcomes.push({
        ...signature,
        verification: {
          status: "unsupported-algorithm" as const,
          message: signature.algorithm
            ? `${signature.algorithm} is not supported for local verification.`
            : "A supported alg header is required for verification.",
        },
      });
      continue;
    }
    const algorithm = signature.algorithm;
    if (request.key.kind !== "jwk-or-jwks" && algorithm.startsWith("HS")) {
      outcomes.push({
        ...signature,
        verification: {
          status: "key-incompatible" as const,
          message: "HS algorithms require an explicitly supplied oct JWK.",
        },
      });
      continue;
    }

    let selectedJwk: ParsedJwk | undefined;
    if (jwkSource) {
      const selected = selectJwk(jwkSource, signature, algorithm);
      if (!("key" in selected)) {
        const messages = {
          "key-not-found": "No compatible JWKS key matches this signature.",
          "ambiguous-key":
            "More than one JWKS key could verify this signature.",
          "key-incompatible":
            "The selected JWK conflicts with alg, use, key_ops, key type, or curve.",
        } as const;
        outcomes.push({
          ...signature,
          verification: {
            status: selected.status,
            message: messages[selected.status],
          },
        });
        continue;
      }
      selectedJwk = selected.key;
    }

    try {
      const verified = selectedJwk
        ? await verifyWithJwk(signature, algorithm, selectedJwk, subtle)
        : await verifyWithPublicKey(
            signature,
            algorithm,
            request.key.source,
            subtle,
          );
      outcomes.push({
        ...signature,
        verification: {
          status: verified.valid ? ("valid" as const) : ("invalid" as const),
          keyType: verified.keyType,
          keyThumbprint: verified.keyThumbprint,
          message: verified.valid
            ? "The cryptographic signature is valid for the supplied key."
            : "The cryptographic signature is invalid for the supplied key.",
        },
      });
    } catch (error) {
      outcomes.push({
        ...signature,
        verification: {
          status: "key-incompatible" as const,
          message:
            error instanceof Error
              ? error.message
              : "The supplied key could not verify this signature.",
        },
      });
    }
  }

  const publicSignatures = prepared.report.signatures.map((signature) => {
    const outcome = outcomes.find((item) => item.index === signature.index)!;
    return {
      ...signature,
      algorithm: outcome.algorithm,
      keyId: outcome.keyId,
      verification: outcome.verification,
    };
  });
  const valid = publicSignatures.filter(
    (signature) => signature.verification.status === "valid",
  ).length;
  const invalid = publicSignatures.filter(
    (signature) => signature.verification.status === "invalid",
  ).length;
  const unresolved = publicSignatures.length - valid - invalid;
  const report = {
    ...prepared.report,
    signatures: publicSignatures,
    verification: {
      status:
        unresolved === 0
          ? ("complete" as const)
          : valid + invalid > 0
            ? ("partial" as const)
            : ("blocked" as const),
      attempted: valid + invalid,
      valid,
      invalid,
      unresolved,
    },
  };
  return { ok: true, value: finalizeReport(report) };
}
