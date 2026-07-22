import { bytesToBase64 } from "@/lib/tools/binary";
import { maxEncodingInputBytes } from "@/lib/tools/encoding/types";
import {
  importKeyMaterial,
  keyInputByteLimit,
} from "@/lib/tools/key-pair/transform";
import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  isSupportedJoseAlgorithm,
  joseAlgorithmDetails,
  joseImportAlgorithm,
  joseOperationAlgorithm,
} from "@/lib/tools/jws-verification/algorithms";
import {
  createJoseVerificationReportJson,
  executeJoseVerificationRequest,
} from "@/lib/tools/jws-verification/transform";
import type { JoseVerificationKeySource } from "@/lib/tools/jws-verification/types";
import type {
  JoseSigningCryptoDependencies,
  JoseSigningKeyReport,
  JoseSigningKeySource,
  JoseSigningPayload,
  JoseSigningRequest,
  JoseSigningResult,
} from "./types";

export const joseSigningTextByteLimit = 5 * 1024 * 1024;
export const joseSigningFileByteLimit = 50 * 1024 * 1024;
export const joseSigningKeyByteLimit = keyInputByteLimit;

const encoder = new TextEncoder();
const reservedHeaderNames = new Set([
  "alg",
  "kid",
  "typ",
  "cty",
  "b64",
  "crit",
]);
const blockedHeaderNames = new Set([
  "jwk",
  "jku",
  "x5c",
  "x5u",
  "__proto__",
  "constructor",
  "prototype",
]);

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<JoseSigningResult> {
  return { ok: false, error: { code, message, path } };
}

function subtleFrom(dependencies: JoseSigningCryptoDependencies) {
  return dependencies.subtle === undefined
    ? globalThis.crypto?.subtle
    : dependencies.subtle;
}

