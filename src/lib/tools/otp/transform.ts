import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  OtpAlgorithm,
  OtpConfig,
  OtpCryptoDependencies,
  OtpDigits,
  OtpGenerationResult,
  OtpUriParseResult,
  OtpVerificationResult,
} from "./types";

const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const maxSecretBytes = 128;
const maxUint64 = (1n << 64n) - 1n;
const knownUriParameters = new Set([
  "secret",
  "issuer",
  "algorithm",
  "digits",
  "period",
  "counter",
]);

function failure<T>(
  code: "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<T> {
  return { ok: false, error: { code, message, path } };
}

function normalizeAlgorithm(value: string): OtpAlgorithm | null {
  switch (value.toUpperCase().replaceAll("-", "")) {
    case "SHA1":
      return "SHA-1";
    case "SHA256":
      return "SHA-256";
    case "SHA512":
      return "SHA-512";
    default:
      return null;
  }
}

function parseDigits(value: string): OtpDigits | null {
  return value === "6" ? 6 : value === "8" ? 8 : null;
}

function parseCounter(value: string) {
  if (!/^(0|[1-9]\d*)$/u.test(value)) return null;
  try {
    const parsed = BigInt(value);
    return parsed <= maxUint64 ? parsed : null;
  } catch {
    return null;
  }
}

function validatePeriod(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= 300;
}

function validateLabel(value: string, path: string) {
  const normalized = value.trim();
  if (normalized.length > 128) {
    return failure<string>(
      "LIMIT_EXCEEDED",
      `${path} is limited to 128 characters.`,
      path,
    );
  }
  return { ok: true, value: normalized } as const;
}

export function decodeBase32(
  value: string,
): ToolExecutionResult<Uint8Array<ArrayBuffer>> {
  const compact = value.replace(/\s/gu, "").toUpperCase();
  if (!compact) {
    return failure("INVALID_INPUT", "A Base32 secret is required.", "secret");
  }
  if (!/^[A-Z2-7]*={0,6}$/u.test(compact)) {
    return failure("INVALID_INPUT", "The Base32 secret is invalid.", "secret");
  }

  const unpadded = compact.replace(/=+$/u, "");
  const padding = compact.length - unpadded.length;
  const remainder = unpadded.length % 8;
  const validRemainders = new Set([0, 2, 4, 5, 7]);
  const requiredPadding =
    remainder === 0
      ? 0
      : remainder === 2
        ? 6
        : remainder === 4
          ? 4
          : remainder === 5
            ? 3
            : 1;
  if (
    !validRemainders.has(remainder) ||
    (padding > 0 && (compact.length % 8 !== 0 || padding !== requiredPadding))
  ) {
    return failure("INVALID_INPUT", "The Base32 padding is invalid.", "secret");
  }

  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const character of unpadded) {
    buffer = (buffer << 5) | base32Alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >>> bits) & 0xff);
      buffer &= (1 << bits) - 1;
    }
  }
  if (bits > 0 && buffer !== 0) {
    return failure(
      "INVALID_INPUT",
      "The Base32 trailing bits are invalid.",
      "secret",
    );
  }
  if (bytes.length === 0) {
    return failure("INVALID_INPUT", "A Base32 secret is required.", "secret");
  }
  if (bytes.length > maxSecretBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      "The decoded secret is limited to 128 bytes.",
      "secret",
    );
  }
  return { ok: true, value: Uint8Array.from(bytes) };
}

export function encodeBase32(bytes: Uint8Array) {
  let output = "";
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      output += base32Alphabet[(buffer >>> bits) & 31];
      buffer &= (1 << bits) - 1;
    }
  }
  if (bits > 0) output += base32Alphabet[(buffer << (5 - bits)) & 31];
  return output;
}

function resolveSubtle(dependencies: OtpCryptoDependencies) {
  return dependencies.subtle === undefined
    ? globalThis.crypto?.subtle
    : dependencies.subtle;
}

function counterBytes(counter: bigint) {
  const bytes = new Uint8Array(8);
  let remaining = counter;
  for (let index = 7; index >= 0; index -= 1) {
    bytes[index] = Number(remaining & 0xffn);
    remaining >>= 8n;
  }
  return bytes;
}

