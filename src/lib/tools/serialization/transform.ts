import {
  Decoder as CborDecoder,
  Encoder as CborEncoder,
  Tag,
  setSizeLimits,
} from "cbor-x";
import Long from "long";
import { addExtension, Packr, Unpackr } from "msgpackr/index-no-eval";
import * as protobuf from "protobufjs";

import type { ToolExecutionResult } from "../types";
import { base64ToBytes, bytesToBase64, bytesToHex } from "../binary";
import { ensureOutputLimit, parseBinaryInput } from "./binary";
import {
  finalizeCborEncoding,
  isSimpleTag,
  isTagEnvelope,
  prepareCborForDecode,
  simpleTag,
  tagEnvelope,
} from "./cbor-simple";
import {
  CborSimpleValue,
  CborTagValue,
  MessagePackExtensionValue,
  TimestampValue,
  parseExtendedJson,
  toExtendedJson,
} from "./extended-json";
import { inspectProtobufWire } from "./protobuf-wire";
import {
  maxSerializationDepth,
  maxSerializationInputBytes,
  maxSerializationNodes,
  maxSerializationSchemaBytes,
  maxSerializationSchemaFiles,
  type ProtoSchemaFile,
  type ProtobufOptions,
  type SerializationFormat,
  type SerializationRequest,
  type SerializationResponse,
} from "./types";

protobuf.util.Long = Long;
protobuf.configure();
setSizeLimits({
  maxArraySize: maxSerializationNodes,
  maxMapSize: maxSerializationNodes,
  maxObjectSize: maxSerializationNodes,
});

const encoder = new TextEncoder();

function failure(
  code:
    | "EMPTY_INPUT"
    | "INVALID_INPUT"
    | "LIMIT_EXCEEDED"
    | "UNSUPPORTED_VALUE"
    | "INTERNAL_ERROR",
  message: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message } };
}

function normalizePath(path: string, label = "Schema path") {
  const value = path.trim().replaceAll("\\", "/");
  if (!value) throw new Error(`${label} is required.`);
  if (/^(?:[a-z][a-z\d+.-]*:|\/)/i.test(value))
    throw new Error(`${label} must be a relative local path.`);
  const parts: string[] = [];
  for (const part of value.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..")
      throw new Error(`${label} cannot contain path traversal.`);
    parts.push(part);
  }
  if (!parts.length) throw new Error(`${label} is required.`);
  return parts.join("/");
}

function dirname(path: string) {
  const index = path.lastIndexOf("/");
  return index < 0 ? "" : path.slice(0, index);
}

function prepareSchemas(options?: ProtobufOptions) {
  if (!options) throw new Error("Protobuf schema options are required.");
  if (!options.schemas.length)
    throw new Error("At least one .proto schema is required.");
  if (options.schemas.length > maxSerializationSchemaFiles)
    throw new Error("Protobuf schema input is limited to 64 files.");
  const files = new Map<string, string>();
  let size = 0;
  for (const schema of options.schemas) {
    const path = normalizePath(schema.path);
    if (!path.endsWith(".proto"))
      throw new Error(`Schema path must end in .proto: ${path}`);
    if (files.has(path)) throw new Error(`Duplicate schema path: ${path}`);
    size += encoder.encode(schema.source).byteLength;
    files.set(path, schema.source);
  }
  if (size > maxSerializationSchemaBytes)
    throw new Error("Protobuf schemas are limited to 1 MiB in total.");
  const rootPath = normalizePath(options.rootPath, "Root schema path");
  if (!files.has(rootPath))
    throw new Error(`Root schema was not provided: ${rootPath}`);
  if (!options.messageType.trim())
    throw new Error("Protobuf message type is required.");
  return {
    files,
    rootPath,
    messageType: options.messageType.trim(),
    delimited: Boolean(options.delimited),
  };
}

