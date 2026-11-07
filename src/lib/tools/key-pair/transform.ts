import { base64ToBytes, bytesToBase64 } from "@/lib/tools/binary";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  EcCurve,
  ExportedKeyMaterial,
  KeyGenerationRequest,
  KeyHash,
  KeyImportRequest,
  KeyInspectionReport,
  KeyPairCryptoDependencies,
  KeyPairResult,
  KeyPurpose,
  KeySourceFormat,
  RsaKeySize,
} from "./types";

export const keyInputByteLimit = 1024 * 1024;

const rsaPurposes: readonly KeyPurpose[] = ["rsa-oaep", "rsa-pss", "rsa-pkcs1"];
const rsaKeySizes: readonly RsaKeySize[] = [2048, 3072, 4096];
const hashes: readonly KeyHash[] = ["SHA-256", "SHA-384", "SHA-512"];
const curves: readonly EcCurve[] = ["P-256", "P-384", "P-521"];

type KeyKind = "public" | "private";

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<KeyPairResult> {
  return { ok: false, error: { code, message, path } };
}

function subtleFrom(dependencies: KeyPairCryptoDependencies) {
  return dependencies.subtle === undefined
    ? globalThis.crypto?.subtle
    : dependencies.subtle;
}

function isRsaPurpose(purpose: KeyPurpose) {
  return rsaPurposes.includes(purpose);
}

function validatePurposeConfiguration({
  purpose,
  hash,
  curve,
  rsaKeySize,
}: {
  purpose: KeyPurpose;
  hash: KeyHash;
  curve: EcCurve;
  rsaKeySize?: RsaKeySize;
}) {
  if (![...rsaPurposes, "ecdsa", "ecdh"].includes(purpose)) {
    throw new Error("The key purpose is unsupported.");
  }
  if (!hashes.includes(hash)) throw new Error("The RSA hash is unsupported.");
  if (!curves.includes(curve)) throw new Error("The EC curve is unsupported.");
  if (rsaKeySize !== undefined && !rsaKeySizes.includes(rsaKeySize)) {
    throw new Error("The RSA modulus length is unsupported.");
  }
}

function algorithmFor(
  purpose: KeyPurpose,
  hash: KeyHash,
  curve: EcCurve,
  rsaKeySize?: RsaKeySize,
): RsaHashedKeyGenParams | RsaHashedImportParams | EcKeyGenParams {
  if (isRsaPurpose(purpose)) {
    const name =
      purpose === "rsa-oaep"
        ? "RSA-OAEP"
        : purpose === "rsa-pss"
          ? "RSA-PSS"
          : "RSASSA-PKCS1-v1_5";
    return rsaKeySize === undefined
      ? { name, hash }
      : {
          name,
          hash,
          modulusLength: rsaKeySize,
          publicExponent: new Uint8Array([1, 0, 1]),
        };
  }
  return { name: purpose === "ecdsa" ? "ECDSA" : "ECDH", namedCurve: curve };
}

function usagesFor(purpose: KeyPurpose, kind?: KeyKind): KeyUsage[] {
  const pair: Record<KeyPurpose, { public: KeyUsage[]; private: KeyUsage[] }> =
    {
      "rsa-oaep": { public: ["encrypt"], private: ["decrypt"] },
      "rsa-pss": { public: ["verify"], private: ["sign"] },
      "rsa-pkcs1": { public: ["verify"], private: ["sign"] },
      ecdsa: { public: ["verify"], private: ["sign"] },
      ecdh: { public: [], private: ["deriveKey", "deriveBits"] },
    };
  return kind
    ? pair[purpose][kind]
    : [...pair[purpose].private, ...pair[purpose].public];
}

function toArrayBuffer(bytes: Uint8Array<ArrayBuffer>) {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  );
}

