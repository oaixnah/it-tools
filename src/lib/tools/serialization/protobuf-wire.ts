import { bytesToBase64, bytesToHex } from "../binary";
import {
  maxSerializationDepth,
  maxSerializationNodes,
  type ProtobufWireNode,
  type ProtobufWireType,
} from "./types";

const wireTypeNames: Record<number, ProtobufWireType> = {
  0: "varint",
  1: "fixed64",
  2: "length-delimited",
  3: "start-group",
  4: "end-group",
  5: "fixed32",
};

interface Cursor {
  bytes: Uint8Array;
  offset: number;
  end: number;
  nodes: number;
}

function readVarint(cursor: Cursor) {
  const start = cursor.offset;
  let value = BigInt(0);
  for (let index = 0; index < 10; index++) {
    if (cursor.offset >= cursor.end)
      throw new Error(`Truncated varint at byte ${start}.`);
    const byte = cursor.bytes[cursor.offset++];
    if (index === 9 && byte > 1)
      throw new Error(`Varint at byte ${start} exceeds 64 bits.`);
    value |= BigInt(byte & 0x7f) << BigInt(index * 7);
    if ((byte & 0x80) === 0) return value;
  }
  throw new Error(`Varint at byte ${start} exceeds 10 bytes.`);
}

function readLength(cursor: Cursor) {
  const value = readVarint(cursor);
  if (value > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("Length-delimited field is too large.");
  const length = Number(value);
  if (cursor.offset + length > cursor.end)
    throw new Error(
      `Length-delimited field at byte ${cursor.offset} exceeds the input.`,
    );
  return length;
}

function strictUtf8(bytes: Uint8Array) {
  try {
    const value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return [...value].some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 && code !== 9 && code !== 10 && code !== 13;
    })
      ? undefined
      : value;
  } catch {
    return undefined;
  }
}

function parseRange(
  cursor: Cursor,
  depth: number,
  expectedEndGroup?: number,
): ProtobufWireNode[] {
  if (depth > maxSerializationDepth)
    throw new Error("Wire message exceeds the 64-level nesting limit.");
  const nodes: ProtobufWireNode[] = [];
  while (cursor.offset < cursor.end) {
    if (++cursor.nodes > maxSerializationNodes)
      throw new Error("Wire message exceeds the 100000-field limit.");
    const offset = cursor.offset;
    const tag = readVarint(cursor);
    const wireCode = Number(tag & BigInt(7));
    const fieldNumber = Number(tag >> BigInt(3));
    if (fieldNumber < 1 || fieldNumber > 536_870_911)
      throw new Error(`Invalid field number at byte ${offset}.`);
    const wireType = wireTypeNames[wireCode];
    if (!wireType)
      throw new Error(`Invalid wire type ${wireCode} at byte ${offset}.`);
    if (wireCode === 4) {
      if (expectedEndGroup !== fieldNumber)
        throw new Error(
          `Unexpected end-group for field ${fieldNumber} at byte ${offset}.`,
        );
      return nodes;
    }
    const node: ProtobufWireNode = {
      fieldNumber,
      wireType,
      offset,
      endOffset: cursor.offset,
    };
    if (wireCode === 0) {
      node.value = readVarint(cursor).toString();
    } else if (wireCode === 1) {
      if (cursor.offset + 8 > cursor.end)
        throw new Error(`Truncated fixed64 field at byte ${offset}.`);
      const valueBytes = cursor.bytes.subarray(
        cursor.offset,
        cursor.offset + 8,
      );
      const view = new DataView(valueBytes.buffer, valueBytes.byteOffset, 8);
      node.value = view.getBigUint64(0, true).toString();
      node.hex = bytesToHex(valueBytes);
      cursor.offset += 8;
    } else if (wireCode === 2) {
      const length = readLength(cursor);
      const valueBytes = cursor.bytes.subarray(
        cursor.offset,
        cursor.offset + length,
      );
      node.hex = bytesToHex(valueBytes);
      node.base64 = bytesToBase64(valueBytes);
      node.utf8 = strictUtf8(valueBytes);
      cursor.offset += length;
      if (length > 0 && depth < maxSerializationDepth) {
        const nested: Cursor = {
          bytes: valueBytes,
          offset: 0,
          end: valueBytes.length,
          nodes: 0,
        };
        try {
          const possible = parseRange(nested, depth + 1);
          if (possible.length > 0 && nested.offset === nested.end)
            node.possibleNested = possible;
        } catch {
          // Length-delimited values are ambiguous; a failed nested parse is expected.
        }
      }
    } else if (wireCode === 3) {
      node.children = parseRange(cursor, depth + 1, fieldNumber);
    } else if (wireCode === 5) {
      if (cursor.offset + 4 > cursor.end)
        throw new Error(`Truncated fixed32 field at byte ${offset}.`);
      const valueBytes = cursor.bytes.subarray(
        cursor.offset,
        cursor.offset + 4,
      );
      const view = new DataView(valueBytes.buffer, valueBytes.byteOffset, 4);
      node.value = view.getUint32(0, true).toString();
      node.hex = bytesToHex(valueBytes);
      cursor.offset += 4;
    }
    node.endOffset = cursor.offset;
    nodes.push(node);
  }
  if (expectedEndGroup !== undefined)
    throw new Error(
      `Group field ${expectedEndGroup} is missing its end marker.`,
    );
  return nodes;
}

export function inspectProtobufWire(bytes: Uint8Array) {
  const cursor: Cursor = { bytes, offset: 0, end: bytes.length, nodes: 0 };
  return parseRange(cursor, 0);
}
