import type {
  EncodingStats,
  JoseClaim,
  JoseHeader,
  JoseIssue,
  JosePayload,
  JoseRecipient,
  JoseSignature,
  JoseVerificationSummary,
} from "./types";

const encoder = new TextEncoder();
const base64Alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

type JsonObject = Record<string, unknown>;

export interface JoseReport {
  kind: "jose";
  family: "jws" | "jwe";
  serialization: "compact" | "flattened-json" | "general-json";
  validStructure: boolean;
  verification: JoseVerificationSummary;
  decrypted: false;
  inspectedAt: string;
  headers: JoseHeader[];
  payload: JosePayload;
  signatures: JoseSignature[];
  recipients: JoseRecipient[];
  claims: JoseClaim[];
  issues: JoseIssue[];
  warnings: string[];
  stats: EncodingStats;
}

function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function issue(
  issues: JoseIssue[],
  severity: JoseIssue["severity"],
  code: string,
  message: string,
  path?: string,
) {
  issues.push({ severity, code, message, path });
}

function bytesToBase64Url(bytes: Uint8Array) {
  let output = "";
  for (let offset = 0; offset < bytes.length; offset += 3) {
    const first = bytes[offset] ?? 0;
    const second = bytes[offset + 1] ?? 0;
    const third = bytes[offset + 2] ?? 0;
    const value = (first << 16) | (second << 8) | third;
    output += base64Alphabet[(value >>> 18) & 63];
    output += base64Alphabet[(value >>> 12) & 63];
    if (offset + 1 < bytes.length) output += base64Alphabet[(value >>> 6) & 63];
    if (offset + 2 < bytes.length) output += base64Alphabet[value & 63];
  }
  return output.replaceAll("+", "-").replaceAll("/", "_");
}

function decodeBase64Url(value: string, path: string) {
  if (!/^[A-Za-z0-9_-]*$/.test(value) || value.length % 4 === 1) {
    throw new Error(`${path} is not valid unpadded Base64URL.`);
  }
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const padding = padded.endsWith("==") ? 2 : padded.endsWith("=") ? 1 : 0;
  const output = new Uint8Array((padded.length / 4) * 3 - padding);
  let target = 0;
  for (let offset = 0; offset < padded.length; offset += 4) {
    const chunk =
      (base64Alphabet.indexOf(padded[offset]) << 18) |
      (base64Alphabet.indexOf(padded[offset + 1]) << 12) |
      ((padded[offset + 2] === "="
        ? 0
        : base64Alphabet.indexOf(padded[offset + 2])) <<
        6) |
      (padded[offset + 3] === "="
        ? 0
        : base64Alphabet.indexOf(padded[offset + 3]));
    if (target < output.length) output[target++] = (chunk >>> 16) & 255;
    if (target < output.length) output[target++] = (chunk >>> 8) & 255;
    if (target < output.length) output[target++] = chunk & 255;
  }
  if (bytesToBase64Url(output) !== value) {
    throw new Error(`${path} contains non-canonical Base64URL padding bits.`);
  }
  return output;
}

function decodeUtf8(bytes: Uint8Array, path: string) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`${path} is not valid UTF-8.`);
  }
}