function bytesToBase64Url(bytes: Uint8Array) {
  return bytesToBase64(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function pemFor(label: "PUBLIC KEY" | "PRIVATE KEY", bytes: Uint8Array) {
  const body =
    bytesToBase64(bytes)
      .match(/.{1,64}/gu)
      ?.join("\n") ?? "";
  return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----\n`;
}

export function encodePublicKeyPem(bytes: Uint8Array) {
  return pemFor("PUBLIC KEY", bytes);
}

export function encodePrivateKeyPem(bytes: Uint8Array) {
  return pemFor("PRIVATE KEY", bytes);
}

export function decodeKeyPem(source: string): {
  kind: KeyKind;
  bytes: Uint8Array<ArrayBuffer>;
  format: "spki-pem" | "pkcs8-pem";
} {
  const normalized = source.trim();
  const match = normalized.match(
    /^-----BEGIN ([A-Z0-9 ]+)-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END \1-----$/u,
  );
  if (!match)
    throw new Error("The PEM block is invalid or contains multiple blocks.");
  if (match[1] !== "PUBLIC KEY" && match[1] !== "PRIVATE KEY") {
    throw new Error(
      "Only PUBLIC KEY (SPKI) and PRIVATE KEY (PKCS#8) PEM blocks are supported.",
    );
  }
  const compact = match[2].replace(/\s/gu, "");
  const bytes = base64ToBytes(compact) as Uint8Array<ArrayBuffer>;
  if (bytesToBase64(bytes) !== compact) {
    throw new Error("The PEM Base64 payload is not canonical.");
  }
  const kind = match[1] === "PUBLIC KEY" ? "public" : "private";
  return {
    kind,
    bytes,
    format: kind === "public" ? "spki-pem" : "pkcs8-pem",
  };
}

function publicJwkFrom(jwk: JsonWebKey): JsonWebKey {
  if (jwk.kty === "RSA") {
    if (!jwk.n || !jwk.e) throw new Error("The RSA JWK is missing n or e.");
    return { kty: "RSA", n: jwk.n, e: jwk.e, ext: true };
  }
  if (jwk.kty === "EC") {
    if (!jwk.crv || !jwk.x || !jwk.y) {
      throw new Error("The EC JWK is missing crv, x, or y.");
    }
    return { kty: "EC", crv: jwk.crv, x: jwk.x, y: jwk.y, ext: true };
  }
  throw new Error("Only RSA and EC JWK values are supported.");
}

function keyKindFromJwk(jwk: JsonWebKey): KeyKind {
  return typeof jwk.d === "string" && jwk.d.length > 0 ? "private" : "public";
}

function expectedJwkAlgorithm(
  purpose: KeyPurpose,
  hash: KeyHash,
  curve: EcCurve,
) {
  const suffix = hash.slice(4);
  if (purpose === "rsa-oaep") return `RSA-OAEP-${suffix}`;
  if (purpose === "rsa-pss") return `PS${suffix}`;
  if (purpose === "rsa-pkcs1") return `RS${suffix}`;
  if (purpose === "ecdsa") {
    return curve === "P-256" ? "ES256" : curve === "P-384" ? "ES384" : "ES512";
  }
  return "ECDH-ES";
}

function validateJwk(
  jwk: JsonWebKey,
  purpose: KeyPurpose,
  hash: KeyHash,
  curve: EcCurve,
  kind: KeyKind,
) {
  const expectedType = isRsaPurpose(purpose) ? "RSA" : "EC";
  if (jwk.kty !== expectedType) {
    throw new Error(`The selected purpose requires a ${expectedType} key.`);
  }
  if (jwk.ext === false) {
    throw new Error("A JWK with ext=false cannot be imported for export.");
  }
  if (jwk.kty === "EC" && jwk.crv !== curve) {
    throw new Error(`The JWK curve does not match ${curve}.`);
  }
  if (jwk.use) {
    const expectedUse =
      purpose === "rsa-oaep" || purpose === "ecdh" ? "enc" : "sig";
    if (jwk.use !== expectedUse) {
      throw new Error(
        `The JWK use value conflicts with the selected ${expectedUse} purpose.`,
      );
    }
  }
  if (jwk.alg) {
    const expected = expectedJwkAlgorithm(purpose, hash, curve);
    const compatible =
      purpose === "ecdh"
        ? jwk.alg === expected || jwk.alg.startsWith(`${expected}+`)
        : jwk.alg === expected;
    if (!compatible) {
      throw new Error(`The JWK alg value does not match ${expected}.`);
    }
  }
  if (jwk.key_ops) {
    const required = usagesFor(purpose, kind);
    if (required.some((usage) => !jwk.key_ops!.includes(usage))) {
      throw new Error(
        "The JWK key_ops value conflicts with the selected purpose.",
      );
    }
  }
}

function parseJwk(source: string) {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error("The JWK JSON is invalid.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("A single JWK JSON object is required.");
  }
  if ("keys" in value) throw new Error("JWK Sets are not supported.");
  return value as JsonWebKey;
}

function canonicalThumbprintJwk(jwk: JsonWebKey) {
  const publicJwk = publicJwkFrom(jwk);
  return publicJwk.kty === "RSA"
    ? JSON.stringify({ e: publicJwk.e, kty: "RSA", n: publicJwk.n })
    : JSON.stringify({
        crv: publicJwk.crv,
        kty: "EC",
        x: publicJwk.x,
        y: publicJwk.y,
      });
}

export async function computeJwkThumbprint(
  jwk: JsonWebKey,
  dependencies: KeyPairCryptoDependencies = {},
) {
  const subtle = subtleFrom(dependencies);
  if (!subtle) throw new Error("Browser Web Crypto is unavailable.");
  const digest = await subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonicalThumbprintJwk(jwk)),
  );
  return bytesToBase64Url(new Uint8Array(digest));
}

async function exportMaterial(
  key: CryptoKey,
  kind: KeyKind,
  subtle: SubtleCrypto,
): Promise<ExportedKeyMaterial> {
  const jwk = await subtle.exportKey("jwk", key);
  const format = kind === "public" ? "spki" : "pkcs8";
  const der = new Uint8Array(await subtle.exportKey(format, key));
  return {
    jwk,
    jwkText: JSON.stringify(jwk, null, 2),
    pem: kind === "public" ? encodePublicKeyPem(der) : encodePrivateKeyPem(der),
    der,
  };
}

function inspectAlgorithm(key: CryptoKey) {
  const algorithm = key.algorithm as RsaKeyAlgorithm | EcKeyAlgorithm;
  if ("modulusLength" in algorithm) {
    const hash = (algorithm as RsaHashedKeyAlgorithm).hash.name as KeyHash;
    return {
      keyType: "RSA" as const,
      modulusLength: algorithm.modulusLength,
      hash,
    };
  }
  return { keyType: "EC" as const, curve: algorithm.namedCurve as EcCurve };
}

async function resultFromKeys(
  publicCryptoKey: CryptoKey,
  privateCryptoKey: CryptoKey | undefined,
  purpose: KeyPurpose,
  sourceFormat: KeySourceFormat,
  subtle: SubtleCrypto,
): Promise<KeyPairResult> {
  const publicKey = await exportMaterial(publicCryptoKey, "public", subtle);
  const privateKey = privateCryptoKey
    ? await exportMaterial(privateCryptoKey, "private", subtle)
    : undefined;
  const details = inspectAlgorithm(publicCryptoKey);
  const report: KeyInspectionReport = {
    ...details,
    purpose,
    sourceFormat,
    publicUsages: [...publicCryptoKey.usages],
    privateUsages: privateCryptoKey ? [...privateCryptoKey.usages] : [],
    extractable: true,
    thumbprint: await computeJwkThumbprint(publicKey.jwk, { subtle }),
  };
  return {
    publicKey,
    privateKey,
    report,
    publicText: publicKey.jwkText,
  };
}

export async function generateKeyPair(
  request: KeyGenerationRequest,
  dependencies: KeyPairCryptoDependencies = {},
): Promise<ToolExecutionResult<KeyPairResult>> {
  try {
    validatePurposeConfiguration(request);
  } catch (error) {
    return failure("INVALID_INPUT", (error as Error).message, "configuration");
  }
  const subtle = subtleFrom(dependencies);
  if (!subtle)
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  try {
    const pair = (await subtle.generateKey(
      algorithmFor(
        request.purpose,
        request.hash,
        request.curve,
        request.rsaKeySize,
      ),
      true,
      usagesFor(request.purpose),
    )) as CryptoKeyPair;
    return {
      ok: true,
      value: await resultFromKeys(
        pair.publicKey,
        pair.privateKey,
        request.purpose,
        "generated",
        subtle,
      ),
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "Web Crypto could not generate the key pair.",
      "crypto",
    );
  }
}

function sourceBytes(request: KeyImportRequest) {
  if (request.source.kind === "text") {
    const bytes = new TextEncoder().encode(request.source.text);
    return { bytes, text: request.source.text };
  }
  const bytes = request.source.bytes;
  let text: string | undefined;
  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (decoded.trimStart().startsWith("{") || decoded.includes("-----BEGIN "))
      text = decoded;
  } catch {
    // Binary DER has no text representation.
  }
  return { bytes, text };
}

async function importAndBuildResult(
  request: KeyImportRequest,
  subtle: SubtleCrypto,
) {
  const source = sourceBytes(request);
  if (
    source.bytes.byteLength === 0 ||
    (!source.text?.trim() && request.source.kind === "text")
  ) {
    throw new Error("EMPTY:The key input is empty.");
  }
  if (source.bytes.byteLength > keyInputByteLimit) {
    throw new Error("LIMIT:Key input is limited to 1 MiB.");
  }

  let kind: KeyKind;
  let format: KeySourceFormat;
  let importFormat: "jwk" | "spki" | "pkcs8";
  let keyData: JsonWebKey | ArrayBuffer;

  const trimmed = source.text?.trim();
  if (trimmed?.startsWith("{")) {
    const jwk = parseJwk(trimmed);
    kind = keyKindFromJwk(jwk);
    validateJwk(jwk, request.purpose, request.hash, request.curve, kind);
    format = "jwk";
    importFormat = "jwk";
    keyData = jwk;
  } else if (trimmed?.startsWith("-----BEGIN ")) {
    const decoded = decodeKeyPem(trimmed);
    kind = decoded.kind;
    format = decoded.format;
    importFormat = kind === "public" ? "spki" : "pkcs8";
    keyData = toArrayBuffer(decoded.bytes);
  } else {
    kind = request.derKeyKind;
    format = kind === "public" ? "spki-der" : "pkcs8-der";
    importFormat = kind === "public" ? "spki" : "pkcs8";
    keyData = toArrayBuffer(source.bytes);
  }

  const algorithm = algorithmFor(request.purpose, request.hash, request.curve);
  const imported =
    importFormat === "jwk"
      ? await subtle.importKey(
          "jwk",
          keyData as JsonWebKey,
          algorithm,
          true,
          usagesFor(request.purpose, kind),
        )
      : await subtle.importKey(
          importFormat,
          keyData as ArrayBuffer,
          algorithm,
          true,
          usagesFor(request.purpose, kind),
        );

  if (kind === "public") {
    return resultFromKeys(imported, undefined, request.purpose, format, subtle);
  }
  const privateJwk = await subtle.exportKey("jwk", imported);
  const publicJwk = publicJwkFrom(privateJwk);
  const publicKey = await subtle.importKey(
    "jwk",
    publicJwk,
    algorithm,
    true,
    usagesFor(request.purpose, "public"),
  );
  return resultFromKeys(publicKey, imported, request.purpose, format, subtle);
}

export async function importKeyMaterial(
  request: KeyImportRequest,
  dependencies: KeyPairCryptoDependencies = {},
): Promise<ToolExecutionResult<KeyPairResult>> {
  try {
    validatePurposeConfiguration(request);
  } catch (error) {
    return failure("INVALID_INPUT", (error as Error).message, "configuration");
  }
  const subtle = subtleFrom(dependencies);
  if (!subtle)
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  try {
    return { ok: true, value: await importAndBuildResult(request, subtle) };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The key could not be imported.";
    if (message.startsWith("EMPTY:"))
      return failure("EMPTY_INPUT", message.slice(6), "input");
    if (message.startsWith("LIMIT:"))
      return failure("LIMIT_EXCEEDED", message.slice(6), "input");
    return failure("INVALID_INPUT", message, "input");
  }
}
