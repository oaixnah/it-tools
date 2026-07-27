import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  BitwiseResult,
  FixedWidthIntegerResult,
  Ieee754Classification,
  Ieee754DecodeRequest,
  Ieee754EncodeRequest,
  Ieee754Format,
  Ieee754Result,
  IntegerConversionRequest,
  IntegerConversionResult,
  NumberBaseBitWidth,
  NumberBaseConverterRequest,
  NumberBaseConverterResult,
  TwosComplementRequest,
  TwosComplementResult,
} from "./types";

export const maximumIntegerBitLength = 4096;
export const defaultOutputRadices = [2, 8, 10, 16] as const;

const supportedBitWidths = new Set<number>([8, 16, 32, 64]);
const decimalNumberPattern =
  /^[+-]?(?:(?:\d+(?:\.\d*)?)|(?:\.\d+))(?:e[+-]?\d+)?$/iu;

function failure<Output>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function isRadix(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 2 && Number(value) <= 36;
}

function digitValue(character: string): number {
  const code = character.codePointAt(0)!;
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 90) return code - 65 + 10;
  if (code >= 97 && code <= 122) return code - 97 + 10;
  return -1;
}

function parseInteger(
  input: unknown,
  radix: unknown,
  path: string,
): ToolExecutionResult<bigint> {
  if (!isRadix(radix)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Radix must be an integer from 2 through 36.",
      "inputRadix",
    );
  }
  if (typeof input !== "string" || input.trim() === "") {
    return failure("EMPTY_INPUT", "Enter an integer value.", path);
  }

  const trimmed = input.trim();
  const negative = trimmed.startsWith("-");
  const hasSign = negative || trimmed.startsWith("+");
  const digits = hasSign ? trimmed.slice(1) : trimmed;
  if (digits === "") {
    return failure("INVALID_INPUT", "Enter digits after the sign.", path);
  }
  if (digits.length > maximumIntegerBitLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Integer values cannot exceed ${maximumIntegerBitLength} bits.`,
      path,
    );
  }

  let value = 0n;
  const bigRadix = BigInt(radix);
  for (const character of digits) {
    const digit = digitValue(character);
    if (digit < 0 || digit >= radix) {
      return failure(
        "INVALID_INPUT",
        `Digit "${character}" is not valid in base ${radix}.`,
        path,
      );
    }
    value = value * bigRadix + BigInt(digit);
  }
  if (value !== 0n && value.toString(2).length > maximumIntegerBitLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Integer values cannot exceed ${maximumIntegerBitLength} bits.`,
      path,
    );
  }
  return { ok: true, value: negative && value !== 0n ? -value : value };
}

function formatInteger(value: bigint, radix: number): string {
  const magnitude = (value < 0n ? -value : value).toString(radix).toUpperCase();
  return value < 0n ? `-${magnitude}` : magnitude;
}

function validateBitWidth(
  value: unknown,
): ToolExecutionResult<NumberBaseBitWidth> {
  if (!Number.isInteger(value) || !supportedBitWidths.has(value as number)) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Bit width must be 8, 16, 32, or 64.",
      "bitWidth",
    );
  }
  return { ok: true, value: value as NumberBaseBitWidth };
}

function fixedWidthBounds(bitWidth: NumberBaseBitWidth) {
  const modulus = 1n << BigInt(bitWidth);
  return {
    modulus,
    mask: modulus - 1n,
    signedMinimum: -(1n << BigInt(bitWidth - 1)),
    unsignedMaximum: modulus - 1n,
  };
}

function toFixedWidth(
  value: bigint,
  bitWidth: NumberBaseBitWidth,
  path: string,
): ToolExecutionResult<bigint> {
  const { modulus, signedMinimum, unsignedMaximum } =
    fixedWidthBounds(bitWidth);
  if (value < signedMinimum || value > unsignedMaximum) {
    return failure(
      "LIMIT_EXCEEDED",
      `Value does not fit in a ${bitWidth}-bit signed or unsigned integer.`,
      path,
    );
  }
  return { ok: true, value: value < 0n ? modulus + value : value };
}

