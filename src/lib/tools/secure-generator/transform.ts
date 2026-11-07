import type { ToolExecutionResult } from "@/lib/tools/types";
import { effLongWordlist } from "./eff-long-wordlist";
import type {
  PassphraseSeparator,
  SecureCharacterOptions,
  SecureGeneratorDependencies,
  SecureGeneratorRequest,
  SecureGeneratorResult,
} from "./types";

export const secureGeneratorCountLimit = 100;
export const secureGeneratorOutputByteLimit = 128 * 1024;
export const passphraseMinimumWordCount = 4;
export const passphraseRecommendedWordCount = 6;
export const passphraseMaximumWordCount = 12;
export const passphraseWordlistSize = 7_776;

const lowercaseCharacters = "abcdefghijklmnopqrstuvwxyz";
const uppercaseCharacters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const numberCharacters = "0123456789";
const symbolCharacters = "!@#$%^&*()-_=+[]{};:,.?";
const ambiguousCharacters = new Set("O0Il1|");
const nanoidAlphabet =
  "_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ulidAlphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const maximumUlidTimestamp = 2 ** 48 - 1;
const passphraseSeparators = {
  space: " ",
  hyphen: "-",
  underscore: "_",
  period: ".",
} as const satisfies Record<PassphraseSeparator, string>;
const longestPassphraseWord = effLongWordlist.reduce(
  (maximum, word) => Math.max(maximum, word.length),
  0,
);

export function calculatePassphraseEntropy(wordCount: number) {
  return wordCount * Math.log2(passphraseWordlistSize);
}

function failure(
  code: "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path?: string,
) {
  return { ok: false, error: { code, message, path } } as const;
}

function browserRandomBytes(size: number) {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Error("A secure Web Crypto random source is unavailable.");
  }
  const output = new Uint8Array(size);
  for (let offset = 0; offset < output.length; offset += 65_536) {
    cryptoApi.getRandomValues(output.subarray(offset, offset + 65_536));
  }
  return output;
}

class SecureRandomStream {
  private buffer: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  private offset = 0;

  constructor(private readonly source: (size: number) => Uint8Array) {}

  private byte() {
    if (this.offset >= this.buffer.length) {
      this.buffer = this.source(256);
      this.offset = 0;
      if (!(this.buffer instanceof Uint8Array) || this.buffer.length !== 256) {
        throw new Error("The secure random source returned invalid data.");
      }
    }
    return this.buffer[this.offset++]!;
  }

  index(size: number) {
    if (!Number.isInteger(size) || size < 1 || size > 65_536) {
      throw new Error("The random alphabet size is unsupported.");
    }
    const range = size <= 256 ? 256 : 65_536;
    const ceiling = range - (range % size);
    const sample = () =>
      size <= 256 ? this.byte() : this.byte() * 256 + this.byte();
    let value = sample();
    while (value >= ceiling) value = sample();
    return value % size;
  }

  bytes(size: number) {
    const output = this.source(size);
    if (!(output instanceof Uint8Array) || output.length !== size) {
      throw new Error("The secure random source returned invalid data.");
    }
    return output;
  }
}

function encodeHex(bytes: Uint8Array) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
    "",
  );
}

function encodeBase64(bytes: Uint8Array) {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    const combined = first * 65_536 + (second ?? 0) * 256 + (third ?? 0);
    output += alphabet[(combined >>> 18) & 63];
    output += alphabet[(combined >>> 12) & 63];
    output += second === undefined ? "=" : alphabet[(combined >>> 6) & 63];
    output += third === undefined ? "=" : alphabet[combined & 63];
  }
  return output;
}