async function loadProtobuf(options?: ProtobufOptions) {
  const prepared = prepareSchemas(options);
  const root = new protobuf.Root();
  for (const file of [
    "google/protobuf/any.proto",
    "google/protobuf/duration.proto",
    "google/protobuf/empty.proto",
    "google/protobuf/field_mask.proto",
    "google/protobuf/struct.proto",
    "google/protobuf/timestamp.proto",
    "google/protobuf/wrappers.proto",
  ]) {
    const definition = protobuf.common.get(file);
    if (definition?.nested) root.addJSON(definition.nested);
    root.files.push(file);
  }
  root.resolvePath = (origin, target) => {
    if (target.startsWith("google/protobuf/")) return target;
    const normalizedTarget = normalizePath(target, "Import path");
    const base = dirname(origin);
    const candidate = origin
      ? normalizePath(
          base ? `${base}/${normalizedTarget}` : normalizedTarget,
          "Resolved import path",
        )
      : normalizedTarget;
    if (!prepared.files.has(candidate))
      throw new Error(
        `Missing local Protobuf import: ${target} (from ${origin || prepared.rootPath})`,
      );
    return candidate;
  };
  root.fetch = (path, callback) => {
    const source = prepared.files.get(path);
    callback(
      source === undefined
        ? new Error(`Missing local Protobuf schema: ${path}`)
        : (undefined as never),
      source,
    );
  };
  await root.load(prepared.rootPath, { keepCase: false });
  root.resolveAll();
  const type = root.lookupType(prepared.messageType);
  return { ...prepared, root, type };
}

function protobufUnknownCount(
  message: protobuf.Message,
  type: protobuf.Type,
): number {
  let count = Array.isArray(
    (message as unknown as { $unknowns?: unknown[] }).$unknowns,
  )
    ? (message as unknown as { $unknowns: unknown[] }).$unknowns.length
    : 0;
  for (const field of type.fieldsArray) {
    if (!(field.resolvedType instanceof protobuf.Type)) continue;
    const value = (message as unknown as Record<string, unknown>)[field.name];
    if (field.repeated && Array.isArray(value)) {
      for (const item of value)
        count += protobufUnknownCount(
          item as protobuf.Message,
          field.resolvedType,
        );
    } else if (field.map && value && typeof value === "object") {
      for (const item of Object.values(value))
        count += protobufUnknownCount(
          item as protobuf.Message,
          field.resolvedType,
        );
    } else if (value && typeof value === "object") {
      count += protobufUnknownCount(
        value as protobuf.Message,
        field.resolvedType,
      );
    }
  }
  return count;
}

class RawMessagePackExtension extends MessagePackExtensionValue {}

const messagePackExtensionClasses = new Map<
  number,
  new (code: number, data: Uint8Array) => RawMessagePackExtension
>();
let extensionsRegistered = false;

function registerMessagePackExtensions() {
  if (extensionsRegistered) return;
  extensionsRegistered = true;
  for (let unsigned = 0; unsigned < 256; unsigned++) {
    const code = unsigned > 127 ? unsigned - 256 : unsigned;
    class ExtensionForCode extends RawMessagePackExtension {}
    messagePackExtensionClasses.set(code, ExtensionForCode);
    addExtension({
      Class: ExtensionForCode,
      // msgpackr rejects numeric zero as a missing type; 256 is truncated to the required zero byte.
      type: unsigned === 0 ? 256 : unsigned,
      pack(value: RawMessagePackExtension) {
        return value.data;
      },
      unpack(data: Uint8Array) {
        return new ExtensionForCode(code, new Uint8Array(data));
      },
    });
    if (unsigned === 0) {
      addExtension({
        type: 0,
        unpack(data: Uint8Array) {
          return new ExtensionForCode(code, new Uint8Array(data));
        },
      });
    }
  }
}

registerMessagePackExtensions();

const messagePackEncoder = new Packr({
  useRecords: false,
  structuredClone: false,
  moreTypes: false,
  mapsAsObjects: false,
  int64AsType: "bigint",
});
const messagePackDecoder = new Unpackr({
  useRecords: false,
  structuredClone: false,
  mapsAsObjects: false,
  copyBuffers: true,
  int64AsType: "bigint",
});
const cborEncoder = new CborEncoder({
  useRecords: false,
  structuredClone: false,
  mapsAsObjects: false,
  copyBuffers: true,
  tagUint8Array: false,
});
const cborDecoder = new CborDecoder({
  useRecords: false,
  structuredClone: false,
  mapsAsObjects: false,
  copyBuffers: true,
});