function describeFixedWidth(
  unsigned: bigint,
  bitWidth: NumberBaseBitWidth,
): FixedWidthIntegerResult {
  const { modulus } = fixedWidthBounds(bitWidth);
  const signMask = 1n << BigInt(bitWidth - 1);
  return {
    bitWidth,
    bitPattern: unsigned.toString(2).padStart(bitWidth, "0"),
    hexadecimal: unsigned
      .toString(16)
      .toUpperCase()
      .padStart(bitWidth / 4, "0"),
    unsignedDecimal: unsigned.toString(10),
    signedDecimal: (unsigned & signMask
      ? unsigned - modulus
      : unsigned
    ).toString(10),
  };
}

function convertInteger(
  request: IntegerConversionRequest,
): ToolExecutionResult<IntegerConversionResult> {
  const parsed = parseInteger(request.input, request.inputRadix, "input");
  if (!parsed.ok) return parsed;

  const outputRadices = request.outputRadices ?? [...defaultOutputRadices];
  if (!Array.isArray(outputRadices) || outputRadices.length === 0) {
    return failure(
      "INVALID_INPUT",
      "Choose at least one output radix.",
      "outputRadices",
    );
  }
  for (const [index, radix] of outputRadices.entries()) {
    if (!isRadix(radix)) {
      return failure(
        "UNSUPPORTED_VALUE",
        "Every output radix must be an integer from 2 through 36.",
        `outputRadices[${index}]`,
      );
    }
  }

  return {
    ok: true,
    value: {
      mode: "integer",
      decimal: parsed.value.toString(10),
      conversions: outputRadices.map((radix) => ({
        radix,
        value: formatInteger(parsed.value, radix),
      })),
    },
  };
}

function convertTwosComplement(
  request: TwosComplementRequest,
): ToolExecutionResult<TwosComplementResult> {
  const bitWidth = validateBitWidth(request.bitWidth);
  if (!bitWidth.ok) return bitWidth;
  const parsed = parseInteger(request.input, request.inputRadix, "input");
  if (!parsed.ok) return parsed;
  const unsigned = toFixedWidth(parsed.value, bitWidth.value, "input");
  if (!unsigned.ok) return unsigned;
  return {
    ok: true,
    value: {
      mode: "twos-complement",
      ...describeFixedWidth(unsigned.value, bitWidth.value),
    },
  };
}

function convertBitwise(
  request: Extract<NumberBaseConverterRequest, { mode: "bitwise" }>,
): ToolExecutionResult<BitwiseResult> {
  const bitWidth = validateBitWidth(request.bitWidth);
  if (!bitWidth.ok) return bitWidth;
  const left = parseInteger(request.left, request.inputRadix, "left");
  if (!left.ok) return left;
  const fixedLeft = toFixedWidth(left.value, bitWidth.value, "left");
  if (!fixedLeft.ok) return fixedLeft;

  const { mask, modulus } = fixedWidthBounds(bitWidth.value);
  let result: bigint;
  if (
    request.operation === "left-shift" ||
    request.operation === "logical-right-shift" ||
    request.operation === "arithmetic-right-shift"
  ) {
    if (
      !Number.isInteger(request.shiftAmount) ||
      request.shiftAmount < 0 ||
      request.shiftAmount >= bitWidth.value
    ) {
      return failure(
        "INVALID_INPUT",
        `Shift amount must be an integer from 0 through ${bitWidth.value - 1}.`,
        "shiftAmount",
      );
    }
    const shift = BigInt(request.shiftAmount);
    if (request.operation === "left-shift") {
      result = (fixedLeft.value << shift) & mask;
    } else if (request.operation === "logical-right-shift") {
      result = fixedLeft.value >> shift;
    } else {
      const signMask = 1n << BigInt(bitWidth.value - 1);
      const signed =
        fixedLeft.value & signMask
          ? fixedLeft.value - modulus
          : fixedLeft.value;
      result = (signed >> shift) & mask;
    }
  } else if (request.operation === "not") {
    result = ~fixedLeft.value & mask;
  } else if (
    request.operation === "and" ||
    request.operation === "or" ||
    request.operation === "xor"
  ) {
    const right = parseInteger(request.right, request.inputRadix, "right");
    if (!right.ok) return right;
    const fixedRight = toFixedWidth(right.value, bitWidth.value, "right");
    if (!fixedRight.ok) return fixedRight;
    result =
      request.operation === "and"
        ? fixedLeft.value & fixedRight.value
        : request.operation === "or"
          ? fixedLeft.value | fixedRight.value
          : fixedLeft.value ^ fixedRight.value;
  } else {
    return failure(
      "UNSUPPORTED_VALUE",
      "Unsupported bitwise operation.",
      "operation",
    );
  }

  return {
    ok: true,
    value: {
      mode: "bitwise",
      operation: request.operation,
      ...describeFixedWidth(result, bitWidth.value),
    },
  };
}