function bytesToBase64Url(bytes: Uint8Array) {
  return bytesToBase64(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function base64UrlToBytes(value: string) {
  if (!value || !/^[A-Za-z0-9_-]+$/u.test(value) || value.length % 4 === 1) {
    throw new Error("The oct JWK k value is not valid Base64URL.");
  }
  const padded = value
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = globalThis.atob(padded);
  const bytes = Uint8Array.from(binary, (character) =>
    character.charCodeAt(0),
  ) as Uint8Array<ArrayBuffer>;
  if (bytesToBase64Url(bytes) !== value) {
    throw new Error("The oct JWK k value is not canonical Base64URL.");
  }
  return bytes;
}

function joinBytes(prefix: Uint8Array, payload: Uint8Array) {
  const output = new Uint8Array(prefix.byteLength + payload.byteLength);
  output.set(prefix);
  output.set(payload, prefix.byteLength);
  return output as Uint8Array<ArrayBuffer>;
}

function payloadBytes(payload: JoseSigningPayload) {
  const bytes =
    payload.kind === "text" ? encoder.encode(payload.text) : payload.bytes;
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError("The payload bytes are invalid.");
  }
  const limit =
    payload.kind === "text"
      ? joseSigningTextByteLimit
      : joseSigningFileByteLimit;
  if (bytes.byteLength > limit) {
    throw new RangeError(
      payload.kind === "text"
        ? "Text payloads are limited to 5 MiB."
        : "File payloads are limited to 50 MiB.",
    );
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

function sourceBytes(source: JoseSigningKeySource) {
  const bytes =
    source.kind === "text" ? encoder.encode(source.text) : source.bytes;
  if (bytes.byteLength > joseSigningKeyByteLimit) {
    throw new RangeError("Key input is limited to 1 MiB.");
  }
  if (
    bytes.byteLength === 0 ||
    (source.kind === "text" && !source.text.trim())
  ) {
    throw new Error("A signing key is required.");
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

function sourceText(source: JoseSigningKeySource) {
  if (source.kind === "text") return source.text;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(source.bytes);
  } catch {
    throw new Error("The HMAC JWK file must contain UTF-8 JSON.");
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function advancedHeader(source?: string) {
  if (!source?.trim()) return {};
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error("The advanced protected Header JSON is invalid.");
  }
  if (!isObject(value)) {
    throw new Error("The advanced protected Header must be a JSON object.");
  }
  for (const name of Object.keys(value)) {
    if (reservedHeaderNames.has(name)) {
      throw new Error(`The advanced protected Header cannot override ${name}.`);
    }
    if (blockedHeaderNames.has(name)) {
      throw new Error(
        `The protected Header cannot include the unsafe ${name} parameter.`,
      );
    }
  }
  return value;
}

function optionalHeaderValue(value: string | undefined, name: string) {
  if (value === undefined || value === "") return undefined;
  if (!value.trim()) throw new Error(`${name} cannot contain only whitespace.`);
  return value;
}

function protectedHeader(request: JoseSigningRequest) {
  const advanced = advancedHeader(request.protectedHeader.advancedJson);
  const header = Object.create(null) as Record<string, unknown>;
  header.alg = request.algorithm;
  const kid = optionalHeaderValue(request.protectedHeader.kid, "kid");
  const typ = optionalHeaderValue(request.protectedHeader.typ, "typ");
  const cty = optionalHeaderValue(request.protectedHeader.cty, "cty");
  if (kid !== undefined) header.kid = kid;
  if (typ !== undefined) header.typ = typ;
  if (cty !== undefined) header.cty = cty;
  Object.assign(header, advanced);
  if (request.unencodedPayload) {
    header.b64 = false;
    header.crit = ["b64"];
  }
  return header;
}

interface ImportedSigningKey {
  key: CryptoKey;
  verificationKey: JoseVerificationKeySource;
  report: JoseSigningKeyReport;
}

async function importHmacKey(
  request: JoseSigningRequest,
  subtle: SubtleCrypto,
): Promise<ImportedSigningKey> {
  let value: unknown;
  try {
    value = JSON.parse(sourceText(request.key));
  } catch (error) {
    throw new Error(
      error instanceof SyntaxError
        ? "The HMAC JWK JSON is invalid."
        : (error as Error).message,
    );
  }
  if (!isObject(value) || "keys" in value) {
    throw new Error("HMAC signing requires a single oct JWK object.");
  }
  const jwk = value as JsonWebKey;
  if (jwk.kty !== "oct" || typeof jwk.k !== "string") {
    throw new Error("HMAC signing requires an oct JWK with a k value.");
  }
  if (jwk.alg && jwk.alg !== request.algorithm) {
    throw new Error(`The JWK alg value does not match ${request.algorithm}.`);
  }
  if (jwk.use && jwk.use !== "sig") {
    throw new Error("The JWK use value must be sig for signing.");
  }
  if (jwk.key_ops && !jwk.key_ops.includes("sign")) {
    throw new Error("The JWK key_ops value does not allow signing.");
  }
  const raw = base64UrlToBytes(jwk.k);
  const details = joseAlgorithmDetails[request.algorithm];
  if (raw.byteLength < details.hashBytes) {
    throw new Error(
      `${request.algorithm} requires an HMAC key of at least ${details.hashBytes} bytes.`,
    );
  }
  const key = await subtle.importKey(
    "raw",
    raw,
    joseImportAlgorithm(details),
    false,
    ["sign"],
  );
  const verificationJwk: JsonWebKey = {
    kty: "oct",
    k: jwk.k,
    alg: request.algorithm,
    use: "sig",
    key_ops: ["verify"],
  };
  return {
    key,
    verificationKey: {
      kind: "jwk-or-jwks",
      source: { kind: "text", text: JSON.stringify(verificationJwk) },
    },
    report: { keyType: "oct", sourceFormat: "jwk" },
  };
}

async function importAsymmetricKey(
  request: JoseSigningRequest,
  subtle: SubtleCrypto,
): Promise<ImportedSigningKey> {
  const details = joseAlgorithmDetails[request.algorithm];
  const imported = await importKeyMaterial(
    {
      purpose: details.purpose!,
      hash: details.hash,
      curve: details.curve,
      derKeyKind: "private",
      source: request.key,
    },
    { subtle },
  );
  if (!imported.ok) throw new Error(imported.error.message);
  if (!imported.value.privateKey) {
    throw new Error("Signing requires a private JWK or PKCS#8 private key.");
  }
  if (
    imported.value.report.modulusLength !== undefined &&
    imported.value.report.modulusLength < 2048
  ) {
    throw new Error(
      "RSA keys smaller than 2048 bits cannot be used for signing.",
    );
  }
  const privateKey = await subtle.importKey(
    "jwk",
    imported.value.privateKey.jwk,
    joseImportAlgorithm(details),
    false,
    ["sign"],
  );
  const publicJwk = {
    ...imported.value.publicKey.jwk,
    alg: request.algorithm,
    use: "sig",
    key_ops: ["verify"],
  };
  const sourceFormat = imported.value.report.sourceFormat;
  if (
    sourceFormat !== "jwk" &&
    sourceFormat !== "pkcs8-pem" &&
    sourceFormat !== "pkcs8-der"
  ) {
    throw new Error("Signing requires a private JWK or PKCS#8 private key.");
  }
  return {
    key: privateKey,
    verificationKey: {
      kind: "jwk-or-jwks",
      source: { kind: "text", text: JSON.stringify(publicJwk) },
    },
    report: {
      keyType: imported.value.report.keyType,
      sourceFormat,
      modulusLength: imported.value.report.modulusLength,
      curve: imported.value.report.curve,
      thumbprint: imported.value.report.thumbprint,
    },
  };
}

function serializeJws(
  request: JoseSigningRequest,
  protectedValue: string,
  payloadValue: string,
  signatureValue: string,
) {
  if (request.serialization === "compact") {
    return `${protectedValue}.${request.detached ? "" : payloadValue}.${signatureValue}`;
  }
  return JSON.stringify(
    {
      ...(request.detached ? {} : { payload: payloadValue }),
      protected: protectedValue,
      signature: signatureValue,
    },
    null,
    2,
  );
}

export async function executeJoseSigningRequest(
  request: JoseSigningRequest,
  dependencies: JoseSigningCryptoDependencies = {},
): Promise<ToolExecutionResult<JoseSigningResult>> {
  if (!isSupportedJoseAlgorithm(request.algorithm)) {
    return failure(
      "INVALID_INPUT",
      "The JWS algorithm is unsupported.",
      "algorithm",
    );
  }
  if (
    request.serialization !== "compact" &&
    request.serialization !== "flattened-json"
  ) {
    return failure(
      "INVALID_INPUT",
      "The JWS serialization is unsupported.",
      "serialization",
    );
  }
  if (
    request.unencodedPayload &&
    request.serialization === "compact" &&
    !request.detached
  ) {
    return failure(
      "INVALID_INPUT",
      "Compact JWS with b64=false requires a detached payload.",
      "detached",
    );
  }
  if (
    request.unencodedPayload &&
    !request.detached &&
    request.payload.kind === "file"
  ) {
    return failure(
      "INVALID_INPUT",
      "Embedded b64=false payloads must be UTF-8 text; use a detached file payload.",
      "payload",
    );
  }

  let data: Uint8Array<ArrayBuffer>;
  try {
    data = payloadBytes(request.payload);
    sourceBytes(request.key);
  } catch (error) {
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "EMPTY_INPUT",
      (error as Error).message,
      (error as Error).message.includes("Key") ||
        (error as Error).message.includes("key")
        ? "key"
        : "payload",
    );
  }

  let header: Record<string, unknown>;
  try {
    header = protectedHeader(request);
  } catch (error) {
    return failure(
      "INVALID_INPUT",
      (error as Error).message,
      "protectedHeader",
    );
  }

  const subtle = subtleFrom(dependencies);
  if (!subtle) {
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  }

  try {
    const details = joseAlgorithmDetails[request.algorithm];
    const imported =
      details.family === "hmac"
        ? await importHmacKey(request, subtle)
        : await importAsymmetricKey(request, subtle);
    const protectedValue = bytesToBase64Url(
      encoder.encode(JSON.stringify(header)),
    );
    const encodedPayload = bytesToBase64Url(data);
    const payloadValue = request.unencodedPayload
      ? request.payload.kind === "text"
        ? request.payload.text
        : ""
      : encodedPayload;
    const signingPayload = request.unencodedPayload
      ? data
      : encoder.encode(encodedPayload);
    const signingInput = joinBytes(
      encoder.encode(`${protectedValue}.`),
      signingPayload,
    );
    const signature = new Uint8Array(
      await subtle.sign(
        joseOperationAlgorithm(details),
        imported.key,
        signingInput,
      ),
    ) as Uint8Array<ArrayBuffer>;
    const serialized = serializeJws(
      request,
      protectedValue,
      payloadValue,
      bytesToBase64Url(signature),
    );
    if (encoder.encode(serialized).byteLength > maxEncodingInputBytes) {
      return failure(
        "LIMIT_EXCEEDED",
        "The embedded JWS exceeds the 5 MiB inspection limit; use a detached payload.",
        "payload",
      );
    }
    const verified = await executeJoseVerificationRequest(
      {
        source: serialized,
        referenceTimeSeconds: request.referenceTimeSeconds,
        key: imported.verificationKey,
        ...(request.detached ||
        (request.serialization === "compact" && data.byteLength === 0)
          ? { detachedPayload: request.payload }
          : {}),
      },
      { subtle },
    );
    if (
      !verified.ok ||
      verified.value.report.signatures[0]?.verification.status !== "valid"
    ) {
      return failure(
        "INTERNAL_ERROR",
        "The generated JWS could not be verified.",
        "verification",
      );
    }
    const warnings =
      details.family === "rsa-pkcs1"
        ? [
            "RSASSA-PKCS1-v1_5 is provided for compatibility; prefer RSA-PSS for new designs.",
          ]
        : [];
    return {
      ok: true,
      value: {
        serialized,
        serialization: request.serialization,
        algorithm: request.algorithm,
        detached: request.detached,
        unencodedPayload: request.unencodedPayload,
        payloadByteLength: data.byteLength,
        ...(request.payload.kind === "file"
          ? { fileName: request.payload.fileName }
          : {}),
        key: imported.report,
        warnings,
        report: verified.value.report,
        reportJson: createJoseVerificationReportJson(verified.value.report),
      },
    };
  } catch (error) {
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      error instanceof Error ? error.message : "JWS signing failed.",
      "key",
    );
  }
}