function encodeTimestamp(value: TimestampValue) {
  const { seconds, nanoseconds } = value;
  if (
    seconds >= BigInt(0) &&
    seconds <= BigInt("4294967295") &&
    nanoseconds === 0
  ) {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, Number(seconds));
    return bytes;
  }
  if (seconds >= BigInt(0) && seconds < BigInt("17179869184")) {
    const packed = (BigInt(nanoseconds) << BigInt(34)) | seconds;
    const bytes = new Uint8Array(8);
    new DataView(bytes.buffer).setBigUint64(0, packed);
    return bytes;
  }
  if (
    seconds < BigInt("-9223372036854775808") ||
    seconds > BigInt("9223372036854775807")
  ) {
    throw new Error("MessagePack timestamp seconds must fit in int64.");
  }
  const bytes = new Uint8Array(12);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, nanoseconds);
  view.setBigInt64(4, seconds);
  return bytes;
}

function decodeTimestamp(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (data.byteLength === 4)
    return new TimestampValue(BigInt(view.getUint32(0)), 0);
  if (data.byteLength === 8) {
    const packed = view.getBigUint64(0);
    return new TimestampValue(
      packed & BigInt("17179869183"),
      Number(packed >> BigInt(34)),
    );
  }
  if (data.byteLength === 12)
    return new TimestampValue(view.getBigInt64(4), view.getUint32(0));
  throw new Error(
    "MessagePack timestamp extension must contain 4, 8, or 12 bytes.",
  );
}

function mapValue(
  value: unknown,
  mapper: (value: unknown) => unknown,
  depth = 0,
): unknown {
  if (depth > maxSerializationDepth)
    throw new Error("Value exceeds the 64-level nesting limit.");
  if (Array.isArray(value))
    return value.map((item) => mapValue(item, mapper, depth + 1));
  if (value instanceof Map) {
    const entries = [...value.entries()].map(
      ([key, item]) =>
        [
          mapValue(key, mapper, depth + 1),
          mapValue(item, mapper, depth + 1),
        ] as const,
    );
    if (entries.every(([key]) => typeof key === "string"))
      return Object.fromEntries(entries);
    return new Map(entries);
  }
  if (value && typeof value === "object") {
    const mapped = mapper(value);
    if (mapped !== value) return mapped;
    if (Object.getPrototypeOf(value) === Object.prototype) {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          mapValue(item, mapper, depth + 1),
        ]),
      );
    }
  }
  return mapper(value);
}

function prepareMessagePackValue(value: unknown) {
  return mapValue(value, (item) => {
    if (item instanceof TimestampValue) {
      const Class = messagePackExtensionClasses.get(-1)!;
      return new Class(-1, encodeTimestamp(item));
    }
    if (item instanceof MessagePackExtensionValue) {
      const Class = messagePackExtensionClasses.get(item.code)!;
      return new Class(item.code, item.data);
    }
    if (item instanceof CborTagValue || item instanceof CborSimpleValue) {
      throw new Error("CBOR-only markers cannot be encoded as MessagePack.");
    }
    return item;
  });
}

function normalizeMessagePackValue(value: unknown) {
  return mapValue(value, (item) => {
    if (item instanceof RawMessagePackExtension) {
      return item.code === -1
        ? decodeTimestamp(item.data)
        : new MessagePackExtensionValue(item.code, item.data);
    }
    return item;
  });
}

function prepareCborValue(value: unknown): unknown {
  return mapValue(value, (item) => {
    if (item instanceof CborTagValue) {
      const marker = tagEnvelope(item.tag, prepareCborValue(item.value));
      return new Tag(marker.value, marker.tag);
    }
    if (item instanceof TimestampValue) {
      const seconds = Number(item.seconds) + item.nanoseconds / 1_000_000_000;
      if (!Number.isFinite(seconds))
        throw new Error(
          "CBOR timestamp is outside the supported numeric range.",
        );
      const marker = tagEnvelope(BigInt(1), seconds);
      return new Tag(marker.value, marker.tag);
    }
    if (item instanceof CborSimpleValue) {
      const marker = simpleTag(item.value);
      return new Tag(marker.value, marker.tag);
    }
    if (item instanceof MessagePackExtensionValue)
      throw new Error(
        "MessagePack extension markers cannot be encoded as CBOR.",
      );
    return item;
  });
}