function ieee754Layout(format: Ieee754Format) {
  return format === "binary32"
    ? {
        byteLength: 4,
        exponentLength: 8,
        fractionLength: 23,
        exponentBias: 127,
      }
    : {
        byteLength: 8,
        exponentLength: 11,
        fractionLength: 52,
        exponentBias: 1023,
      };
}

function validateIeee754Format(
  format: unknown,
): ToolExecutionResult<Ieee754Format> {
  if (format !== "binary32" && format !== "binary64") {
    return failure(
      "UNSUPPORTED_VALUE",
      "IEEE-754 format must be binary32 or binary64.",
      "format",
    );
  }
  return { ok: true, value: format };
}

function parseDecimalNumber(value: unknown): ToolExecutionResult<number> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure(
      "EMPTY_INPUT",
      "Enter a decimal floating-point value.",
      "value",
    );
  }
  const normalized = value.trim();
  if (normalized === "NaN") return { ok: true, value: Number.NaN };
  if (normalized === "Infinity" || normalized === "+Infinity") {
    return { ok: true, value: Number.POSITIVE_INFINITY };
  }
  if (normalized === "-Infinity") {
    return { ok: true, value: Number.NEGATIVE_INFINITY };
  }
  if (!decimalNumberPattern.test(normalized)) {
    return failure(
      "INVALID_INPUT",
      "Enter a decimal number, Infinity, -Infinity, or NaN.",
      "value",
    );
  }
  const parsed = Number(normalized);
  if (Number.isNaN(parsed)) {
    return failure("INVALID_INPUT", "The decimal value is invalid.", "value");
  }
  return { ok: true, value: parsed };
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes]
    .map((byte) => byte.toString(16).toUpperCase().padStart(2, "0"))
    .join("");
}

