export type NumberBaseBitWidth = 8 | 16 | 32 | 64;

export type BitwiseOperation =
  | "and"
  | "or"
  | "xor"
  | "not"
  | "left-shift"
  | "logical-right-shift"
  | "arithmetic-right-shift";

export type Ieee754Format = "binary32" | "binary64";

export type Ieee754Classification =
  "zero" | "subnormal" | "normal" | "infinity" | "nan";

export interface IntegerConversionRequest {
  mode: "integer";
  input: string;
  inputRadix: number;
  outputRadices?: number[];
}

export interface TwosComplementRequest {
  mode: "twos-complement";
  input: string;
  inputRadix: number;
  bitWidth: NumberBaseBitWidth;
}

export interface BinaryBitwiseRequest {
  mode: "bitwise";
  operation: "and" | "or" | "xor";
  left: string;
  right: string;
  inputRadix: number;
  bitWidth: NumberBaseBitWidth;
}

export interface NotBitwiseRequest {
  mode: "bitwise";
  operation: "not";
  left: string;
  inputRadix: number;
  bitWidth: NumberBaseBitWidth;
}

export interface ShiftBitwiseRequest {
  mode: "bitwise";
  operation: "left-shift" | "logical-right-shift" | "arithmetic-right-shift";
  left: string;
  inputRadix: number;
  bitWidth: NumberBaseBitWidth;
  shiftAmount: number;
}

export interface Ieee754EncodeRequest {
  mode: "ieee754";
  direction: "encode";
  format: Ieee754Format;
  value: string;
}

export interface Ieee754DecodeRequest {
  mode: "ieee754";
  direction: "decode";
  format: Ieee754Format;
  bits: string;
}

export type NumberBaseConverterRequest =
  | IntegerConversionRequest
  | TwosComplementRequest
  | BinaryBitwiseRequest
  | NotBitwiseRequest
  | ShiftBitwiseRequest
  | Ieee754EncodeRequest
  | Ieee754DecodeRequest;

export interface RadixConversion {
  radix: number;
  value: string;
}

export interface IntegerConversionResult {
  mode: "integer";
  decimal: string;
  conversions: RadixConversion[];
}

export interface FixedWidthIntegerResult {
  bitWidth: NumberBaseBitWidth;
  bitPattern: string;
  hexadecimal: string;
  unsignedDecimal: string;
  signedDecimal: string;
}

export interface TwosComplementResult extends FixedWidthIntegerResult {
  mode: "twos-complement";
}

export interface BitwiseResult extends FixedWidthIntegerResult {
  mode: "bitwise";
  operation: BitwiseOperation;
}

export interface Ieee754Result {
  mode: "ieee754";
  direction: "encode" | "decode";
  format: Ieee754Format;
  value: string;
  classification: Ieee754Classification;
  signBit: 0 | 1;
  exponentBits: string;
  fractionBits: string;
  unbiasedExponent: number | null;
  bitPattern: string;
  hexadecimal: string;
}

export type NumberBaseConverterResult =
  | IntegerConversionResult
  | TwosComplementResult
  | BitwiseResult
  | Ieee754Result;