function normalizeCborValue(value: unknown): unknown {
  return mapValue(value, (item) => {
    if (item instanceof Tag) {
      if (isSimpleTag(item.tag)) {
        if (
          typeof item.value !== "number" ||
          !Number.isInteger(item.value) ||
          item.value < 0 ||
          item.value > 255
        )
          throw new Error("Invalid CBOR simple value marker.");
        return new CborSimpleValue(item.value);
      }
      if (isTagEnvelope(item.tag)) {
        if (!Array.isArray(item.value) || item.value.length !== 2)
          throw new Error("Invalid CBOR tag marker.");
        const [tag, taggedValue] = item.value;
        if (
          (typeof tag !== "number" && typeof tag !== "bigint") ||
          BigInt(tag) < BigInt(0)
        )
          throw new Error("Invalid CBOR tag number.");
        return new CborTagValue(BigInt(tag), normalizeCborValue(taggedValue));
      }
      return new CborTagValue(BigInt(item.tag), normalizeCborValue(item.value));
    }
    return item;
  });
}

function mimeType(format: SerializationFormat) {
  return format === "protobuf"
    ? "application/x-protobuf"
    : format === "messagepack"
      ? "application/msgpack"
      : "application/cbor";
}

function extension(format: SerializationFormat) {
  return format === "protobuf"
    ? "binpb"
    : format === "messagepack"
      ? "msgpack"
      : "cbor";
}

async function encodeValue(
  request: Extract<SerializationRequest, { operation: "encode" }>,
) {
  const inputBytes = encoder.encode(request.json).byteLength;
  if (!inputBytes) throw new Error("JSON input is required.");
  if (inputBytes > maxSerializationInputBytes)
    throw new Error("JSON input is limited to 5 MiB.");
  const value = parseExtendedJson(request.json);
  let bytes: Uint8Array;
  const warnings: string[] = [];
  if (request.format === "protobuf") {
    const { type, delimited } = await loadProtobuf(request.protobuf);
    const message = type.fromObject(value as Record<string, unknown>);
    const issue = type.verify(message);
    if (issue) throw new Error(`Protobuf value is invalid: ${issue}`);
    bytes = (
      delimited ? type.encodeDelimited(message) : type.encode(message)
    ).finish();
  } else if (request.format === "messagepack") {
    bytes = new Uint8Array(
      messagePackEncoder.pack(prepareMessagePackValue(value)),
    );
  } else {
    bytes = finalizeCborEncoding(
      new Uint8Array(cborEncoder.encode(prepareCborValue(value))),
    );
  }
  ensureOutputLimit(bytes);
  return { value, bytes, warnings, inputBytes };
}

async function decodeValue(
  request: Extract<SerializationRequest, { operation: "decode" }>,
) {
  const bytes = parseBinaryInput(
    request.encoding,
    request.binaryText,
    request.bytes,
  );
  let value: unknown;
  const warnings: string[] = [];
  if (request.format === "protobuf") {
    const { type, delimited } = await loadProtobuf(request.protobuf);
    const reader = protobuf.Reader.create(bytes);
    reader.discardUnknown = false;
    const message = delimited
      ? type.decodeDelimited(reader)
      : type.decode(reader);
    if (reader.pos !== reader.len)
      throw new Error(
        `Protobuf input has ${reader.len - reader.pos} trailing bytes.`,
      );
    const unknowns = protobufUnknownCount(message, type);
    if (unknowns)
      warnings.push(
        `${unknowns} unknown Protobuf field segment${unknowns === 1 ? " was" : "s were"} omitted from JSON output.`,
      );
    value = type.toObject(message, protobuf.util.toJSONOptions);
  } else if (request.format === "messagepack") {
    value = normalizeMessagePackValue(messagePackDecoder.unpack(bytes));
  } else {
    value = normalizeCborValue(cborDecoder.decode(prepareCborForDecode(bytes)));
  }
  const json = toExtendedJson(value);
  ensureOutputLimit(json);
  return { value, json, bytes, warnings };
}

