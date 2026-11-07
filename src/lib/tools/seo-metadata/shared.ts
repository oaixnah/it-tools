import type { SeoDiagnostic, SeoDiagnosticSummary } from "./types";

export function optionalText(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

export function parseHttpUrl(value: string) {
  try {
    const parsed = new URL(value);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      !parsed.hostname
    ) {
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

export function isHttpUrl(value: string) {
  return parseHttpUrl(value) !== undefined;
}

export function utf8Length(value: string) {
  return new TextEncoder().encode(value).length;
}

export function addDiagnostic(
  diagnostics: SeoDiagnostic[],
  code: string,
  severity: SeoDiagnostic["severity"],
  path: string,
  message: string,
) {
  diagnostics.push({ code, severity, path, message });
}

export function summarizeDiagnostics(
  diagnostics: SeoDiagnostic[],
): SeoDiagnosticSummary {
  return diagnostics.reduce(
    (summary, diagnostic) => {
      summary[diagnostic.severity === "error" ? "errors" : "warnings"] += 1;
      return summary;
    },
    { errors: 0, warnings: 0 },
  );
}