async function codeForCounter(
  secret: Uint8Array<ArrayBuffer>,
  algorithm: OtpAlgorithm,
  digits: OtpDigits,
  counter: bigint,
  subtle: SubtleCrypto,
) {
  const key = await subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: algorithm },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await subtle.sign("HMAC", key, counterBytes(counter)),
  );
  const offset = signature.at(-1)! & 0x0f;
  const binary =
    ((signature[offset]! & 0x7f) << 24) |
    (signature[offset + 1]! << 16) |
    (signature[offset + 2]! << 8) |
    signature[offset + 3]!;
  return String(binary % 10 ** digits).padStart(digits, "0");
}

function validateConfig(config: OtpConfig) {
  if (config.mode !== "totp" && config.mode !== "hotp") {
    return failure<Uint8Array<ArrayBuffer>>(
      "INVALID_INPUT",
      "The OTP mode must be TOTP or HOTP.",
      "mode",
    );
  }
  const secret = decodeBase32(config.secret);
  if (!secret.ok) return secret;
  if (!["SHA-1", "SHA-256", "SHA-512"].includes(config.algorithm)) {
    return failure<Uint8Array<ArrayBuffer>>(
      "INVALID_INPUT",
      "The OTP algorithm is unsupported.",
      "algorithm",
    );
  }
  if (config.digits !== 6 && config.digits !== 8) {
    return failure<Uint8Array<ArrayBuffer>>(
      "INVALID_INPUT",
      "OTP codes must use 6 or 8 digits.",
      "digits",
    );
  }
  if (config.mode === "totp" && !validatePeriod(config.period)) {
    return failure<Uint8Array<ArrayBuffer>>(
      "INVALID_INPUT",
      "The TOTP period must be an integer from 1 to 300 seconds.",
      "period",
    );
  }
  if (config.mode === "hotp" && parseCounter(config.counter) === null) {
    return failure<Uint8Array<ArrayBuffer>>(
      "INVALID_INPUT",
      "The HOTP counter must be an unsigned 64-bit integer.",
      "counter",
    );
  }
  return secret;
}

export async function generateOtp(
  config: OtpConfig,
  now = Date.now(),
  dependencies: OtpCryptoDependencies = {},
): Promise<ToolExecutionResult<OtpGenerationResult>> {
  const secret = validateConfig(config);
  if (!secret.ok) return secret;
  if (!Number.isFinite(now) || now < 0) {
    return failure("INVALID_INPUT", "The current time is invalid.", "time");
  }
  const subtle = resolveSubtle(dependencies);
  if (!subtle) {
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  }

  const counter =
    config.mode === "totp"
      ? BigInt(Math.floor(now / 1000 / config.period))
      : parseCounter(config.counter)!;
  if (counter > maxUint64) {
    return failure(
      "LIMIT_EXCEEDED",
      "The OTP counter exceeds the unsigned 64-bit range.",
      "counter",
    );
  }
  try {
    const code = await codeForCounter(
      secret.value,
      config.algorithm,
      config.digits,
      counter,
      subtle,
    );
    const validFrom =
      config.mode === "totp" ? Number(counter) * config.period * 1000 : null;
    return {
      ok: true,
      value: {
        code,
        counter: counter.toString(),
        validFrom,
        validUntil:
          validFrom === null ? null : validFrom + config.period * 1000,
      },
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "Web Crypto could not calculate the OTP code.",
      "crypto",
    );
  }
}