function hexToBytes(value: string): Uint8Array {
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function canonicalNanHex(format: Ieee754Format): string {
  return format === "binary32" ? "7FC00000" : "7FF8000000000000";
}

function encodeIeee754(
  request: Ieee754EncodeRequest,
): ToolExecutionResult<Ieee754Result> {
  const format = validateIeee754Format(request.format);
  if (!format.ok) return format;
  const number = parseDecimalNumber(request.value);
  if (!number.ok) return number;

  const { byteLength } = ieee754Layout(format.value);
  let hexadecimal: string;
  let representedValue = number.value;
  if (Number.isNaN(number.value)) {
    hexadecimal = canonicalNanHex(format.value);
  } else {
    const buffer = new ArrayBuffer(byteLength);
    const view = new DataView(buffer);
    if (format.value === "binary32") {
      view.setFloat32(0, number.value, false);
      representedValue = view.getFloat32(0, false);
    } else {
      view.setFloat64(0, number.value, false);
      representedValue = view.getFloat64(0, false);
    }
    hexadecimal = bytesToHex(new Uint8Array(buffer));
  }
  return describeIeee754(format.value, hexadecimal, "encode", representedValue);
}

function decodeIeee754(
  request: Ieee754DecodeRequest,
): ToolExecutionResult<Ieee754Result> {
  const format = validateIeee754Format(request.format);
  if (!format.ok) return format;
  if (typeof request.bits !== "string" || request.bits.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a hexadecimal bit pattern.", "bits");
  }
  const hexadecimal = request.bits.trim().replace(/^0x/iu, "").toUpperCase();
  const expectedLength = ieee754Layout(format.value).byteLength * 2;
  if (
    hexadecimal.length !== expectedLength ||
    !/^[0-9A-F]+$/u.test(hexadecimal)
  ) {
    return failure(
      "INVALID_INPUT",
      `A ${format.value} pattern must contain exactly ${expectedLength} hexadecimal digits.`,
      "bits",
    );
  }
  const bytes = hexToBytes(hexadecimal);
  const view = new DataView(bytes.buffer);
  const value =
    format.value === "binary32"
      ? view.getFloat32(0, false)
      : view.getFloat64(0, false);
  return describeIeee754(format.value, hexadecimal, "decode", value);
}

function formatIeee754Value(value: number): string {
  if (Number.isNaN(value)) return "NaN";
  if (value === Number.POSITIVE_INFINITY) return "Infinity";
  if (value === Number.NEGATIVE_INFINITY) return "-Infinity";
  if (Object.is(value, -0)) return "-0";
  return value.toString();
}

function classifyIeee754(
  exponentBits: string,
  fractionBits: string,
): Ieee754Classification {
  const exponentIsZero = !exponentBits.includes("1");
  const exponentIsOnes = !exponentBits.includes("0");
  const fractionIsZero = !fractionBits.includes("1");
  if (exponentIsZero) return fractionIsZero ? "zero" : "subnormal";
  if (exponentIsOnes) return fractionIsZero ? "infinity" : "nan";
  return "normal";
}

function describeIeee754(
  format: Ieee754Format,
  hexadecimal: string,
  direction: "encode" | "decode",
  value: number,
): ToolExecutionResult<Ieee754Result> {
  const layout = ieee754Layout(format);
  const bitPattern = [...hexToBytes(hexadecimal)]
    .map((byte) => byte.toString(2).padStart(8, "0"))
    .join("");
  const signBit = bitPattern[0] === "1" ? 1 : 0;
  const exponentBits = bitPattern.slice(1, 1 + layout.exponentLength);
  const fractionBits = bitPattern.slice(1 + layout.exponentLength);
  const classification = classifyIeee754(exponentBits, fractionBits);
  const rawExponent = Number.parseInt(exponentBits, 2);
  const unbiasedExponent =
    classification === "normal"
      ? rawExponent - layout.exponentBias
      : classification === "subnormal"
        ? 1 - layout.exponentBias
        : null;

  return {
    ok: true,
    value: {
      mode: "ieee754",
      direction,
      format,
      value: formatIeee754Value(value),
      classification,
      signBit,
      exponentBits,
      fractionBits,
      unbiasedExponent,
      bitPattern,
      hexadecimal,
    },
  };
}

export function convertNumberBase(
  request: NumberBaseConverterRequest,
): ToolExecutionResult<NumberBaseConverterResult> {
  if (!request || typeof request !== "object") {
    return failure("INVALID_INPUT", "Enter a conversion request.", "request");
  }
  if (request.mode === "integer") return convertInteger(request);
  if (request.mode === "twos-complement") {
    return convertTwosComplement(request);
  }
  if (request.mode === "bitwise") return convertBitwise(request);
  if (request.mode === "ieee754") {
    if (request.direction === "encode") return encodeIeee754(request);
    if (request.direction === "decode") return decodeIeee754(request);
    return failure(
      "UNSUPPORTED_VALUE",
      "IEEE-754 direction must be encode or decode.",
      "direction",
    );
  }
  return failure("UNSUPPORTED_VALUE", "Unsupported conversion mode.", "mode");
}
