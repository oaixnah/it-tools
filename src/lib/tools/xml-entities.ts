const namedEntities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

export function decodeXmlCharacterReferences(value: string): string {
  if (!value.includes("&")) return value;
  return value.replace(
    /&(?:#(\d+)|#[xX]([\da-fA-F]+)|(amp|lt|gt|quot|apos));/gu,
    (
      match,
      decimal: string | undefined,
      hexadecimal: string | undefined,
      named: string | undefined,
    ) => {
      if (named) return namedEntities[named] ?? match;
      const codePoint = decimal
        ? Number.parseInt(decimal, 10)
        : Number.parseInt(hexadecimal!, 16);
      if (
        !Number.isSafeInteger(codePoint) ||
        codePoint < 0 ||
        codePoint > 0x10ffff ||
        (codePoint >= 0xd800 && codePoint <= 0xdfff)
      ) {
        return match;
      }
      return String.fromCodePoint(codePoint);
    },
  );
}

export function decodeXmlEntityValues<T>(value: T): T {
  if (typeof value === "string") {
    return decodeXmlCharacterReferences(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => decodeXmlEntityValues(entry)) as T;
  }
  if (value && typeof value === "object") {
    const decoded: Record<string, unknown> = Object.create(null);
    for (const [key, entry] of Object.entries(value)) {
      decoded[key] = decodeXmlEntityValues(entry);
    }
    return decoded as T;
  }
  return value;
}