function equalCode(left: string, right: string) {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |=
      (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

export async function verifyOtp(
  config: OtpConfig,
  code: string,
  window: number,
  now = Date.now(),
  dependencies: OtpCryptoDependencies = {},
): Promise<ToolExecutionResult<OtpVerificationResult>> {
  const secret = validateConfig(config);
  if (!secret.ok) return secret;
  if (!Number.isFinite(now) || now < 0) {
    return failure("INVALID_INPUT", "The current time is invalid.", "time");
  }
  if (!new RegExp(`^\\d{${config.digits}}$`, "u").test(code)) {
    return failure(
      "INVALID_INPUT",
      `Enter exactly ${config.digits} digits.`,
      "code",
    );
  }
  const maxWindow = config.mode === "totp" ? 2 : 10;
  if (!Number.isInteger(window) || window < 0 || window > maxWindow) {
    return failure(
      "INVALID_INPUT",
      `The verification window must be from 0 to ${maxWindow}.`,
      "window",
    );
  }
  const subtle = resolveSubtle(dependencies);
  if (!subtle) {
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  }

  const baseCounter =
    config.mode === "totp"
      ? BigInt(Math.floor(now / 1000 / config.period))
      : parseCounter(config.counter)!;
  const offsets =
    config.mode === "totp"
      ? Array.from({ length: window * 2 + 1 }, (_, index) => index - window)
      : Array.from({ length: window + 1 }, (_, index) => index);
  let matchedCounter: bigint | null = null;
  let matchedOffset: number | null = null;
  try {
    for (const offset of offsets) {
      const candidate = baseCounter + BigInt(offset);
      if (candidate < 0n || candidate > maxUint64) continue;
      const expected = await codeForCounter(
        secret.value,
        config.algorithm,
        config.digits,
        candidate,
        subtle,
      );
      if (equalCode(code, expected) && matchedCounter === null) {
        matchedCounter = candidate;
        matchedOffset = offset;
      }
    }
    return {
      ok: true,
      value: {
        matches: matchedCounter !== null,
        matchedCounter: matchedCounter?.toString() ?? null,
        offset: matchedOffset,
      },
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "Web Crypto could not verify the OTP code.",
      "crypto",
    );
  }
}

export function generateOtpSecret(
  algorithm: OtpAlgorithm,
  dependencies: OtpCryptoDependencies = {},
): ToolExecutionResult<string> {
  const lengths: Record<OtpAlgorithm, number> = {
    "SHA-1": 20,
    "SHA-256": 32,
    "SHA-512": 64,
  };
  const length = lengths[algorithm];
  if (!length) {
    return failure(
      "INVALID_INPUT",
      "The OTP algorithm is unsupported.",
      "algorithm",
    );
  }
  const getRandomValues =
    dependencies.getRandomValues === undefined
      ? globalThis.crypto?.getRandomValues.bind(globalThis.crypto)
      : dependencies.getRandomValues;
  if (!getRandomValues) {
    return failure(
      "INTERNAL_ERROR",
      "Browser secure randomness is unavailable.",
      "crypto",
    );
  }
  try {
    return {
      ok: true,
      value: encodeBase32(getRandomValues(new Uint8Array(length))),
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "Browser secure randomness is unavailable.",
      "crypto",
    );
  }
}

function duplicateParameter(parameters: URLSearchParams) {
  return [...knownUriParameters].find(
    (parameter) => parameters.getAll(parameter).length > 1,
  );
}

export function parseOtpAuthUri(
  value: string,
): ToolExecutionResult<OtpUriParseResult> {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return failure("INVALID_INPUT", "The otpauth URI is invalid.", "uri");
  }
  if (url.protocol !== "otpauth:") {
    return failure("INVALID_INPUT", "The URI scheme must be otpauth.", "uri");
  }
  const mode = url.hostname.toLowerCase();
  if (mode !== "totp" && mode !== "hotp") {
    return failure(
      "INVALID_INPUT",
      "The OTP type must be totp or hotp.",
      "mode",
    );
  }
  const duplicate = duplicateParameter(url.searchParams);
  if (duplicate) {
    return failure(
      "INVALID_INPUT",
      `The ${duplicate} parameter must not be repeated.`,
      duplicate,
    );
  }

  let label: string;
  try {
    label = decodeURIComponent(url.pathname.replace(/^\//u, "")).trim();
  } catch {
    return failure("INVALID_INPUT", "The OTP label is invalid.", "account");
  }
  if (!label) {
    return failure("INVALID_INPUT", "An account label is required.", "account");
  }
  const colon = label.indexOf(":");
  const labelIssuer = colon >= 0 ? label.slice(0, colon).trim() : "";
  const account = (colon >= 0 ? label.slice(colon + 1) : label).trim();
  const accountResult = validateLabel(account, "account");
  if (!accountResult.ok || !accountResult.value) {
    return accountResult.ok
      ? failure("INVALID_INPUT", "An account label is required.", "account")
      : accountResult;
  }
  const queryIssuer = url.searchParams.get("issuer")?.trim() ?? "";
  const issuerResult = validateLabel(queryIssuer || labelIssuer, "issuer");
  if (!issuerResult.ok) return issuerResult;

  const secret = url.searchParams.get("secret") ?? "";
  const decodedSecret = decodeBase32(secret);
  if (!decodedSecret.ok) return decodedSecret;
  const normalizedSecret = encodeBase32(decodedSecret.value);
  const algorithmValue = url.searchParams.get("algorithm") ?? "SHA1";
  const algorithm = normalizeAlgorithm(algorithmValue);
  if (!algorithm) {
    return failure(
      "INVALID_INPUT",
      "The OTP algorithm is unsupported.",
      "algorithm",
    );
  }
  const digitsValue = url.searchParams.get("digits") ?? "6";
  const digits = parseDigits(digitsValue);
  if (!digits) {
    return failure(
      "INVALID_INPUT",
      "OTP codes must use 6 or 8 digits.",
      "digits",
    );
  }

  const periodValue = url.searchParams.get("period") ?? "30";
  const period = Number(periodValue);
  if (mode === "totp" && !validatePeriod(period)) {
    return failure(
      "INVALID_INPUT",
      "The TOTP period must be an integer from 1 to 300 seconds.",
      "period",
    );
  }
  const counterValue = url.searchParams.get("counter");
  if (
    mode === "hotp" &&
    (counterValue === null || parseCounter(counterValue) === null)
  ) {
    return failure(
      "INVALID_INPUT",
      "HOTP requires an unsigned 64-bit counter.",
      "counter",
    );
  }
  if (mode === "totp" && counterValue !== null) {
    return failure(
      "INVALID_INPUT",
      "TOTP does not use a counter parameter.",
      "counter",
    );
  }

  const warnings: string[] = [];
  if (queryIssuer && labelIssuer && queryIssuer !== labelIssuer) {
    warnings.push(
      "The label issuer differs from the issuer parameter; the parameter was used.",
    );
  }
  const unknown = [...new Set(url.searchParams.keys())].filter(
    (parameter) => !knownUriParameters.has(parameter),
  );
  if (unknown.length > 0) {
    warnings.push(
      `Unsupported parameters were ignored: ${unknown.join(", ")}.`,
    );
  }
  return {
    ok: true,
    value: {
      config: {
        mode,
        secret: normalizedSecret,
        algorithm,
        digits,
        issuer: issuerResult.value,
        account: accountResult.value,
        period: mode === "totp" ? period : 30,
        counter: mode === "hotp" ? counterValue! : "0",
      },
      warnings,
    },
  };
}

export function buildOtpAuthUri(
  config: OtpConfig,
): ToolExecutionResult<string> {
  const validated = validateConfig(config);
  if (!validated.ok) return validated;
  const account = validateLabel(config.account, "account");
  if (!account.ok) return account;
  if (!account.value) {
    return failure("INVALID_INPUT", "An account label is required.", "account");
  }
  const issuer = validateLabel(config.issuer, "issuer");
  if (!issuer.ok) return issuer;

  const label = issuer.value
    ? `${issuer.value}:${account.value}`
    : account.value;
  const parameters = new URLSearchParams({
    secret: encodeBase32(validated.value),
    algorithm: config.algorithm.replaceAll("-", ""),
    digits: String(config.digits),
  });
  if (issuer.value) parameters.set("issuer", issuer.value);
  if (config.mode === "totp") parameters.set("period", String(config.period));
  else parameters.set("counter", parseCounter(config.counter)!.toString());
  return {
    ok: true,
    value: `otpauth://${config.mode}/${encodeURIComponent(label)}?${parameters.toString()}`,
  };
}