function decodeProtected(value: unknown, path: string, headers: JoseHeader[]) {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${path} must be a non-empty Base64URL string.`);
  }
  const text = decodeUtf8(decodeBase64Url(value, path), path);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`${path} does not decode to valid JSON.`);
  }
  if (!isObject(parsed))
    throw new Error(`${path} must decode to a JSON object.`);
  headers.push({ location: path, protected: true, value: parsed });
  return parsed;
}

function optionalObject(
  value: unknown,
  path: string,
  issues: JoseIssue[],
  headers: JoseHeader[],
) {
  if (value === undefined) return {};
  if (!isObject(value)) {
    issue(
      issues,
      "error",
      "INVALID_HEADER",
      "Header must be a JSON object.",
      path,
    );
    return {};
  }
  headers.push({ location: path, protected: false, value });
  return value;
}

function mergeHeaders(
  entries: { path: string; value: JsonObject }[],
  issues: JoseIssue[],
) {
  const merged: JsonObject = Object.create(null) as JsonObject;
  const origins = new Map<string, string>();
  for (const entry of entries) {
    for (const [name, value] of Object.entries(entry.value)) {
      const previous = origins.get(name);
      if (previous) {
        issue(
          issues,
          "error",
          "DUPLICATE_HEADER",
          `Header parameter “${name}” also appears in ${previous}.`,
          entry.path,
        );
      } else {
        origins.set(name, entry.path);
        merged[name] = value;
      }
    }
  }
  return merged;
}

function validateCriticalHeader(
  protectedHeader: JsonObject,
  unprotectedHeader: JsonObject,
  issues: JoseIssue[],
  path: string,
  unprotectedPath = path,
) {
  if ("crit" in unprotectedHeader) {
    issue(
      issues,
      "error",
      "UNPROTECTED_CRIT",
      "The crit parameter must be integrity protected.",
      unprotectedPath,
    );
  }
  if ("b64" in unprotectedHeader) {
    issue(
      issues,
      "error",
      "UNPROTECTED_B64",
      "The b64 parameter must be integrity protected.",
      path,
    );
  }
  if ("b64" in protectedHeader && typeof protectedHeader.b64 !== "boolean") {
    issue(
      issues,
      "error",
      "INVALID_B64_HEADER",
      "The b64 header parameter must be boolean.",
      path,
    );
  }
  if (protectedHeader.crit !== undefined) {
    if (
      !Array.isArray(protectedHeader.crit) ||
      protectedHeader.crit.length === 0 ||
      protectedHeader.crit.some((item) => typeof item !== "string")
    ) {
      issue(
        issues,
        "error",
        "INVALID_CRIT",
        "The crit parameter must be a non-empty array of strings.",
        path,
      );
    } else {
      for (const name of protectedHeader.crit) {
        if (name !== "b64") {
          issue(
            issues,
            "error",
            "UNSUPPORTED_CRITICAL_HEADER",
            `Critical header parameter “${name}” is not understood by this inspector.`,
            path,
          );
        }
      }
    }
  }
  if (
    protectedHeader.b64 === false &&
    (!Array.isArray(protectedHeader.crit) ||
      !protectedHeader.crit.includes("b64"))
  ) {
    issue(
      issues,
      "error",
      "B64_NOT_CRITICAL",
      "RFC 7797 requires b64 to be listed in crit when it is false.",
      path,
    );
  }
}

function validateAlgorithm(
  header: JsonObject,
  signatureBytes: number,
  issues: JoseIssue[],
  path: string,
) {
  if (header.kid !== undefined && typeof header.kid !== "string") {
    issue(
      issues,
      "error",
      "INVALID_KID",
      "The kid header parameter must be a string.",
      path,
    );
  }
  if (typeof header.alg !== "string" || header.alg.length === 0) {
    issue(
      issues,
      "error",
      "MISSING_ALG",
      "A non-empty alg header is required.",
      path,
    );
    return;
  }
  if (header.alg === "none") {
    if (signatureBytes !== 0) {
      issue(
        issues,
        "error",
        "NONE_WITH_SIGNATURE",
        "alg none requires an empty signature.",
        path,
      );
    } else {
      issue(
        issues,
        "warning",
        "UNSECURED_JWT",
        "alg none represents an unsecured JWS and provides no authenticity.",
        path,
      );
    }
  } else if (signatureBytes === 0) {
    issue(
      issues,
      "error",
      "EMPTY_SIGNATURE",
      "A signed JWS must contain a signature value.",
      path,
    );
  }
}

function payloadFromBytes(bytes?: Uint8Array): JosePayload {
  if (!bytes) return { kind: "detached" };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return {
      kind: "binary",
      byteLength: bytes.byteLength,
      hexPreview: Array.from(bytes.slice(0, 32))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(" "),
    };
  }
  try {
    return {
      kind: "json",
      json: JSON.parse(text),
      byteLength: bytes.byteLength,
    };
  } catch {
    return { kind: "text", text, byteLength: bytes.byteLength };
  }
}

function analyzeClaims(
  payload: JosePayload,
  referenceTimeSeconds: number,
  issues: JoseIssue[],
) {
  if (!isObject(payload.json)) return [];
  const claims: JoseClaim[] = [];
  const object = payload.json;
  for (const name of ["iss", "sub", "aud", "jti"] as const) {
    if (!(name in object)) continue;
    const value = object[name];
    const valid =
      name === "aud"
        ? typeof value === "string" ||
          (Array.isArray(value) &&
            value.every((item) => typeof item === "string"))
        : typeof value === "string";
    if (!valid) {
      issue(
        issues,
        "error",
        "INVALID_CLAIM_TYPE",
        `${name} has an invalid JWT claim type.`,
        `payload.${name}`,
      );
    }
    claims.push({ name, value });
  }
  for (const name of ["exp", "nbf", "iat"] as const) {
    if (!(name in object)) continue;
    const value = object[name];
    const claim: JoseClaim = { name, value };
    if (typeof value !== "number" || !Number.isFinite(value)) {
      issue(
        issues,
        "error",
        "INVALID_NUMERIC_DATE",
        `${name} must be a finite NumericDate value.`,
        `payload.${name}`,
      );
      claims.push(claim);
      continue;
    }
    try {
      claim.isoTime = new Date(value * 1000).toISOString();
    } catch {
      issue(
        issues,
        "error",
        "INVALID_NUMERIC_DATE",
        `${name} is outside the supported date range.`,
        `payload.${name}`,
      );
      claims.push(claim);
      continue;
    }
    claim.status = "current";
    if (name === "exp" && value <= referenceTimeSeconds) {
      claim.status = "expired";
      issue(
        issues,
        "warning",
        "TOKEN_EXPIRED",
        "The exp claim is in the past.",
        "payload.exp",
      );
    } else if (name === "nbf" && value > referenceTimeSeconds) {
      claim.status = "not-yet-valid";
      issue(
        issues,
        "warning",
        "TOKEN_NOT_ACTIVE",
        "The nbf claim is in the future.",
        "payload.nbf",
      );
    } else if (name === "iat" && value > referenceTimeSeconds) {
      claim.status = "future";
      issue(
        issues,
        "warning",
        "FUTURE_ISSUED_AT",
        "The iat claim is in the future.",
        "payload.iat",
      );
    }
    claims.push(claim);
  }
  return claims;
}

function finish(
  report: Omit<
    JoseReport,
    | "kind"
    | "validStructure"
    | "verification"
    | "decrypted"
    | "inspectedAt"
    | "warnings"
    | "stats"
  >,
  source: string,
  referenceTimeSeconds: number,
): JoseReport {
  const claims = analyzeClaims(
    report.payload,
    referenceTimeSeconds,
    report.issues,
  );
  const partial = {
    kind: "jose" as const,
    ...report,
    claims,
    validStructure: !report.issues.some((item) => item.severity === "error"),
    verification: {
      status: "not-requested" as const,
      attempted: 0 as const,
      valid: 0 as const,
      invalid: 0 as const,
      unresolved: 0 as const,
    },
    decrypted: false as const,
    inspectedAt: new Date(referenceTimeSeconds * 1000).toISOString(),
    warnings: report.issues
      .filter((item) => item.severity === "warning")
      .map((item) => item.message),
  };
  return {
    ...partial,
    stats: {
      inputBytes: encoder.encode(source).byteLength,
      outputBytes: encoder.encode(JSON.stringify(partial)).byteLength,
    },
  };
}

function inspectCompact(source: string, referenceTimeSeconds: number) {
  const parts = source.split(".");
  const issues: JoseIssue[] = [];
  const headers: JoseHeader[] = [];
  if (parts.length === 3) {
    const protectedHeader = decodeProtected(parts[0], "protected", headers);
    validateCriticalHeader(protectedHeader, {}, issues, "protected");
    const b64 = protectedHeader.b64 !== false;
    const payloadBytes =
      parts[1].length === 0
        ? undefined
        : b64
          ? decodeBase64Url(parts[1], "payload")
          : encoder.encode(parts[1]);
    if (!payloadBytes) {
      issue(
        issues,
        "info",
        "DETACHED_PAYLOAD",
        "The JWS uses a detached payload that was not supplied.",
        "payload",
      );
    }
    const signature = decodeBase64Url(parts[2], "signature");
    validateAlgorithm(
      protectedHeader,
      signature.byteLength,
      issues,
      "protected",
    );
    return finish(
      {
        family: "jws",
        serialization: "compact",
        headers,
        payload: payloadFromBytes(payloadBytes),
        signatures: [
          {
            index: 0,
            signatureBytes: signature.byteLength,
            empty: signature.byteLength === 0,
            algorithm:
              typeof protectedHeader.alg === "string"
                ? protectedHeader.alg
                : undefined,
            keyId:
              typeof protectedHeader.kid === "string"
                ? protectedHeader.kid
                : undefined,
            verification: { status: "not-requested" },
          },
        ],
        recipients: [],
        claims: [],
        issues,
      },
      source,
      referenceTimeSeconds,
    );
  }
  if (parts.length !== 5) {
    throw new Error(
      "Compact JOSE input must contain exactly 3 JWS parts or 5 JWE parts.",
    );
  }
  const protectedHeader = decodeProtected(parts[0], "protected", headers);
  const encryptedKey = decodeBase64Url(parts[1], "encrypted_key");
  const iv = decodeBase64Url(parts[2], "iv");
  const ciphertext = decodeBase64Url(parts[3], "ciphertext");
  const tag = decodeBase64Url(parts[4], "tag");
  if (typeof protectedHeader.alg !== "string" || !protectedHeader.alg)
    issue(
      issues,
      "error",
      "MISSING_ALG",
      "A non-empty alg header is required.",
      "protected",
    );
  if (typeof protectedHeader.enc !== "string" || !protectedHeader.enc)
    issue(
      issues,
      "error",
      "MISSING_ENC",
      "A non-empty enc header is required.",
      "protected",
    );
  if (iv.byteLength === 0)
    issue(
      issues,
      "error",
      "EMPTY_IV",
      "JWE initialization vector is empty.",
      "iv",
    );
  if (tag.byteLength === 0)
    issue(
      issues,
      "error",
      "EMPTY_TAG",
      "JWE authentication tag is empty.",
      "tag",
    );
  return finish(
    {
      family: "jwe",
      serialization: "compact",
      headers,
      payload: { kind: "encrypted", byteLength: ciphertext.byteLength },
      signatures: [],
      recipients: [{ index: 0, encryptedKeyBytes: encryptedKey.byteLength }],
      claims: [],
      issues: [
        ...issues,
        {
          severity: "info",
          code: "ENCRYPTED_CONTENT",
          message:
            "Ciphertext was not decrypted; only its structure and size were inspected.",
          path: "ciphertext",
        },
      ],
    },
    source,
    referenceTimeSeconds,
  );
}

function inspectJsonJws(
  object: JsonObject,
  source: string,
  referenceTimeSeconds: number,
) {
  const issues: JoseIssue[] = [];
  const headers: JoseHeader[] = [];
  const general = "signatures" in object;
  if (
    general &&
    ("signature" in object || "header" in object || "protected" in object)
  ) {
    throw new Error(
      "JWS JSON input cannot mix general and flattened serialization members.",
    );
  }
  const rawSignatures = general
    ? Array.isArray(object.signatures)
      ? object.signatures
      : []
    : [object];
  if (
    rawSignatures.length === 0 ||
    rawSignatures.some((item) => !isObject(item))
  ) {
    throw new Error(
      "JWS JSON input must contain at least one signature object.",
    );
  }

  const signatures: JoseSignature[] = [];
  const b64Values: boolean[] = [];
  for (const [index, raw] of (rawSignatures as JsonObject[]).entries()) {
    const prefix = general ? `signatures[${index}]` : "signature";
    const protectedHeader =
      raw.protected === undefined
        ? {}
        : decodeProtected(raw.protected, `${prefix}.protected`, headers);
    const unprotectedHeader = optionalObject(
      raw.header,
      `${prefix}.header`,
      issues,
      headers,
    );
    validateCriticalHeader(
      protectedHeader,
      unprotectedHeader,
      issues,
      `${prefix}.protected`,
      `${prefix}.header`,
    );
    const merged = mergeHeaders(
      [
        { path: `${prefix}.protected`, value: protectedHeader },
        { path: `${prefix}.header`, value: unprotectedHeader },
      ],
      issues,
    );
    if (typeof raw.signature !== "string") {
      issue(
        issues,
        "error",
        "MISSING_SIGNATURE",
        "signature must be a Base64URL string.",
        `${prefix}.signature`,
      );
    }
    const signature = decodeBase64Url(
      typeof raw.signature === "string" ? raw.signature : "",
      `${prefix}.signature`,
    );
    validateAlgorithm(
      merged,
      signature.byteLength,
      issues,
      `${prefix}.protected`,
    );
    b64Values.push(protectedHeader.b64 !== false);
    signatures.push({
      index,
      signatureBytes: signature.byteLength,
      empty: signature.byteLength === 0,
      algorithm: typeof merged.alg === "string" ? merged.alg : undefined,
      keyId: typeof merged.kid === "string" ? merged.kid : undefined,
      verification: { status: "not-requested" },
    });
  }
  if (new Set(b64Values).size > 1) {
    issue(
      issues,
      "error",
      "INCONSISTENT_B64",
      "All signatures over one payload must use the same b64 value.",
      "signatures",
    );
  }
  let payloadBytes: Uint8Array | undefined;
  if (object.payload === undefined) {
    issue(
      issues,
      "info",
      "DETACHED_PAYLOAD",
      "The JWS payload is detached.",
      "payload",
    );
  } else if (typeof object.payload !== "string") {
    issue(
      issues,
      "error",
      "INVALID_PAYLOAD",
      "payload must be a string.",
      "payload",
    );
  } else {
    payloadBytes =
      b64Values[0] === false
        ? encoder.encode(object.payload)
        : decodeBase64Url(object.payload, "payload");
  }
  return finish(
    {
      family: "jws",
      serialization: general ? "general-json" : "flattened-json",
      headers,
      payload: payloadFromBytes(payloadBytes),
      signatures,
      recipients: [],
      claims: [],
      issues,
    },
    source,
    referenceTimeSeconds,
  );
}

function requiredBase64Member(
  object: JsonObject,
  name: string,
  issues: JoseIssue[],
) {
  if (typeof object[name] !== "string") {
    issue(
      issues,
      "error",
      "MISSING_MEMBER",
      `${name} must be a Base64URL string.`,
      name,
    );
    return new Uint8Array();
  }
  return decodeBase64Url(object[name], name);
}

function inspectJsonJwe(
  object: JsonObject,
  source: string,
  referenceTimeSeconds: number,
) {
  const issues: JoseIssue[] = [];
  const headers: JoseHeader[] = [];
  const general = "recipients" in object;
  if (general && ("header" in object || "encrypted_key" in object)) {
    throw new Error(
      "JWE JSON input cannot mix general and flattened recipient members.",
    );
  }
  const protectedHeader =
    object.protected === undefined
      ? {}
      : decodeProtected(object.protected, "protected", headers);
  const sharedHeader = optionalObject(
    object.unprotected,
    "unprotected",
    issues,
    headers,
  );
  const rawRecipients = general
    ? Array.isArray(object.recipients)
      ? object.recipients
      : []
    : [object];
  if (
    rawRecipients.length === 0 ||
    rawRecipients.some((item) => !isObject(item))
  ) {
    throw new Error(
      "JWE JSON input must contain at least one recipient object.",
    );
  }
  const recipients: JoseRecipient[] = [];
  for (const [index, raw] of (rawRecipients as JsonObject[]).entries()) {
    const prefix = general ? `recipients[${index}]` : "recipient";
    const recipientHeader = optionalObject(
      raw.header,
      `${prefix}.header`,
      issues,
      headers,
    );
    const merged = mergeHeaders(
      [
        { path: "protected", value: protectedHeader },
        { path: "unprotected", value: sharedHeader },
        { path: `${prefix}.header`, value: recipientHeader },
      ],
      issues,
    );
    if (typeof merged.alg !== "string" || !merged.alg)
      issue(
        issues,
        "error",
        "MISSING_ALG",
        "A non-empty alg header is required.",
        prefix,
      );
    if (typeof merged.enc !== "string" || !merged.enc)
      issue(
        issues,
        "error",
        "MISSING_ENC",
        "A non-empty enc header is required.",
        prefix,
      );
    if (typeof raw.encrypted_key !== "string") {
      issue(
        issues,
        "error",
        "MISSING_ENCRYPTED_KEY",
        "encrypted_key must be a Base64URL string, which may be empty for direct key use.",
        `${prefix}.encrypted_key`,
      );
    }
    const encryptedKey = decodeBase64Url(
      typeof raw.encrypted_key === "string" ? raw.encrypted_key : "",
      `${prefix}.encrypted_key`,
    );
    recipients.push({ index, encryptedKeyBytes: encryptedKey.byteLength });
  }
  if (object.aad !== undefined) requiredBase64Member(object, "aad", issues);
  const iv = requiredBase64Member(object, "iv", issues);
  const ciphertext = requiredBase64Member(object, "ciphertext", issues);
  const tag = requiredBase64Member(object, "tag", issues);
  if (iv.byteLength === 0)
    issue(
      issues,
      "error",
      "EMPTY_IV",
      "JWE initialization vector is empty.",
      "iv",
    );
  if (tag.byteLength === 0)
    issue(
      issues,
      "error",
      "EMPTY_TAG",
      "JWE authentication tag is empty.",
      "tag",
    );
  issue(
    issues,
    "info",
    "ENCRYPTED_CONTENT",
    "Ciphertext was not decrypted; only its structure and size were inspected.",
    "ciphertext",
  );
  return finish(
    {
      family: "jwe",
      serialization: general ? "general-json" : "flattened-json",
      headers,
      payload: { kind: "encrypted", byteLength: ciphertext.byteLength },
      signatures: [],
      recipients,
      claims: [],
      issues,
    },
    source,
    referenceTimeSeconds,
  );
}

export function inspectJose(source: string, referenceTimeSeconds: number) {
  if (!Number.isFinite(referenceTimeSeconds)) {
    throw new Error(
      "A finite reference time is required for claim inspection.",
    );
  }
  const trimmed = source.trim();
  if (!trimmed.startsWith("{"))
    return inspectCompact(trimmed, referenceTimeSeconds);
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error("JOSE JSON serialization is not valid JSON.");
  }
  if (!isObject(parsed))
    throw new Error("JOSE JSON serialization must be an object.");
  const jwsCue = "signature" in parsed || "signatures" in parsed;
  const jweCue =
    "ciphertext" in parsed ||
    "encrypted_key" in parsed ||
    "recipients" in parsed;
  if (jwsCue === jweCue) {
    throw new Error(
      "JOSE JSON input must unambiguously describe either JWS or JWE.",
    );
  }
  return jwsCue
    ? inspectJsonJws(parsed, source, referenceTimeSeconds)
    : inspectJsonJwe(parsed, source, referenceTimeSeconds);
}

export interface PreparedJwsSignature {
  index: number;
  algorithm?: string;
  keyId?: string;
  signature: Uint8Array<ArrayBuffer>;
  signingInput: Uint8Array<ArrayBuffer>;
}

const nonBlockingVerificationIssueCodes = new Set([
  "INVALID_CLAIM_TYPE",
  "INVALID_NUMERIC_DATE",
]);

export function hasJwsVerificationBlockingIssues(report: JoseReport) {
  return report.issues.some(
    (item) =>
      item.severity === "error" &&
      !nonBlockingVerificationIssueCodes.has(item.code),
  );
}

function joinBytes(
  prefix: Uint8Array,
  payload: Uint8Array,
): Uint8Array<ArrayBuffer> {
  const output = new Uint8Array(prefix.byteLength + payload.byteLength);
  output.set(prefix, 0);
  output.set(payload, prefix.byteLength);
  return output as Uint8Array<ArrayBuffer>;
}

function verificationPayload(
  encodedPayload: string | undefined,
  b64: boolean,
  detached: boolean,
  detachedPayload?: Uint8Array<ArrayBuffer>,
) {
  if (detached) {
    if (detachedPayload === undefined) {
      throw new Error("A detached payload is required for verification.");
    }
    return b64
      ? encoder.encode(bytesToBase64Url(detachedPayload))
      : detachedPayload;
  }
  return encoder.encode(encodedPayload);
}

function preparedSignature(
  index: number,
  protectedValue: string,
  protectedHeader: JsonObject,
  unprotectedHeader: JsonObject,
  signatureValue: string,
  payloadValue: string | undefined,
  detached: boolean,
  detachedPayload?: Uint8Array<ArrayBuffer>,
): PreparedJwsSignature {
  const header = { ...protectedHeader, ...unprotectedHeader };
  const b64 = protectedHeader.b64 !== false;
  const payload = verificationPayload(
    payloadValue,
    b64,
    detached,
    detachedPayload,
  );
  return {
    index,
    algorithm: typeof header.alg === "string" ? header.alg : undefined,
    keyId: typeof header.kid === "string" ? header.kid : undefined,
    signature: decodeBase64Url(
      signatureValue,
      index === 0 ? "signature" : `signatures[${index}].signature`,
    ) as Uint8Array<ArrayBuffer>,
    signingInput: joinBytes(encoder.encode(`${protectedValue}.`), payload),
  };
}

/**
 * Reconstructs the exact RFC 7515 signing inputs after the public inspector has
 * accepted the structure. Key material is deliberately handled elsewhere.
 */
export function prepareJwsVerification(
  source: string,
  referenceTimeSeconds: number,
  detachedPayload?: Uint8Array<ArrayBuffer>,
) {
  const report = inspectJose(source, referenceTimeSeconds);
  if (report.family !== "jws") {
    return { report, signatures: [] as PreparedJwsSignature[] };
  }
  if (hasJwsVerificationBlockingIssues(report)) {
    return { report, signatures: [] as PreparedJwsSignature[] };
  }

  const trimmed = source.trim();
  if (!trimmed.startsWith("{")) {
    const parts = trimmed.split(".");
    const protectedHeader = decodeProtected(parts[0]!, "protected", []);
    return {
      report,
      signatures: [
        preparedSignature(
          0,
          parts[0]!,
          protectedHeader,
          {},
          parts[2]!,
          parts[1],
          parts[1]!.length === 0,
          detachedPayload,
        ),
      ],
    };
  }

  const object = JSON.parse(trimmed) as JsonObject;
  const general = Array.isArray(object.signatures);
  const rawSignatures = (
    general ? object.signatures : [object]
  ) as JsonObject[];
  const payloadValue =
    typeof object.payload === "string" ? object.payload : undefined;
  return {
    report,
    signatures: rawSignatures.map((raw, index) => {
      const protectedValue =
        typeof raw.protected === "string" ? raw.protected : "";
      const protectedHeader = protectedValue
        ? decodeProtected(protectedValue, `signatures[${index}].protected`, [])
        : {};
      const unprotectedHeader = isObject(raw.header) ? raw.header : {};
      return preparedSignature(
        index,
        protectedValue,
        protectedHeader,
        unprotectedHeader,
        raw.signature as string,
        payloadValue,
        object.payload === undefined,
        detachedPayload,
      );
    }),
  };
}
