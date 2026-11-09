import { maxSerializationDepth, maxSerializationNodes } from "./types";
import { base64ToBytes, bytesToBase64 } from "../binary";

export class MessagePackExtensionValue {
  constructor(
    readonly code: number,
    readonly data: Uint8Array,
  ) {}
}

export class TimestampValue {
  constructor(
    readonly seconds: bigint,
    readonly nanoseconds: number,
  ) {}
}

export class CborTagValue {
  constructor(
    readonly tag: bigint,
    readonly value: unknown,
  ) {}
}

export class CborSimpleValue {
  constructor(readonly value: number) {}
}

type Marker = { $binary: Record<string, unknown> };

function marker(type: string, fields: Record<string, unknown> = {}): Marker {
  return { $binary: { type, ...fields } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const markerTypes = new Set([
  "bytes",
  "bigint",
  "number",
  "undefined",
  "map",
  "messagepack-extension",
  "timestamp",
  "cbor-tag",
  "cbor-simple",
  "object",
]);

function isMarkerEnvelope(value: unknown): value is Marker {
  if (!isRecord(value) || Object.keys(value).length !== 1) return false;
  const payload = value.$binary;
  return (
    isRecord(payload) &&
    typeof payload.type === "string" &&
    markerTypes.has(payload.type)
  );
}

function finiteInteger(value: unknown, label: string) {
  if (!Number.isSafeInteger(value))
    throw new Error(`${label} must be an integer.`);
  return value as number;
}

function decimalBigInt(value: unknown, label: string) {
  if (typeof value !== "string" || !/^-?(?:0|[1-9]\d*)$/.test(value)) {
    throw new Error(`${label} must be a decimal integer string.`);
  }
  return BigInt(value);
}

function binaryFromBase64(value: string) {
  return value === "" ? new Uint8Array() : base64ToBytes(value);
}

function parseMarker(
  payload: Record<string, unknown>,
  visit: (value: unknown) => unknown,
) {
  switch (payload.type) {
    case "bytes":
      if (typeof payload.base64 !== "string")
        throw new Error("bytes.base64 must be a string.");
      return binaryFromBase64(payload.base64);
    case "bigint":
      return decimalBigInt(payload.value, "bigint.value");
    case "number":
      if (payload.value === "NaN") return Number.NaN;
      if (payload.value === "Infinity") return Number.POSITIVE_INFINITY;
      if (payload.value === "-Infinity") return Number.NEGATIVE_INFINITY;
      if (payload.value === "-0") return -0;
      throw new Error("number.value is not a supported special number.");
    case "undefined":
      return undefined;
    case "map": {
      if (!Array.isArray(payload.entries))
        throw new Error("map.entries must be an array.");
      const result = new Map<unknown, unknown>();
      const keys = new Set<string>();
      for (const pair of payload.entries) {
        if (!Array.isArray(pair) || pair.length !== 2)
          throw new Error("Each map entry must be a key/value pair.");
        const signature = JSON.stringify(pair[0]);
        if (keys.has(signature))
          throw new Error("Duplicate map keys are not supported.");
        keys.add(signature);
        result.set(visit(pair[0]), visit(pair[1]));
      }
      return result;
    }
    case "messagepack-extension": {
      const code = finiteInteger(payload.code, "messagepack-extension.code");
      if (code < -128 || code > 127)
        throw new Error("MessagePack extension code must fit in int8.");
      if (typeof payload.base64 !== "string")
        throw new Error("messagepack-extension.base64 must be a string.");
      return new MessagePackExtensionValue(
        code,
        binaryFromBase64(payload.base64),
      );
    }
    case "timestamp": {
      const seconds = decimalBigInt(payload.seconds, "timestamp.seconds");
      const nanoseconds = finiteInteger(
        payload.nanoseconds,
        "timestamp.nanoseconds",
      );
      if (nanoseconds < 0 || nanoseconds > 999_999_999)
        throw new Error(
          "Timestamp nanoseconds must be between 0 and 999999999.",
        );
      return new TimestampValue(seconds, nanoseconds);
    }
    case "cbor-tag": {
      const tag = decimalBigInt(payload.tag, "cbor-tag.tag");
      if (tag < BigInt(0) || tag > BigInt("18446744073709551615"))
        throw new Error("CBOR tag is outside uint64.");
      return new CborTagValue(tag, visit(payload.value));
    }
    case "cbor-simple": {
      const value = finiteInteger(payload.value, "cbor-simple.value");
      if (
        value < 0 ||
        value > 255 ||
        value === 20 ||
        value === 21 ||
        value === 22 ||
        value === 23
      ) {
        throw new Error(
          "CBOR simple value must be an unassigned value from 0 to 255.",
        );
      }
      return new CborSimpleValue(value);
    }
    case "object": {
      if (!Array.isArray(payload.entries))
        throw new Error("object.entries must be an array.");
      const object: Record<string, unknown> = {};
      for (const pair of payload.entries) {
        if (
          !Array.isArray(pair) ||
          pair.length !== 2 ||
          typeof pair[0] !== "string"
        ) {
          throw new Error(
            "Each object entry must contain a string key and value.",
          );
        }
        if (Object.hasOwn(object, pair[0]))
          throw new Error("Duplicate object keys are not supported.");
        object[pair[0]] = visit(pair[1]);
      }
      return object;
    }
    default:
      throw new Error("Unknown extended JSON marker.");
  }
}

export function parseExtendedJson(source: string) {
  if (!source.trim()) throw new Error("JSON input is required.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (error) {
    throw new Error(
      `JSON is invalid: ${error instanceof Error ? error.message : "parse failed"}`,
    );
  }
  let nodes = 0;
  const visit = (value: unknown, depth = 0): unknown => {
    nodes++;
    if (nodes > maxSerializationNodes)
      throw new Error("Value exceeds the 100000-node limit.");
    if (depth > maxSerializationDepth)
      throw new Error("Value exceeds the 64-level nesting limit.");
    if (Array.isArray(value))
      return value.map((item) => visit(item, depth + 1));
    if (!isRecord(value)) return value;
    if (isMarkerEnvelope(value))
      return parseMarker(value.$binary, (item) => visit(item, depth + 1));
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, visit(item, depth + 1)]),
    );
  };
  return visit(parsed);
}

