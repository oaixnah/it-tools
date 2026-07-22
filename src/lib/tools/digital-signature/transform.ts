import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  hexToBytes,
} from "@/lib/tools/binary";
import {
  importKeyMaterial,
  keyInputByteLimit,
} from "@/lib/tools/key-pair/transform";
import type { EcCurve, KeyHash, KeyPurpose } from "@/lib/tools/key-pair/types";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  DigitalSignatureAlgorithm,
  DigitalSignatureCryptoDependencies,
  DigitalSignatureEncoding,
  DigitalSignatureRequest,
  DigitalSignatureResult,
  EcdsaSignatureFormat,
} from "./types";

export const digitalSignatureTextByteLimit = 5 * 1024 * 1024;
export const digitalSignatureFileByteLimit = 50 * 1024 * 1024;
export const digitalSignatureKeyByteLimit = keyInputByteLimit;
export const digitalSignatureEncodedByteLimit = 16 * 1024;

const hashes: readonly KeyHash[] = ["SHA-256", "SHA-384", "SHA-512"];
const curves: readonly EcCurve[] = ["P-256", "P-384", "P-521"];
const algorithms: readonly DigitalSignatureAlgorithm[] = [
  "ecdsa",
  "rsa-pss",
  "rsa-pkcs1",
];
const curveHash: Record<EcCurve, KeyHash> = {
  "P-256": "SHA-256",
  "P-384": "SHA-384",
  "P-521": "SHA-512",
};
const curveBytes: Record<EcCurve, number> = {
  "P-256": 32,
  "P-384": 48,
  "P-521": 66,
};
const hashBytes: Record<KeyHash, number> = {
  "SHA-256": 32,
  "SHA-384": 48,
  "SHA-512": 64,
};

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<DigitalSignatureResult> {
  return { ok: false, error: { code, message, path } };
}

function subtleFrom(dependencies: DigitalSignatureCryptoDependencies) {
  return dependencies.subtle === undefined
    ? globalThis.crypto?.subtle
    : dependencies.subtle;
}