export async function executeSerialization(
  request: SerializationRequest,
): Promise<ToolExecutionResult<SerializationResponse>> {
  try {
    if (request.operation === "inspect-wire") {
      const bytes = parseBinaryInput(
        request.encoding,
        request.binaryText,
        request.bytes,
      );
      const nodes = inspectProtobufWire(bytes);
      return {
        ok: true,
        value: {
          kind: "protobuf-wire",
          format: "protobuf",
          operation: "inspect-wire",
          bytes,
          hex: bytesToHex(bytes),
          base64: bytesToBase64(bytes),
          nodes,
          warnings: [],
          stats: {
            inputBytes: bytes.byteLength,
            outputBytes: bytes.byteLength,
          },
        },
      };
    }
    if (request.operation === "encode") {
      const result = await encodeValue(request);
      const json = toExtendedJson(result.value);
      return {
        ok: true,
        value: {
          kind: "conversion",
          format: request.format,
          operation: "encode",
          json,
          bytes: result.bytes,
          hex: bytesToHex(result.bytes),
          base64: bytesToBase64(result.bytes),
          fileName: `data.${extension(request.format)}`,
          mimeType: mimeType(request.format),
          warnings: result.warnings,
          stats: {
            inputBytes: result.inputBytes,
            outputBytes: result.bytes.byteLength,
          },
        },
      };
    }
    const result = await decodeValue(request);
    return {
      ok: true,
      value: {
        kind: "conversion",
        format: request.format,
        operation: "decode",
        json: result.json,
        bytes: result.bytes,
        hex: bytesToHex(result.bytes),
        base64: bytesToBase64(result.bytes),
        fileName: `${request.sourceName?.replace(/\.[^.]+$/, "") || "decoded"}.json`,
        mimeType: "application/json",
        warnings: result.warnings,
        stats: {
          inputBytes: result.bytes.byteLength,
          outputBytes: encoder.encode(result.json).byteLength,
        },
      },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Serialization failed.";
    if (/required|empty/i.test(message)) return failure("EMPTY_INPUT", message);
    if (/limited|limit|too large|exceeds|outside/i.test(message))
      return failure("LIMIT_EXCEEDED", message);
    if (/not supported|cannot be encoded/i.test(message))
      return failure("UNSUPPORTED_VALUE", message);
    return failure("INVALID_INPUT", message);
  }
}

export function serializationBytesToSnapshot(bytes: Uint8Array) {
  return bytesToBase64(bytes);
}

export function serializationBytesFromSnapshot(value: string) {
  return base64ToBytes(value);
}

export async function listProtobufMessageTypes(
  schemas: ProtoSchemaFile[],
  rootPath: string,
) {
  const { root } = await loadProtobuf({
    schemas,
    rootPath,
    messageType: ".placeholder",
  }).catch(async (error) => {
    // Loading does not need a type lookup, so retry with an internal loader path.
    if (!(error instanceof Error) || !error.message.includes("no such type"))
      throw error;
    const prepared = prepareSchemas({
      schemas,
      rootPath,
      messageType: "placeholder",
    });
    const localRoot = new protobuf.Root();
    localRoot.resolvePath = (origin, target) => {
      if (target.startsWith("google/protobuf/")) return target;
      const base = dirname(origin);
      const candidate = origin
        ? normalizePath(
            base ? `${base}/${normalizePath(target)}` : normalizePath(target),
          )
        : normalizePath(target);
      if (!prepared.files.has(candidate))
        throw new Error(`Missing local Protobuf import: ${target}`);
      return candidate;
    };
    localRoot.fetch = (path, callback) =>
      callback(undefined as never, prepared.files.get(path));
    await localRoot.load(prepared.rootPath);
    return { root: localRoot } as Awaited<ReturnType<typeof loadProtobuf>>;
  });
  const names: string[] = [];
  const visit = (namespace: protobuf.NamespaceBase) => {
    for (const item of namespace.nestedArray) {
      if (item instanceof protobuf.Type)
        names.push(item.fullName.replace(/^\./, ""));
      if (item instanceof protobuf.Namespace) visit(item);
    }
  };
  visit(root);
  return names.sort();
}
