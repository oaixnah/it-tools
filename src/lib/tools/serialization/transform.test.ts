import { describe, expect, it } from "vitest";

import { bytesToBase64 } from "../binary";
import { parseExtendedJson, toExtendedJson } from "./extended-json";
import { executeSerialization } from "./transform";
import type { SerializationRequest, SerializationResponse } from "./types";

async function valueOf(request: SerializationRequest) {
  const result = await executeSerialization(request);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function conversion(value: SerializationResponse) {
  if (value.kind !== "conversion")
    throw new Error("Expected conversion result");
  return value;
}

const schemas = [
  {
    path: "models/common.proto",
    source: `syntax = "proto3"; package demo; message Meta { string source = 1; }`,
  },
  {
    path: "models/item.proto",
    source: `syntax = "proto3";
      package demo;
      import "common.proto";
      import "google/protobuf/timestamp.proto";
      message Item {
        int64 id = 1;
        bytes data = 2;
        Meta meta = 3;
        google.protobuf.Timestamp created_at = 4;
        repeated string tags = 5;
        map<string, int32> counts = 6;
        oneof choice { string name = 7; int32 code = 8; }
      }`,
  },
];

describe("binary serialization", () => {
  it("round-trips Protobuf with local imports, well-known types, and ProtoJSON values", async () => {
    const protobuf = {
      schemas,
      rootPath: "models/item.proto",
      messageType: "demo.Item",
    };
    const encoded = conversion(
      await valueOf({
        format: "protobuf",
        operation: "encode",
        json: JSON.stringify({
          id: "9007199254740993",
          data: "AP8=",
          meta: { source: "test" },
          createdAt: { seconds: "1700000000", nanos: 123 },
          tags: ["a", "b"],
          counts: { x: 2 },
          name: "item",
        }),
        protobuf,
      }),
    );
    expect(encoded.bytes.byteLength).toBeGreaterThan(10);
    const decoded = conversion(
      await valueOf({
        format: "protobuf",
        operation: "decode",
        encoding: "file",
        bytes: encoded.bytes,
        protobuf,
      }),
    );
    expect(JSON.parse(decoded.json)).toMatchObject({
      id: "9007199254740993",
      data: "AP8=",
      meta: { source: "test" },
      tags: ["a", "b"],
      counts: { x: 2 },
      name: "item",
    });
  });

  it("supports length-delimited Protobuf and reports invalid local imports", async () => {
    const protobuf = {
      schemas,
      rootPath: "models/item.proto",
      messageType: "demo.Item",
      delimited: true,
    };
    const encoded = conversion(
      await valueOf({
        format: "protobuf",
        operation: "encode",
        json: '{"id":"1"}',
        protobuf,
      }),
    );
    expect(encoded.bytes[0]).toBe(encoded.bytes.byteLength - 1);
    const missing = await executeSerialization({
      format: "protobuf",
      operation: "encode",
      json: "{}",
      protobuf: {
        schemas: [
          {
            path: "root.proto",
            source: 'syntax="proto3"; import "missing.proto"; message A {}',
          },
        ],
        rootPath: "root.proto",
        messageType: "A",
      },
    });
    expect(!missing.ok && missing.error.message).toContain(
      "Missing local Protobuf import",
    );
  });

  it("round-trips MessagePack extended JSON types", async () => {
    const json = JSON.stringify({
      bytes: { $binary: { type: "bytes", base64: "AP8=" } },
      big: { $binary: { type: "bigint", value: "9223372036854775807" } },
      map: {
        $binary: {
          type: "map",
          entries: [
            [1, "one"],
            ["two", 2],
          ],
        },
      },
      ext: {
        $binary: { type: "messagepack-extension", code: 7, base64: "AQI=" },
      },
      timestamp: {
        $binary: {
          type: "timestamp",
          seconds: "1700000000",
          nanoseconds: 123456789,
        },
      },
    });
    const encoded = conversion(
      await valueOf({ format: "messagepack", operation: "encode", json }),
    );
    const decoded = conversion(
      await valueOf({
        format: "messagepack",
        operation: "decode",
        encoding: "base64",
        binaryText: encoded.base64,
      }),
    );
    expect(JSON.parse(decoded.json)).toMatchObject(JSON.parse(json));
  });

  it("round-trips empty binary values", async () => {
    const json = JSON.stringify({
      bytes: { $binary: { type: "bytes", base64: "" } },
      ext: {
        $binary: { type: "messagepack-extension", code: 7, base64: "" },
      },
    });
    const encoded = conversion(
      await valueOf({ format: "messagepack", operation: "encode", json }),
    );
    const decoded = conversion(
      await valueOf({
        format: "messagepack",
        operation: "decode",
        encoding: "base64",
        binaryText: encoded.base64,
      }),
    );
    expect(JSON.parse(decoded.json)).toEqual(JSON.parse(json));
    expect(
      parseExtendedJson('{"$binary":{"type":"bytes","base64":""}}'),
    ).toEqual(new Uint8Array());
  });

  it("round-trips CBOR bytes, bigint, maps, tags, simple values, and special numbers", async () => {
    const json = JSON.stringify({
      bytes: { $binary: { type: "bytes", base64: "AQID" } },
      big: { $binary: { type: "bigint", value: "18446744073709551615" } },
      map: { $binary: { type: "map", entries: [[1, "one"]] } },
      tagged: { $binary: { type: "cbor-tag", tag: "100", value: "value" } },
      largeTag: {
        $binary: {
          type: "cbor-tag",
          tag: "18446744073709551615",
          value: true,
        },
      },
      simple: { $binary: { type: "cbor-simple", value: 5 } },
      special: { $binary: { type: "number", value: "NaN" } },
    });
    const encoded = conversion(
      await valueOf({ format: "cbor", operation: "encode", json }),
    );
    const decoded = conversion(
      await valueOf({
        format: "cbor",
        operation: "decode",
        encoding: "hex",
        binaryText: encoded.hex,
      }),
    );
    expect(JSON.parse(decoded.json)).toMatchObject(JSON.parse(json));

    const simple = conversion(
      await valueOf({
        format: "cbor",
        operation: "decode",
        encoding: "hex",
        binaryText: "e5",
      }),
    );
    expect(JSON.parse(simple.json)).toEqual({
      $binary: { type: "cbor-simple", value: 5 },
    });

    const taggedDate = conversion(
      await valueOf({
        format: "cbor",
        operation: "decode",
        encoding: "hex",
        binaryText: "c11a6553f100",
      }),
    );
    expect(JSON.parse(taggedDate.json)).toEqual({
      $binary: { type: "cbor-tag", tag: "1", value: 1700000000 },
    });
  });

  it("inspects every Protobuf wire type and rejects malformed fields", async () => {
    const bytes = Uint8Array.from([
      0x08, 0x96, 0x01, 0x11, 1, 0, 0, 0, 0, 0, 0, 0, 0x1a, 0x02, 0x08, 0x01,
      0x23, 0x28, 0x01, 0x24, 0x35, 1, 0, 0, 0,
    ]);
    const result = await valueOf({
      format: "protobuf",
      operation: "inspect-wire",
      encoding: "base64",
      binaryText: bytesToBase64(bytes),
    });
    expect(
      result.kind === "protobuf-wire" &&
        result.nodes.map((node) => node.wireType),
    ).toEqual([
      "varint",
      "fixed64",
      "length-delimited",
      "start-group",
      "fixed32",
    ]);
    const malformed = await executeSerialization({
      format: "protobuf",
      operation: "inspect-wire",
      encoding: "hex",
      binaryText: "0880",
    });
    expect(!malformed.ok && malformed.error.message).toContain(
      "Truncated varint",
    );
  });

  it("preserves marker-shaped ordinary objects and rejects duplicate map keys", () => {
    const ordinary = { $binary: { type: "bytes", base64: "AQ==" } };
    const source = toExtendedJson({ ordinary });
    expect(parseExtendedJson(source)).toEqual({ ordinary });
    expect(() =>
      parseExtendedJson(
        '{"$binary":{"type":"map","entries":[["x",1],["x",2]]}}',
      ),
    ).toThrow("Duplicate map keys");
  });
});