function requestData(request: DigitalSignatureRequest) {
  const bytes =
    request.data.kind === "text"
      ? new TextEncoder().encode(request.data.text)
      : request.data.bytes;
  const limit =
    request.data.kind === "text"
      ? digitalSignatureTextByteLimit
      : digitalSignatureFileByteLimit;
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError("The message bytes are invalid.");
  }
  if (bytes.byteLength > limit) {
    throw new RangeError(
      request.data.kind === "text"
        ? "Text input is limited to 5 MiB."
        : "File input is limited to 50 MiB.",
    );
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

function validateConfiguration(request: DigitalSignatureRequest) {
  if (!algorithms.includes(request.algorithm)) {
    throw new TypeError("The signature algorithm is invalid.");
  }
  if (!hashes.includes(request.hash)) {
    throw new TypeError("The signature hash is invalid.");
  }
  if (!curves.includes(request.curve)) {
    throw new TypeError("The ECDSA curve is invalid.");
  }
  if (
    request.algorithm === "ecdsa" &&
    curveHash[request.curve] !== request.hash
  ) {
    throw new TypeError(
      `${request.curve} signatures require ${curveHash[request.curve]}.`,
    );
  }
  if (
    request.algorithm === "ecdsa" &&
    ![
      "der",
      "ieee-p1363",
      ...(request.mode === "verify" ? ["auto"] : []),
    ].includes(request.ecdsaFormat)
  ) {
    throw new TypeError("The ECDSA signature format is invalid.");
  }
}

function purposeFor(algorithm: DigitalSignatureAlgorithm): KeyPurpose {
  return algorithm === "ecdsa"
    ? "ecdsa"
    : algorithm === "rsa-pss"
      ? "rsa-pss"
      : "rsa-pkcs1";
}

function cryptoAlgorithm(
  request: DigitalSignatureRequest,
  saltLength?: number,
): EcdsaParams | RsaPssParams | AlgorithmIdentifier {
  if (request.algorithm === "ecdsa") {
    return { name: "ECDSA", hash: request.hash };
  }
  if (request.algorithm === "rsa-pss") {
    return { name: "RSA-PSS", saltLength: saltLength! };
  }
  return { name: "RSASSA-PKCS1-v1_5" };
}

function importAlgorithm(request: DigitalSignatureRequest) {
  return request.algorithm === "ecdsa"
    ? ({ name: "ECDSA", namedCurve: request.curve } as const)
    : request.algorithm === "rsa-pss"
      ? ({ name: "RSA-PSS", hash: request.hash } as const)
      : ({ name: "RSASSA-PKCS1-v1_5", hash: request.hash } as const);
}

function encodeSignature(
  bytes: Uint8Array,
  encoding: DigitalSignatureEncoding,
) {
  if (encoding === "hex") return bytesToHex(bytes);
  const base64 = bytesToBase64(bytes);
  return encoding === "base64"
    ? base64
    : base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function decodeSignature(value: string, encoding: DigitalSignatureEncoding) {
  const normalized = value.replace(/\s/gu, "");
  if (!normalized) throw new Error("A detached signature is required.");
  let bytes: Uint8Array;
  if (encoding === "hex") {
    bytes = hexToBytes(normalized);
  } else if (encoding === "base64") {
    bytes = base64ToBytes(normalized);
  } else {
    if (!/^[A-Za-z0-9_-]+={0,2}$/u.test(normalized)) {
      throw new Error("The Base64URL signature is invalid.");
    }
    const unpadded = normalized.replace(/=+$/u, "");
    const base64 = unpadded
      .replaceAll("-", "+")
      .replaceAll("_", "/")
      .padEnd(Math.ceil(unpadded.length / 4) * 4, "=");
    bytes = base64ToBytes(base64);
  }
  if (bytes.byteLength > digitalSignatureEncodedByteLimit) {
    throw new RangeError("Signature input is limited to 16 KiB.");
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

function encodeDerLength(length: number) {
  if (length < 0x80) return Uint8Array.of(length);
  const bytes: number[] = [];
  for (let value = length; value > 0; value >>>= 8) bytes.unshift(value & 0xff);
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}

function encodeDerInteger(source: Uint8Array) {
  let offset = 0;
  while (offset < source.length - 1 && source[offset] === 0) offset += 1;
  const unsigned = source.slice(offset);
  const value = unsigned[0]! & 0x80 ? Uint8Array.of(0, ...unsigned) : unsigned;
  return Uint8Array.of(0x02, ...encodeDerLength(value.length), ...value);
}

function readDerLength(bytes: Uint8Array, offset: number) {
  const first = bytes[offset];
  if (first === undefined)
    throw new Error("The ECDSA DER signature is truncated.");
  if (first < 0x80) return { length: first, next: offset + 1 };
  const count = first & 0x7f;
  if (count === 0 || count > 2 || offset + count >= bytes.length) {
    throw new Error("The ECDSA DER length is invalid.");
  }
  if (bytes[offset + 1] === 0) {
    throw new Error("The ECDSA DER length is not minimal.");
  }
  let length = 0;
  for (let index = 0; index < count; index += 1) {
    length = length * 256 + bytes[offset + 1 + index]!;
  }
  if (length < 0x80) throw new Error("The ECDSA DER length is not minimal.");
  return { length, next: offset + 1 + count };
}

function readDerInteger(bytes: Uint8Array, offset: number, width: number) {
  if (bytes[offset] !== 0x02) {
    throw new Error("The ECDSA DER signature must contain two INTEGER values.");
  }
  const decoded = readDerLength(bytes, offset + 1);
  const end = decoded.next + decoded.length;
  if (decoded.length === 0 || end > bytes.length) {
    throw new Error("The ECDSA DER INTEGER is truncated.");
  }
  const value = bytes.slice(decoded.next, end);
  if (value[0]! & 0x80) throw new Error("ECDSA integers must be positive.");
  if (value.length > 1 && value[0] === 0 && !(value[1]! & 0x80)) {
    throw new Error("The ECDSA DER INTEGER is not minimally encoded.");
  }
  const unsigned = value[0] === 0 ? value.slice(1) : value;
  if (unsigned.length > width || unsigned.every((byte) => byte === 0)) {
    throw new Error("The ECDSA DER INTEGER is outside the curve range.");
  }
  const padded = new Uint8Array(width);
  padded.set(unsigned, width - unsigned.length);
  return { value: padded, next: end };
}

export function ecdsaP1363ToDer(
  signature: Uint8Array,
  curve: EcCurve,
): Uint8Array<ArrayBuffer> {
  const width = curveBytes[curve];
  if (signature.byteLength !== width * 2) {
    throw new Error(
      `A ${curve} IEEE P1363 signature must be ${width * 2} bytes.`,
    );
  }
  const r = encodeDerInteger(signature.slice(0, width));
  const s = encodeDerInteger(signature.slice(width));
  const length = encodeDerLength(r.length + s.length);
  return Uint8Array.of(0x30, ...length, ...r, ...s) as Uint8Array<ArrayBuffer>;
}

export function ecdsaDerToP1363(
  signature: Uint8Array,
  curve: EcCurve,
): Uint8Array<ArrayBuffer> {
  if (signature[0] !== 0x30) {
    throw new Error("The ECDSA DER signature must be a SEQUENCE.");
  }
  const sequence = readDerLength(signature, 1);
  if (sequence.next + sequence.length !== signature.length) {
    throw new Error("The ECDSA DER signature has trailing or truncated data.");
  }
  const width = curveBytes[curve];
  const r = readDerInteger(signature, sequence.next, width);
  const s = readDerInteger(signature, r.next, width);
  if (s.next !== signature.length) {
    throw new Error(
      "The ECDSA DER signature must contain exactly two integers.",
    );
  }
  return Uint8Array.of(...r.value, ...s.value) as Uint8Array<ArrayBuffer>;
}

function normalizeEcdsaForVerification(
  signature: Uint8Array<ArrayBuffer>,
  curve: EcCurve,
  format: "auto" | EcdsaSignatureFormat,
) {
  const expectedLength = curveBytes[curve] * 2;
  if (format === "ieee-p1363") {
    if (signature.byteLength !== expectedLength) {
      throw new Error(
        `A ${curve} IEEE P1363 signature must be ${expectedLength} bytes.`,
      );
    }
    return { bytes: signature, format: "ieee-p1363" as const };
  }
  if (format === "auto" && signature.byteLength === expectedLength) {
    return { bytes: signature, format: "ieee-p1363" as const };
  }
  return {
    bytes: ecdsaDerToP1363(signature, curve),
    format: "der" as const,
  };
}

function pssSaltLength(
  request: DigitalSignatureRequest,
  modulusLength?: number,
) {
  if (request.algorithm !== "rsa-pss") return undefined;
  if (!modulusLength) throw new Error("The RSA modulus length is unavailable.");
  const saltLength = request.pssSaltLength ?? hashBytes[request.hash];
  const maximum =
    Math.ceil((modulusLength - 1) / 8) - hashBytes[request.hash] - 2;
  if (!Number.isInteger(saltLength) || saltLength < 0 || saltLength > maximum) {
    throw new Error(
      `RSA-PSS salt length must be between 0 and ${maximum} bytes.`,
    );
  }
  return saltLength;
}

export function createDigitalSignatureReportJson(
  result: Omit<DigitalSignatureResult, "reportJson">,
) {
  return JSON.stringify(
    {
      mode: result.mode,
      algorithm: result.algorithm,
      hash: result.hash,
      curve: result.curve,
      pssSaltLength: result.pssSaltLength,
      dataByteLength: result.dataByteLength,
      fileName: result.fileName,
      encoding: result.encoding,
      signatureFormat: result.signatureFormat,
      verification: result.verification,
      key: result.key,
      certificate: result.certificate,
      warnings: result.warnings,
    },
    null,
    2,
  );
}

export async function executeDigitalSignatureRequest(
  request: DigitalSignatureRequest,
  dependencies: DigitalSignatureCryptoDependencies = {},
): Promise<ToolExecutionResult<DigitalSignatureResult>> {
  try {
    validateConfiguration(request);
  } catch (error) {
    return failure("INVALID_INPUT", (error as Error).message, "configuration");
  }
  let data: Uint8Array<ArrayBuffer>;
  try {
    data = requestData(request);
  } catch (error) {
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      error instanceof Error ? error.message : "The message is invalid.",
      "data",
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

  const keyResult = await importKeyMaterial(
    {
      purpose: purposeFor(request.algorithm),
      hash: request.hash,
      curve: request.curve,
      derKeyKind: request.mode === "sign" ? "private" : "public",
      source: request.key,
    },
    { subtle },
  );
  if (!keyResult.ok) {
    return failure(
      keyResult.error.code === "LIMIT_EXCEEDED"
        ? "LIMIT_EXCEEDED"
        : keyResult.error.code === "INTERNAL_ERROR"
          ? "INTERNAL_ERROR"
          : keyResult.error.code === "EMPTY_INPUT"
            ? "EMPTY_INPUT"
            : "INVALID_INPUT",
      keyResult.error.message,
      "key",
    );
  }
  if (request.mode === "sign" && !keyResult.value.privateKey) {
    return failure(
      "INVALID_INPUT",
      "Signing requires a private JWK or PKCS#8 private key.",
      "key",
    );
  }
  if (request.mode === "verify" && keyResult.value.privateKey) {
    return failure(
      "INVALID_INPUT",
      "Verification requires a public JWK or SPKI public key.",
      "key",
    );
  }

  const modulusLength = keyResult.value.report.modulusLength;
  if (
    request.mode === "sign" &&
    modulusLength !== undefined &&
    modulusLength < 2048
  ) {
    return failure(
      "INVALID_INPUT",
      "RSA keys smaller than 2048 bits cannot be used for signing.",
      "key",
    );
  }
  let saltLength: number | undefined;
  try {
    saltLength = pssSaltLength(request, modulusLength);
  } catch (error) {
    return failure("INVALID_INPUT", (error as Error).message, "pssSaltLength");
  }

  const warnings = [
    ...(request.algorithm === "rsa-pkcs1"
      ? [
          "RSASSA-PKCS1-v1_5 is provided for compatibility; prefer RSA-PSS for new designs.",
        ]
      : []),
    ...(request.mode === "verify" &&
    modulusLength !== undefined &&
    modulusLength < 2048
      ? [
          `The ${modulusLength}-bit RSA verification key is below the recommended 2048-bit minimum.`,
        ]
      : []),
  ];

  try {
    const importedAlgorithm = importAlgorithm(request);
    const publicKey = await subtle.importKey(
      "jwk",
      keyResult.value.publicKey.jwk,
      importedAlgorithm,
      false,
      ["verify"],
    );
    const operationAlgorithm = cryptoAlgorithm(request, saltLength);
    let signatureBytes: Uint8Array<ArrayBuffer>;
    let signatureFormat: EcdsaSignatureFormat | "raw";
    let verification: "valid" | "invalid";

    if (request.mode === "sign") {
      const privateKey = await subtle.importKey(
        "jwk",
        keyResult.value.privateKey!.jwk,
        importedAlgorithm,
        false,
        ["sign"],
      );
      const nativeSignature = new Uint8Array(
        await subtle.sign(operationAlgorithm, privateKey, data),
      ) as Uint8Array<ArrayBuffer>;
      const selfVerified = await subtle.verify(
        operationAlgorithm,
        publicKey,
        nativeSignature,
        data,
      );
      if (!selfVerified) {
        return failure(
          "INTERNAL_ERROR",
          "The generated signature could not be verified.",
          "verification",
        );
      }
      signatureBytes =
        request.algorithm === "ecdsa" && request.ecdsaFormat === "der"
          ? ecdsaP1363ToDer(nativeSignature, request.curve)
          : nativeSignature;
      signatureFormat =
        request.algorithm === "ecdsa" ? request.ecdsaFormat : "raw";
      verification = "valid";
    } else {
      const decoded = decodeSignature(request.signature, request.encoding);
      if (request.algorithm === "ecdsa") {
        const normalized = normalizeEcdsaForVerification(
          decoded,
          request.curve,
          request.ecdsaFormat,
        );
        signatureBytes = decoded;
        signatureFormat = normalized.format;
        verification = (await subtle.verify(
          operationAlgorithm,
          publicKey,
          normalized.bytes,
          data,
        ))
          ? "valid"
          : "invalid";
      } else {
        signatureBytes = decoded;
        signatureFormat = "raw";
        verification = (await subtle.verify(
          operationAlgorithm,
          publicKey,
          decoded,
          data,
        ))
          ? "valid"
          : "invalid";
      }
    }

    const resultWithoutJson: Omit<DigitalSignatureResult, "reportJson"> = {
      mode: request.mode,
      algorithm: request.algorithm,
      hash: request.hash,
      ...(request.algorithm === "ecdsa" ? { curve: request.curve } : {}),
      ...(saltLength === undefined ? {} : { pssSaltLength: saltLength }),
      dataByteLength: data.byteLength,
      ...(request.data.kind === "file"
        ? { fileName: request.data.fileName }
        : {}),
      encoding: request.encoding,
      signatureFormat,
      signatureText: encodeSignature(signatureBytes, request.encoding),
      signatureBytes,
      verification,
      key: {
        keyType: keyResult.value.report.keyType,
        modulusLength,
        curve: keyResult.value.report.curve,
        thumbprint: keyResult.value.report.thumbprint,
        source: request.mode === "sign" ? "private-key" : "public-key",
      },
      warnings,
    };
    return {
      ok: true,
      value: {
        ...resultWithoutJson,
        reportJson: createDigitalSignatureReportJson(resultWithoutJson),
      },
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "The signature operation failed.";
    return failure(
      error instanceof RangeError ? "LIMIT_EXCEEDED" : "INVALID_INPUT",
      message,
      request.mode === "verify" ? "signature" : "crypto",
    );
  }
}
