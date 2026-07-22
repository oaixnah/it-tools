import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  hexToBytes,
} from "@/lib/tools/binary";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  AesGcmAdditionalData,
  AesGcmCiphertextSource,
  AesGcmCryptoDependencies,
  AesGcmDecryptRequest,
  AesGcmEncodedValue,
  AesGcmEncryptRequest,
  AesGcmEncryptResult,
  AesGcmEnvelopeV1,
  AesGcmKeyLength,
  AesGcmKeySource,
  AesGcmPlaintext,
  AesGcmRequest,
  AesGcmResult,
} from "./types";

export const aesGcmTextByteLimit = 5 * 1024 * 1024;
export const aesGcmFileByteLimit = 50 * 1024 * 1024;
export const aesGcmAdditionalDataByteLimit = 64 * 1024;
export const aesGcmKeyTextByteLimit = 16 * 1024;
export const aesGcmIvByteLength = 12;
export const aesGcmTagByteLength = 16;
export const aesGcmEnvelopeTextByteLimit =
  Math.ceil(
    ((aesGcmFileByteLimit +
      aesGcmAdditionalDataByteLimit +
      aesGcmIvByteLength +
      aesGcmTagByteLength) *
      4) /
      3,
  ) + 4096;

const encoder = new TextEncoder();
const keyLengths = [128, 192, 256] as const;
const envelopeKeys = new Set([
  "format",
  "version",
  "algorithm",
  "keyLength",
  "iv",
  "additionalData",
  "ciphertext",
  "tag",
  "tagLength",
]);

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<AesGcmResult> {
  return { ok: false, error: { code, message, path } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isKeyLength(value: unknown): value is AesGcmKeyLength {
  return keyLengths.includes(value as AesGcmKeyLength);
}

function keyAlgorithm(keyLength: AesGcmKeyLength) {
  return `A${keyLength}GCM`;
}

function subtleFrom(dependencies: AesGcmCryptoDependencies) {
  return dependencies.subtle === undefined
    ? globalThis.crypto?.subtle
    : dependencies.subtle;
}

function randomBytesFrom(dependencies: AesGcmCryptoDependencies) {
  if (dependencies.randomBytes !== undefined) return dependencies.randomBytes;
  if (!globalThis.crypto?.getRandomValues) return null;
  return (length: number) =>
    globalThis.crypto.getRandomValues(
      new Uint8Array(length),
    ) as Uint8Array<ArrayBuffer>;
}

export function bytesToBase64Url(bytes: Uint8Array) {
  return bytesToBase64(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function normalizeBase64Input(value: string, url: boolean) {
  const normalized = value.replace(/[\t\n\f\r ]+/gu, "");
  const pattern = url ? /^[A-Za-z0-9_-]*={0,2}$/u : /^[A-Za-z0-9+/]*={0,2}$/u;
  if (!normalized || !pattern.test(normalized)) {
    throw new Error(
      url ? "Input is not valid Base64URL." : "Input is not valid Base64.",
    );
  }
  const firstPadding = normalized.indexOf("=");
  const raw = firstPadding < 0 ? normalized : normalized.slice(0, firstPadding);
  if (raw.length % 4 === 1) {
    throw new Error(
      url ? "Base64URL length is invalid." : "Base64 length is invalid.",
    );
  }
  return { normalized, raw };
}

function decodeBase64(value: string, url: boolean, canonical = false) {
  const { raw } = normalizeBase64Input(value, url);
  const standard = raw.replaceAll("-", "+").replaceAll("_", "/");
  const bytes = base64ToBytes(standard) as Uint8Array<ArrayBuffer>;
  const expected = url
    ? bytesToBase64Url(bytes)
    : bytesToBase64(bytes).replace(/=+$/u, "");
  if (expected !== raw) {
    throw new Error(
      url
        ? "Input is not canonical Base64URL."
        : "Input is not canonical Base64.",
    );
  }
  if (canonical && value !== expected) {
    throw new Error("Envelope values must use canonical unpadded Base64URL.");
  }
  return bytes;
}

function decodeEnvelopeBase64Url(
  value: unknown,
  path: string,
  allowEmpty = false,
) {
  if (typeof value !== "string" || (!allowEmpty && !value)) {
    throw new Error(`The envelope ${path} value is invalid.`);
  }
  if (allowEmpty && value === "")
    return new Uint8Array() as Uint8Array<ArrayBuffer>;
  try {
    return decodeBase64(value, true, true);
  } catch {
    throw new Error(`The envelope ${path} value is not canonical Base64URL.`);
  }
}

export function decodeAesGcmValue(encoded: AesGcmEncodedValue) {
  if (!encoded || typeof encoded.value !== "string") {
    throw new Error("The encoded value is invalid.");
  }
  if (encoded.encoding === "hex") {
    return hexToBytes(encoded.value) as Uint8Array<ArrayBuffer>;
  }
  if (encoded.encoding === "base64") {
    return decodeBase64(encoded.value, false);
  }
  if (encoded.encoding === "base64url") {
    return decodeBase64(encoded.value, true);
  }
  throw new Error("The encoding is unsupported.");
}

export function encodeAesGcmValue(
  bytes: Uint8Array,
  encoding: AesGcmEncodedValue["encoding"],
) {
  if (encoding === "hex") return bytesToHex(bytes);
  if (encoding === "base64") return bytesToBase64(bytes);
  return bytesToBase64Url(bytes);
}

function validateByteArray(value: unknown, message: string) {
  if (!(value instanceof Uint8Array)) throw new TypeError(message);
  return value as Uint8Array<ArrayBuffer>;
}

function plaintextBytes(plaintext: AesGcmPlaintext) {
  const bytes =
    plaintext.kind === "text"
      ? (encoder.encode(plaintext.text) as Uint8Array<ArrayBuffer>)
      : validateByteArray(
          plaintext.bytes,
          "The plaintext file bytes are invalid.",
        );
  const limit =
    plaintext.kind === "text" ? aesGcmTextByteLimit : aesGcmFileByteLimit;
  if (bytes.byteLength > limit) {
    throw new RangeError(
      plaintext.kind === "text"
        ? "Text input is limited to 5 MiB."
        : "File input is limited to 50 MiB.",
    );
  }
  return bytes;
}

function additionalDataBytes(additionalData?: AesGcmAdditionalData) {
  if (!additionalData) return new Uint8Array() as Uint8Array<ArrayBuffer>;
  const bytes =
    additionalData.kind === "text"
      ? (encoder.encode(additionalData.text) as Uint8Array<ArrayBuffer>)
      : decodeAesGcmValue(additionalData.encoded);
  if (bytes.byteLength > aesGcmAdditionalDataByteLimit) {
    throw new RangeError("Additional authenticated data is limited to 64 KiB.");
  }
  return bytes;
}

function validateIv(bytes: Uint8Array) {
  if (bytes.byteLength !== aesGcmIvByteLength) {
    throw new Error("AES-GCM IVs must be exactly 12 bytes.");
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

function validateTag(bytes: Uint8Array) {
  if (bytes.byteLength !== aesGcmTagByteLength) {
    throw new Error("AES-GCM authentication tags must be exactly 16 bytes.");
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

function validateCiphertextSize(
  bytes: Uint8Array,
  outputKind: "text" | "file",
) {
  const limit =
    outputKind === "text" ? aesGcmTextByteLimit : aesGcmFileByteLimit;
  if (bytes.byteLength > limit) {
    throw new RangeError(
      outputKind === "text"
        ? "Text ciphertext is limited to 5 MiB plus its authentication tag."
        : "File ciphertext is limited to 50 MiB plus its authentication tag.",
    );
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

function ciphertextBytes(source: AesGcmCiphertextSource) {
  if (source.kind === "file") {
    return validateByteArray(
      source.bytes,
      "The ciphertext file bytes are invalid.",
    );
  }
  if (!source.encoded.value.replace(/[\t\n\f\r ]+/gu, "")) {
    return new Uint8Array() as Uint8Array<ArrayBuffer>;
  }
  return decodeAesGcmValue(source.encoded);
}

function parseJwkKey(json: string, operation: "encrypt" | "decrypt") {
  if (encoder.encode(json).byteLength > aesGcmKeyTextByteLimit) {
    throw new RangeError("Key input is limited to 16 KiB.");
  }
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error("The AES JWK JSON is invalid.");
  }
  if (!isObject(value) || value.kty !== "oct" || typeof value.k !== "string") {
    throw new Error("AES-GCM requires a single oct JWK with a k value.");
  }
  if (value.use !== undefined && value.use !== "enc") {
    throw new Error("The JWK use value must be enc for AES-GCM.");
  }
  if (
    value.key_ops !== undefined &&
    (!Array.isArray(value.key_ops) ||
      !value.key_ops.every((item) => typeof item === "string") ||
      !value.key_ops.includes(operation))
  ) {
    throw new Error(
      `The JWK key_ops value does not allow ${operation === "encrypt" ? "encryption" : "decryption"}.`,
    );
  }
  const bytes = decodeEnvelopeBase64Url(value.k, "JWK k");
  const keyLength = bytes.byteLength * 8;
  if (!isKeyLength(keyLength)) {
    throw new Error("AES-GCM keys must be 128, 192, or 256 bits.");
  }
  if (value.alg !== undefined && value.alg !== keyAlgorithm(keyLength)) {
    throw new Error(`The JWK alg value must be ${keyAlgorithm(keyLength)}.`);
  }
  return { bytes, keyLength };
}

function parseKey(source: AesGcmKeySource, operation: "encrypt" | "decrypt") {
  if (source.kind === "jwk") return parseJwkKey(source.json, operation);
  if (
    encoder.encode(source.encoded.value).byteLength > aesGcmKeyTextByteLimit
  ) {
    throw new RangeError("Key input is limited to 16 KiB.");
  }
  const bytes = decodeAesGcmValue(source.encoded);
  const keyLength = bytes.byteLength * 8;
  if (!isKeyLength(keyLength)) {
    throw new Error("AES-GCM keys must be 128, 192, or 256 bits.");
  }
  return { bytes, keyLength };
}

async function importKey(
  source: AesGcmKeySource,
  operation: "encrypt" | "decrypt",
  subtle: SubtleCrypto,
) {
  const parsed = parseKey(source, operation);
  const key = await subtle.importKey("raw", parsed.bytes, "AES-GCM", false, [
    operation,
  ]);
  return { ...parsed, key };
}

function createReportJson(value: {
  operation: AesGcmRequest["operation"];
  keyLength: AesGcmKeyLength;
  inputByteLength?: number;
  outputByteLength?: number;
  additionalDataByteLength?: number;
  authentication?: "created" | "valid";
  manualIv?: boolean;
}) {
  return JSON.stringify(
    {
      operation: value.operation,
      algorithm: "AES-GCM",
      keyLength: value.keyLength,
      ivByteLength:
        value.operation === "generate-key" ? undefined : aesGcmIvByteLength,
      tagLength:
        value.operation === "generate-key"
          ? undefined
          : aesGcmTagByteLength * 8,
      inputByteLength: value.inputByteLength,
      outputByteLength: value.outputByteLength,
      additionalDataByteLength: value.additionalDataByteLength,
      authentication: value.authentication,
      manualIv: value.manualIv,
    },
    null,
    2,
  );
}

export function serializeAesGcmEnvelope(result: AesGcmEncryptResult): string {
  const envelope: AesGcmEnvelopeV1 = {
    format: "it-tools-aes-gcm",
    version: 1,
    algorithm: "AES-GCM",
    keyLength: result.keyLength,
    iv: bytesToBase64Url(result.ivBytes),
    ...(result.additionalDataBytes.byteLength > 0
      ? { additionalData: bytesToBase64Url(result.additionalDataBytes) }
      : {}),
    ciphertext: bytesToBase64Url(result.ciphertextBytes),
    tag: bytesToBase64Url(result.tagBytes),
    tagLength: 128,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseAesGcmEnvelope(json: string) {
  if (encoder.encode(json).byteLength > aesGcmEnvelopeTextByteLimit) {
    throw new RangeError("The AES-GCM envelope exceeds the safe size limit.");
  }
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error("The AES-GCM envelope JSON is invalid.");
  }
  if (!isObject(value)) {
    throw new Error("The AES-GCM envelope must be a JSON object.");
  }
  for (const name of Object.keys(value)) {
    if (!envelopeKeys.has(name)) {
      throw new Error(
        `The AES-GCM envelope contains the unknown ${name} field.`,
      );
    }
  }
  if (
    value.format !== "it-tools-aes-gcm" ||
    value.version !== 1 ||
    value.algorithm !== "AES-GCM" ||
    !isKeyLength(value.keyLength) ||
    value.tagLength !== 128
  ) {
    throw new Error("The AES-GCM envelope format or version is unsupported.");
  }
  const iv = validateIv(decodeEnvelopeBase64Url(value.iv, "iv"));
  const additionalData =
    value.additionalData === undefined
      ? (new Uint8Array() as Uint8Array<ArrayBuffer>)
      : decodeEnvelopeBase64Url(value.additionalData, "additionalData");
  if (additionalData.byteLength > aesGcmAdditionalDataByteLimit) {
    throw new RangeError("Additional authenticated data is limited to 64 KiB.");
  }
  return {
    keyLength: value.keyLength,
    iv,
    additionalData,
    ciphertext: decodeEnvelopeBase64Url(value.ciphertext, "ciphertext", true),
    tag: validateTag(decodeEnvelopeBase64Url(value.tag, "tag")),
  };
}

function joinBytes(left: Uint8Array, right: Uint8Array) {
  const bytes = new Uint8Array(left.byteLength + right.byteLength);
  bytes.set(left);
  bytes.set(right, left.byteLength);
  return bytes as Uint8Array<ArrayBuffer>;
}

async function generateKey(
  request: Extract<AesGcmRequest, { operation: "generate-key" }>,
  dependencies: AesGcmCryptoDependencies,
): Promise<ToolExecutionResult<AesGcmResult>> {
  const keyLength = request.keyLength ?? 256;
  if (!isKeyLength(keyLength)) {
    return failure(
      "INVALID_INPUT",
      "AES-GCM keys must be 128, 192, or 256 bits.",
      "keyLength",
    );
  }
  const randomBytes = randomBytesFrom(dependencies);
  if (!randomBytes) {
    return failure(
      "INTERNAL_ERROR",
      "Browser cryptographic randomness is unavailable.",
      "crypto",
    );
  }
  try {
    const keyBytes = validateByteArray(
      randomBytes(keyLength / 8),
      "Cryptographic randomness returned invalid bytes.",
    );
    if (keyBytes.byteLength !== keyLength / 8) {
      throw new Error(
        "Cryptographic randomness returned an invalid key length.",
      );
    }
    return {
      ok: true,
      value: {
        operation: "generate-key",
        algorithm: "AES-GCM",
        keyLength,
        keyBytes,
        jwk: {
          kty: "oct",
          k: bytesToBase64Url(keyBytes),
          alg: keyAlgorithm(keyLength),
          use: "enc",
          key_ops: ["encrypt", "decrypt"],
          ext: true,
        },
        warnings: [],
        reportJson: createReportJson({ operation: "generate-key", keyLength }),
      },
    };
  } catch (error) {
    return failure(
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "AES-GCM key generation failed.",
      "crypto",
    );
  }
}

async function encrypt(
  request: AesGcmEncryptRequest,
  dependencies: AesGcmCryptoDependencies,
): Promise<ToolExecutionResult<AesGcmResult>> {
  let plaintext: Uint8Array<ArrayBuffer>;
  let additionalData: Uint8Array<ArrayBuffer>;
  let iv: Uint8Array<ArrayBuffer>;
  try {
    plaintext = plaintextBytes(request.plaintext);
    additionalData = additionalDataBytes(request.additionalData);
    if (request.iv) {
      iv = validateIv(decodeAesGcmValue(request.iv));
    } else {
      const randomBytes = randomBytesFrom(dependencies);
      if (!randomBytes) {
        return failure(
          "INTERNAL_ERROR",
          "Browser cryptographic randomness is unavailable.",
          "crypto",
        );
      }
      iv = validateIv(
        validateByteArray(
          randomBytes(aesGcmIvByteLength),
          "Cryptographic randomness returned invalid bytes.",
        ),
      );
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "AES-GCM input is invalid.";
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      message,
      message.includes("Additional")
        ? "additionalData"
        : message.includes("IV")
          ? "iv"
          : "plaintext",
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
  let imported: Awaited<ReturnType<typeof importKey>>;
  try {
    imported = await importKey(request.key, "encrypt", subtle);
  } catch (error) {
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      error instanceof Error ? error.message : "The AES-GCM key is invalid.",
      "key",
    );
  }
  try {
    const sealed = new Uint8Array(
      await subtle.encrypt(
        { name: "AES-GCM", iv, additionalData, tagLength: 128 },
        imported.key,
        plaintext,
      ),
    );
    if (sealed.byteLength < aesGcmTagByteLength) {
      throw new Error("Web Crypto returned an invalid AES-GCM result.");
    }
    const ciphertext = sealed.slice(
      0,
      -aesGcmTagByteLength,
    ) as Uint8Array<ArrayBuffer>;
    const tag = sealed.slice(-aesGcmTagByteLength) as Uint8Array<ArrayBuffer>;
    const manualIv = request.iv !== undefined;
    const warnings = manualIv
      ? ["Never reuse the same IV with the same AES-GCM key."]
      : [];
    return {
      ok: true,
      value: {
        operation: "encrypt",
        algorithm: "AES-GCM",
        keyLength: imported.keyLength,
        inputKind: request.plaintext.kind,
        inputByteLength: plaintext.byteLength,
        ...(request.plaintext.kind === "file"
          ? { fileName: request.plaintext.fileName }
          : {}),
        ivBytes: iv,
        additionalDataBytes: additionalData,
        ciphertextBytes: ciphertext,
        tagBytes: tag,
        authentication: "created",
        warnings,
        reportJson: createReportJson({
          operation: "encrypt",
          keyLength: imported.keyLength,
          inputByteLength: plaintext.byteLength,
          outputByteLength: ciphertext.byteLength + tag.byteLength,
          additionalDataByteLength: additionalData.byteLength,
          authentication: "created",
          manualIv,
        }),
      },
    };
  } catch (error) {
    return failure(
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "AES-GCM encryption failed.",
      "crypto",
    );
  }
}

function decryptFields(request: AesGcmDecryptRequest) {
  if (request.source.kind === "envelope") {
    const parsed = parseAesGcmEnvelope(request.source.json);
    return {
      ...parsed,
      ciphertext: validateCiphertextSize(parsed.ciphertext, request.outputKind),
    };
  }
  return {
    keyLength: undefined,
    iv: validateIv(decodeAesGcmValue(request.source.iv)),
    additionalData: additionalDataBytes(request.source.additionalData),
    ciphertext: validateCiphertextSize(
      ciphertextBytes(request.source.ciphertext),
      request.outputKind,
    ),
    tag: validateTag(decodeAesGcmValue(request.source.tag)),
  };
}

async function decrypt(
  request: AesGcmDecryptRequest,
  dependencies: AesGcmCryptoDependencies,
): Promise<ToolExecutionResult<AesGcmResult>> {
  if (request.outputKind !== "text" && request.outputKind !== "file") {
    return failure(
      "INVALID_INPUT",
      "The AES-GCM output kind is invalid.",
      "outputKind",
    );
  }
  let fields: ReturnType<typeof decryptFields>;
  try {
    fields = decryptFields(request);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "The AES-GCM ciphertext is invalid.";
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      message,
      request.source.kind === "envelope" ? "envelope" : "ciphertext",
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
  let imported: Awaited<ReturnType<typeof importKey>>;
  try {
    imported = await importKey(request.key, "decrypt", subtle);
  } catch (error) {
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      error instanceof Error ? error.message : "The AES-GCM key is invalid.",
      "key",
    );
  }
  if (
    fields.keyLength !== undefined &&
    fields.keyLength !== imported.keyLength
  ) {
    return failure(
      "INVALID_INPUT",
      "The AES-GCM envelope key length does not match the supplied key.",
      "key",
    );
  }
  let plaintext: Uint8Array<ArrayBuffer>;
  try {
    plaintext = new Uint8Array(
      await subtle.decrypt(
        {
          name: "AES-GCM",
          iv: fields.iv,
          additionalData: fields.additionalData,
          tagLength: 128,
        },
        imported.key,
        joinBytes(fields.ciphertext, fields.tag),
      ),
    ) as Uint8Array<ArrayBuffer>;
  } catch {
    return failure(
      "INVALID_INPUT",
      "AES-GCM authentication failed. The key, IV, additional data, ciphertext, or tag does not match.",
      "ciphertext",
    );
  }
  let text: string | undefined;
  if (request.outputKind === "text") {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(plaintext);
    } catch {
      return failure(
        "INVALID_INPUT",
        "The authenticated plaintext is not valid UTF-8; choose file output.",
        "outputKind",
      );
    }
  }
  return {
    ok: true,
    value: {
      operation: "decrypt",
      algorithm: "AES-GCM",
      keyLength: imported.keyLength,
      outputKind: request.outputKind,
      outputByteLength: plaintext.byteLength,
      plaintextBytes: plaintext,
      ...(text === undefined ? {} : { text }),
      authentication: "valid",
      warnings: [],
      reportJson: createReportJson({
        operation: "decrypt",
        keyLength: imported.keyLength,
        inputByteLength: fields.ciphertext.byteLength + fields.tag.byteLength,
        outputByteLength: plaintext.byteLength,
        additionalDataByteLength: fields.additionalData.byteLength,
        authentication: "valid",
      }),
    },
  };
}

export async function executeAesGcmRequest(
  request: AesGcmRequest,
  dependencies: AesGcmCryptoDependencies = {},
): Promise<ToolExecutionResult<AesGcmResult>> {
  if (request.operation === "generate-key") {
    return generateKey(request, dependencies);
  }
  if (request.operation === "encrypt") {
    return encrypt(request, dependencies);
  }
  if (request.operation === "decrypt") {
    return decrypt(request, dependencies);
  }
  return failure(
    "INVALID_INPUT",
    "The AES-GCM operation is unsupported.",
    "operation",
  );
}

export function aesGcmResultTransferables(
  result: ToolExecutionResult<AesGcmResult>,
) {
  if (!result.ok) return [];
  if (result.value.operation === "generate-key") {
    return [result.value.keyBytes.buffer];
  }
  if (result.value.operation === "encrypt") {
    return [result.value.ciphertextBytes.buffer];
  }
  return [result.value.plaintextBytes.buffer];
}
