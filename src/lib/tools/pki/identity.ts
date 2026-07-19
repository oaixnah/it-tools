import type {
  CsrGeneratorSanEntry,
  CsrGeneratorSubject,
} from "@/lib/tools/csr-generator/types";

export const pkiSubjectFields: Array<
  [keyof CsrGeneratorSubject, string, string]
> = [
  ["country", "C", "Country"],
  ["stateOrProvince", "ST", "State or province"],
  ["locality", "L", "Locality"],
  ["organization", "O", "Organization"],
  ["organizationalUnit", "OU", "Organizational unit"],
  ["commonName", "CN", "Common name"],
];

export function normalizePkiSubject(subject: CsrGeneratorSubject) {
  const normalized = { ...subject };
  for (const [field, , label] of pkiSubjectFields) {
    const value = subject[field].trim();
    if (value.length > 256) {
      throw new Error(`${label} is limited to 256 characters.`);
    }
    if (/\p{Cc}/u.test(value)) {
      throw new Error(`${label} must not contain control characters.`);
    }
    normalized[field] = value;
  }
  if (normalized.country && !/^[A-Za-z]{2}$/u.test(normalized.country)) {
    throw new Error("Country must contain exactly two ASCII letters.");
  }
  normalized.country = normalized.country.toUpperCase();
  return normalized;
}

function normalizeDns(value: string) {
  if (![...value].every((character) => character.codePointAt(0)! <= 0x7f)) {
    throw new Error("DNS names must use ASCII or Punycode.");
  }
  const normalized = value.toLowerCase();
  if (normalized.length > 253) {
    throw new Error("DNS names are limited to 253 characters.");
  }
  const hostname = normalized.startsWith("*.")
    ? normalized.slice(2)
    : normalized;
  if (normalized.includes("*") && !normalized.startsWith("*.")) {
    throw new Error(
      "A DNS wildcard is only allowed as the left-most '*.' label.",
    );
  }
  if (!hostname || hostname.startsWith(".") || hostname.endsWith(".")) {
    throw new Error("The DNS name is invalid.");
  }
  for (const label of hostname.split(".")) {
    if (
      label.length === 0 ||
      label.length > 63 ||
      !/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/u.test(label)
    ) {
      throw new Error("The DNS name contains an invalid label.");
    }
  }
  return normalized;
}

function normalizeIp(value: string) {
  if (value.includes("%")) {
    throw new Error("Scoped IP addresses are unsupported.");
  }
  if (value.includes(":")) {
    try {
      const parsed = new URL(`http://[${value}]/`);
      if (!parsed.hostname.includes(":")) throw new Error();
      return value.toLowerCase();
    } catch {
      throw new Error("The IPv6 address is invalid.");
    }
  }
  const parts = value.split(".");
  if (
    parts.length !== 4 ||
    parts.some(
      (part) =>
        !/^\d{1,3}$/u.test(part) || Number(part) < 0 || Number(part) > 255,
    )
  ) {
    throw new Error("The IPv4 address is invalid.");
  }
  return parts.map((part) => String(Number(part))).join(".");
}

function normalizeEmail(value: string) {
  if (value.length > 254) {
    throw new Error("Email SAN values are limited to 254 characters.");
  }
  if (!/^[\x21-\x7E]+@[A-Za-z0-9.-]+$/u.test(value)) {
    throw new Error("The email SAN must be one ASCII email address.");
  }
  const separator = value.lastIndexOf("@");
  const local = value.slice(0, separator);
  const domain = normalizeDns(value.slice(separator + 1));
  return `${local}@${domain}`;
}

function normalizeUrl(value: string) {
  if (value.length > 2048) {
    throw new Error("URI SAN values are limited to 2048 characters.");
  }
  if (!/^[A-Za-z][A-Za-z\d+.-]*:/u.test(value) || /\s/u.test(value)) {
    throw new Error("The URI SAN must be an absolute URI without whitespace.");
  }
  try {
    new URL(value);
  } catch {
    throw new Error("The URI SAN is invalid.");
  }
  return value;
}

export function normalizePkiSans(
  entries: CsrGeneratorSanEntry[],
  maxEntries: number,
  artifact: "CSR" | "certificate",
) {
  if (entries.length > maxEntries) {
    throw new RangeError(
      `A ${artifact} is limited to ${maxEntries} subject alternative names.`,
    );
  }
  const output: CsrGeneratorSanEntry[] = [];
  const seen = new Set<string>();
  for (const [index, entry] of entries.entries()) {
    const value = entry.value.trim();
    if (!value) throw new Error(`SAN entry ${index + 1} is empty.`);
    let normalized: string;
    switch (entry.type) {
      case "dns":
        normalized = normalizeDns(value);
        break;
      case "ip":
        normalized = normalizeIp(value);
        break;
      case "email":
        normalized = normalizeEmail(value);
        break;
      case "url":
        normalized = normalizeUrl(value);
        break;
      default:
        throw new Error(`SAN entry ${index + 1} has an unsupported type.`);
    }
    const identity = `${entry.type}:${normalized.toLowerCase()}`;
    if (seen.has(identity)) {
      throw new Error(`SAN entry ${index + 1} duplicates an earlier value.`);
    }
    seen.add(identity);
    output.push({ type: entry.type, value: normalized });
  }
  return output;
}

export function pkiName(subject: CsrGeneratorSubject) {
  return pkiSubjectFields.flatMap(([field, shortName]) =>
    subject[field] ? [{ [shortName]: [subject[field]] }] : [],
  );
}