function encodeBase64Url(bytes: Uint8Array) {
  return encodeBase64(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function formatUuid(bytes: Uint8Array) {
  const hex = encodeHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function uuidV4(random: SecureRandomStream) {
  const bytes = random.bytes(16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  return formatUuid(bytes);
}

function uuidV7(random: SecureRandomStream, timestamp: number) {
  if (
    !Number.isSafeInteger(timestamp) ||
    timestamp < 0 ||
    timestamp > maximumUlidTimestamp
  ) {
    throw new Error("The current timestamp cannot be represented safely.");
  }
  const bytes = random.bytes(16);
  let remaining = timestamp;
  for (let index = 5; index >= 0; index -= 1) {
    bytes[index] = remaining % 256;
    remaining = Math.floor(remaining / 256);
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  return formatUuid(bytes);
}

function encodeUlid(timestamp: number, randomness: Uint8Array) {
  let time = timestamp;
  let timePart = "";
  for (let index = 0; index < 10; index += 1) {
    timePart = ulidAlphabet[time % 32]! + timePart;
    time = Math.floor(time / 32);
  }

  let randomPart = "";
  let buffer = 0;
  let bits = 0;
  for (const byte of randomness) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      randomPart += ulidAlphabet[(buffer >>> bits) & 31]!;
      buffer &= (1 << bits) - 1;
    }
  }
  return timePart + randomPart;
}

function incrementUlidRandomness(randomness: Uint8Array) {
  for (let index = randomness.length - 1; index >= 0; index -= 1) {
    if (randomness[index] !== 255) {
      randomness[index] = randomness[index]! + 1;
      return true;
    }
    randomness[index] = 0;
  }
  return false;
}

function randomString(
  random: SecureRandomStream,
  alphabet: string,
  length: number,
) {
  let output = "";
  for (let index = 0; index < length; index += 1) {
    output += alphabet[random.index(alphabet.length)];
  }
  return output;
}

function characterGroups(options: SecureCharacterOptions) {
  const groups = [
    options.lowercase ? lowercaseCharacters : "",
    options.uppercase ? uppercaseCharacters : "",
    options.numbers ? numberCharacters : "",
    options.symbols ? symbolCharacters : "",
  ]
    .filter(Boolean)
    .map((group) =>
      options.excludeAmbiguous
        ? [...group]
            .filter((character) => !ambiguousCharacters.has(character))
            .join("")
        : group,
    )
    .filter(Boolean);
  return groups;
}

function securePassword(
  random: SecureRandomStream,
  groups: string[],
  length: number,
) {
  const alphabet = groups.join("");
  const characters = groups.map((group) => group[random.index(group.length)]!);
  while (characters.length < length) {
    characters.push(alphabet[random.index(alphabet.length)]!);
  }
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const target = random.index(index + 1);
    [characters[index], characters[target]] = [
      characters[target]!,
      characters[index]!,
    ];
  }
  return characters.join("");
}

function valueLength(request: SecureGeneratorRequest) {
  switch (request.kind) {
    case "uuid-v4":
    case "uuid-v7":
      return 36;
    case "ulid":
      return 26;
    case "nanoid":
    case "random-string":
    case "password":
      return request.length;
    case "passphrase":
      return (
        request.wordCount * longestPassphraseWord +
        Math.max(0, request.wordCount - 1)
      );
    case "token":
      if (request.encoding === "hex") return request.byteLength * 2;
      if (request.encoding === "base64")
        return Math.ceil(request.byteLength / 3) * 4;
      return Math.ceil((request.byteLength * 8) / 6);
    case "api-secret":
      return 4 + Math.ceil((32 * 8) / 6);
    case "csp-nonce":
      return 24;
  }
}

function validateRequest(request: SecureGeneratorRequest) {
  if (
    !Number.isInteger(request.count) ||
    request.count < 1 ||
    request.count > secureGeneratorCountLimit
  ) {
    return failure(
      "INVALID_INPUT",
      `Count must be between 1 and ${secureGeneratorCountLimit}.`,
      "count",
    );
  }
  if (request.kind === "nanoid") {
    if (
      !Number.isInteger(request.length) ||
      request.length < 1 ||
      request.length > 128
    )
      return failure(
        "INVALID_INPUT",
        "NanoID length must be between 1 and 128.",
        "length",
      );
  }
  if (request.kind === "random-string" || request.kind === "password") {
    const minimum = request.kind === "password" ? 8 : 1;
    const maximum = request.kind === "password" ? 256 : 1_024;
    if (
      !Number.isInteger(request.length) ||
      request.length < minimum ||
      request.length > maximum
    ) {
      return failure(
        "INVALID_INPUT",
        `${request.kind === "password" ? "Password" : "Random string"} length must be between ${minimum} and ${maximum}.`,
        "length",
      );
    }
    const groups = characterGroups(request.characters);
    if (groups.length === 0)
      return failure(
        "INVALID_INPUT",
        "Select at least one character group.",
        "characters",
      );
    if (request.kind === "password" && request.length < groups.length)
      return failure(
        "INVALID_INPUT",
        "Password length must fit every selected character group.",
        "length",
      );
  }
  if (request.kind === "passphrase") {
    if (
      !Number.isInteger(request.wordCount) ||
      request.wordCount < passphraseMinimumWordCount ||
      request.wordCount > passphraseMaximumWordCount
    ) {
      return failure(
        "INVALID_INPUT",
        `Passphrase word count must be between ${passphraseMinimumWordCount} and ${passphraseMaximumWordCount}.`,
        "wordCount",
      );
    }
    if (!(request.separator in passphraseSeparators)) {
      return failure(
        "INVALID_INPUT",
        "Select a supported passphrase separator.",
        "separator",
      );
    }
  }
  if (
    request.kind === "token" &&
    (!Number.isInteger(request.byteLength) ||
      request.byteLength < 16 ||
      request.byteLength > 128)
  ) {
    return failure(
      "INVALID_INPUT",
      "Token byte length must be between 16 and 128.",
      "byteLength",
    );
  }
  const outputBytes =
    request.count * valueLength(request) + Math.max(0, request.count - 1);
  if (outputBytes > secureGeneratorOutputByteLimit) {
    return failure(
      "LIMIT_EXCEEDED",
      "The generated output would exceed 128 KiB.",
      "output",
    );
  }
  return null;
}

export function generateSecureValues(
  request: SecureGeneratorRequest,
  dependencies: SecureGeneratorDependencies = {},
): ToolExecutionResult<SecureGeneratorResult> {
  const invalid = validateRequest(request);
  if (invalid) return invalid;

  const source = dependencies.randomBytes ?? browserRandomBytes;
  const now = dependencies.now ?? Date.now;
  const random = new SecureRandomStream(source);
  const values: string[] = [];
  let lastUlidTimestamp = -1;
  let lastUlidRandomness: Uint8Array | null = null;

  try {
    for (let index = 0; index < request.count; index += 1) {
      switch (request.kind) {
        case "uuid-v4":
          values.push(uuidV4(random));
          break;
        case "uuid-v7":
          values.push(uuidV7(random, Math.floor(now())));
          break;
        case "ulid": {
          const timestamp = Math.max(lastUlidTimestamp, Math.floor(now()));
          if (
            !Number.isSafeInteger(timestamp) ||
            timestamp < 0 ||
            timestamp > maximumUlidTimestamp
          )
            throw new Error(
              "The current timestamp cannot be represented safely.",
            );
          if (timestamp === lastUlidTimestamp) {
            if (
              !lastUlidRandomness ||
              !incrementUlidRandomness(lastUlidRandomness)
            )
              throw new Error(
                "ULID randomness overflowed within one millisecond.",
              );
          } else {
            lastUlidTimestamp = timestamp;
            lastUlidRandomness = random.bytes(10);
          }
          values.push(encodeUlid(timestamp, lastUlidRandomness));
          break;
        }
        case "nanoid":
          values.push(randomString(random, nanoidAlphabet, request.length));
          break;
        case "random-string": {
          const groups = characterGroups(request.characters);
          values.push(randomString(random, groups.join(""), request.length));
          break;
        }
        case "password": {
          const groups = characterGroups(request.characters);
          values.push(securePassword(random, groups, request.length));
          break;
        }
        case "passphrase": {
          const words = Array.from(
            { length: request.wordCount },
            () => effLongWordlist[random.index(effLongWordlist.length)]!,
          );
          values.push(words.join(passphraseSeparators[request.separator]));
          break;
        }
        case "token": {
          const bytes = random.bytes(request.byteLength);
          values.push(
            request.encoding === "hex"
              ? encodeHex(bytes)
              : request.encoding === "base64"
                ? encodeBase64(bytes)
                : encodeBase64Url(bytes),
          );
          break;
        }
        case "api-secret":
          values.push(`api_${encodeBase64Url(random.bytes(32))}`);
          break;
        case "csp-nonce":
          values.push(encodeBase64(random.bytes(16)));
          break;
      }
    }
  } catch (error) {
    return failure(
      "INTERNAL_ERROR",
      error instanceof Error ? error.message : "Secure generation failed.",
      "randomSource",
    );
  }

  return {
    ok: true,
    value: {
      kind: request.kind,
      values,
      text: values.join("\n"),
      fileName: `${request.kind}-${new Date(now()).toISOString().slice(0, 10)}.txt`,
      mimeType: "text/plain;charset=utf-8",
    },
  };
}
