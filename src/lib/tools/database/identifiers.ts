import type { ToolError } from "@/lib/tools/types";
import type { DatabaseDialect } from "./types";

export type DatabaseIdentifierResult =
  { ok: true; value: string } | { ok: false; error: ToolError };

function identifierLengthError(
  value: string,
  dialect: DatabaseDialect,
): string | null {
  if (dialect === "postgresql") {
    return new TextEncoder().encode(value).byteLength > 63
      ? "PostgreSQL identifiers cannot exceed 63 UTF-8 bytes."
      : null;
  }
  const limit = dialect === "mysql" || dialect === "mariadb" ? 64 : 128;
  return Array.from(value).length > limit
    ? `Identifiers cannot exceed ${limit} Unicode characters for this dialect.`
    : null;
}

export function validateDatabaseIdentifier(
  value: unknown,
  dialect: DatabaseDialect,
  path: string,
): DatabaseIdentifierResult {
  if (typeof value !== "string")
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "An identifier must be text.",
        path,
      },
    };
  const normalized = value.trim();
  if (!normalized)
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "An identifier is required.",
        path,
      },
    };
  if (
    Array.from(normalized).some((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint <= 31 || codePoint === 127;
    })
  )
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Identifiers cannot contain control characters.",
        path,
      },
    };
  const lengthError = identifierLengthError(normalized, dialect);
  return lengthError
    ? {
        ok: false,
        error: { code: "LIMIT_EXCEEDED", message: lengthError, path },
      }
    : { ok: true, value: normalized };
}

export function quoteDatabaseIdentifier(
  value: string,
  dialect: DatabaseDialect,
) {
  if (dialect === "mysql" || dialect === "mariadb")
    return `\`${value.replaceAll("`", "``")}\``;
  if (dialect === "sqlserver") return `[${value.replaceAll("]", "]]")}]`;
  return `"${value.replaceAll('"', '""')}"`;
}
