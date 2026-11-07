export const maxSerializationInputBytes = 5 * 1024 * 1024;
export const maxSerializationOutputBytes = 50 * 1024 * 1024;
export const maxSerializationSchemaBytes = 1024 * 1024;
export const maxSerializationSchemaFiles = 64;
export const maxSerializationDepth = 64;
export const maxSerializationNodes = 100_000;

export type SerializationFormat = "protobuf" | "messagepack" | "cbor";
export type SerializationOperation = "encode" | "decode" | "inspect-wire";
export type BinaryTextEncoding = "hex" | "base64" | "file";

export interface ProtoSchemaFile {
  path: string;
  source: string;
}

export interface ProtobufOptions {
  schemas: ProtoSchemaFile[];
  rootPath: string;
  messageType: string;
  delimited?: boolean;
}

export type SerializationRequest =
  | {
      format: SerializationFormat;
      operation: "encode";
      json: string;
      protobuf?: ProtobufOptions;
    }
  | {
      format: SerializationFormat;
      operation: "decode";
      encoding: BinaryTextEncoding;
      binaryText?: string;
      bytes?: Uint8Array;
      sourceName?: string;
      protobuf?: ProtobufOptions;
    }
  | {
      format: "protobuf";
      operation: "inspect-wire";
      encoding: BinaryTextEncoding;
      binaryText?: string;
      bytes?: Uint8Array;
      sourceName?: string;
    };

export type ProtobufWireType =
  | "varint"
  | "fixed64"
  | "length-delimited"
  | "start-group"
  | "end-group"
  | "fixed32";

export interface ProtobufWireNode {
  fieldNumber: number;
  wireType: ProtobufWireType;
  offset: number;
  endOffset: number;
  value?: string;
  hex?: string;
  base64?: string;
  utf8?: string;
  children?: ProtobufWireNode[];
  possibleNested?: ProtobufWireNode[];
}

export interface SerializationStats {
  inputBytes: number;
  outputBytes: number;
}

export type SerializationResponse =
  | {
      kind: "conversion";
      format: SerializationFormat;
      operation: "encode" | "decode";
      json: string;
      bytes: Uint8Array;
      hex: string;
      base64: string;
      fileName: string;
      mimeType: string;
      warnings: string[];
      stats: SerializationStats;
    }
  | {
      kind: "protobuf-wire";
      format: "protobuf";
      operation: "inspect-wire";
      bytes: Uint8Array;
      hex: string;
      base64: string;
      nodes: ProtobufWireNode[];
      warnings: string[];
      stats: SerializationStats;
    };