export function toExtendedJson(value: unknown) {
  let nodes = 0;
  const seen = new WeakSet<object>();
  const visit = (item: unknown, depth = 0): unknown => {
    nodes++;
    if (nodes > maxSerializationNodes)
      throw new Error("Value exceeds the 100000-node limit.");
    if (depth > maxSerializationDepth)
      throw new Error("Value exceeds the 64-level nesting limit.");
    if (typeof item === "bigint")
      return marker("bigint", { value: item.toString() });
    if (typeof item === "undefined") return marker("undefined");
    if (typeof item === "number") {
      if (Number.isNaN(item)) return marker("number", { value: "NaN" });
      if (item === Number.POSITIVE_INFINITY)
        return marker("number", { value: "Infinity" });
      if (item === Number.NEGATIVE_INFINITY)
        return marker("number", { value: "-Infinity" });
      if (Object.is(item, -0)) return marker("number", { value: "-0" });
      return item;
    }
    if (!item || typeof item !== "object") return item;
    if (seen.has(item)) throw new Error("Circular values are not supported.");
    seen.add(item);
    try {
      if (item instanceof Uint8Array)
        return marker("bytes", { base64: bytesToBase64(item) });
      if (item instanceof MessagePackExtensionValue) {
        return marker("messagepack-extension", {
          code: item.code,
          base64: bytesToBase64(item.data),
        });
      }
      if (item instanceof TimestampValue) {
        return marker("timestamp", {
          seconds: item.seconds.toString(),
          nanoseconds: item.nanoseconds,
        });
      }
      if (item instanceof Date) {
        const milliseconds = BigInt(item.getTime());
        let seconds = milliseconds / BigInt(1000);
        let remainder = milliseconds % BigInt(1000);
        if (remainder < BigInt(0)) {
          seconds--;
          remainder += BigInt(1000);
        }
        return marker("timestamp", {
          seconds: seconds.toString(),
          nanoseconds: Number(remainder) * 1_000_000,
        });
      }
      if (item instanceof CborTagValue) {
        return marker("cbor-tag", {
          tag: item.tag.toString(),
          value: visit(item.value, depth + 1),
        });
      }
      if (item instanceof CborSimpleValue)
        return marker("cbor-simple", { value: item.value });
      if (item instanceof Map) {
        return marker("map", {
          entries: [...item.entries()].map(([key, value]) => [
            visit(key, depth + 1),
            visit(value, depth + 1),
          ]),
        });
      }
      if (Array.isArray(item))
        return item.map((value) => visit(value, depth + 1));
      const object = Object.fromEntries(
        Object.entries(item).map(([key, value]) => [
          key,
          visit(value, depth + 1),
        ]),
      );
      return isMarkerEnvelope(object)
        ? marker("object", { entries: Object.entries(object) })
        : object;
    } finally {
      seen.delete(item);
    }
  };
  return JSON.stringify(visit(value), null, 2);
}
