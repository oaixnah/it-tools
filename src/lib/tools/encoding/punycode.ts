import { toASCII, toUnicode } from "punycode/";

import type { EncodingOperation, PunycodeLabelMapping } from "./types";

const encoder = new TextEncoder();
const dotSeparators = /[.\u3002\uff0e\uff61]/;

function validateAsciiLabel(label: string) {
  if (!/^[a-z0-9-]+$/i.test(label)) {
    throw new Error(
      "Domain labels may contain only ASCII letters, digits, and hyphens after conversion.",
    );
  }
  if (label.startsWith("-") || label.endsWith("-")) {
    throw new Error("Domain labels cannot start or end with a hyphen.");
  }
  if (label.length > 63) {
    throw new Error("Each ASCII domain label is limited to 63 bytes.");
  }
}

function canonicalAce(label: string) {
  const lower = label.toLowerCase();
  let unicode: string;
  try {
    unicode = toUnicode(lower).normalize("NFC");
  } catch {
    throw new Error(`The label “${label}” is not valid Punycode.`);
  }
  const roundTrip = toASCII(unicode).toLowerCase();
  if (roundTrip !== lower || !lower.startsWith("xn--")) {
    throw new Error(`The label “${label}” is not canonical Punycode.`);
  }
  return unicode;
}

export function convertPunycode(source: string, operation: EncodingOperation) {
  const normalizedDots = source.replace(/[\u3002\uff0e\uff61]/g, ".");
  const trailingRoot = normalizedDots.endsWith(".");
  const body = trailingRoot ? normalizedDots.slice(0, -1) : normalizedDots;
  const labels = body.split(dotSeparators);
  if (labels.some((label) => label.length === 0)) {
    throw new Error("Domain names cannot contain empty labels.");
  }

  const warnings: string[] = [];
  if (normalizedDots !== source) {
    warnings.push("Unicode dot separators were normalized to ASCII dots.");
  }

  const mappings: PunycodeLabelMapping[] = labels.map((input) => {
    let output: string;
    let ascii: string;
    if (operation === "encode") {
      const normalized = input.normalize("NFC");
      if (normalized !== input) {
        warnings.push("Unicode labels were normalized to NFC before encoding.");
      }
      try {
        ascii = toASCII(normalized).toLowerCase();
      } catch {
        throw new Error(`The label “${input}” could not be encoded.`);
      }
      validateAsciiLabel(ascii);
      if (ascii.startsWith("xn--")) canonicalAce(ascii);
      output = ascii;
    } else {
      if ([...input].some((character) => character.codePointAt(0)! > 0x7f)) {
        throw new Error("Punycode decoding accepts ASCII domain labels only.");
      }
      ascii = input.toLowerCase();
      validateAsciiLabel(ascii);
      output = ascii.startsWith("xn--") ? canonicalAce(ascii) : input;
    }
    return {
      input,
      output,
      ace: ascii.startsWith("xn--"),
      asciiBytes: encoder.encode(ascii).byteLength,
    };
  });

  const asciiDomain =
    operation === "encode"
      ? mappings.map((mapping) => mapping.output).join(".")
      : labels.map((label) => label.toLowerCase()).join(".");
  if (encoder.encode(asciiDomain).byteLength > 253) {
    throw new Error(
      "A domain name is limited to 253 bytes excluding its root dot.",
    );
  }

  return {
    text:
      mappings.map((mapping) => mapping.output).join(".") +
      (trailingRoot ? "." : ""),
    labels: mappings,
    warnings: [...new Set(warnings)],
  };
}
