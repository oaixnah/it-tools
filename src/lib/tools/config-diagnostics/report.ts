import type {
  ConfigDiagnostic,
  ConfigDiagnosticSummary,
  RedactedConfigReportInput,
} from "./types";

export function summarizeConfigDiagnostics(
  diagnostics: readonly ConfigDiagnostic[],
): ConfigDiagnosticSummary {
  const summary = {
    total: diagnostics.length,
    errors: 0,
    warnings: 0,
    info: 0,
  };
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity === "error") summary.errors += 1;
    else if (diagnostic.severity === "warning") summary.warnings += 1;
    else summary.info += 1;
  }
  return summary;
}

function diagnosticLocation(diagnostic: ConfigDiagnostic) {
  if (diagnostic.location) {
    return `line ${diagnostic.location.line}, column ${diagnostic.location.column}`;
  }
  if (diagnostic.path) return diagnostic.path;
  return "global";
}

export function buildRedactedConfigReport(
  input: RedactedConfigReportInput,
): string {
  const lines = [
    input.title,
    "",
    "Summary:",
    `${input.itemLabel}: ${input.items.length}`,
    `Errors: ${input.summary.errors}`,
    `Warnings: ${input.summary.warnings}`,
    `Info: ${input.summary.info}`,
    "",
    `${input.itemLabel}:`,
    ...(input.items.length
      ? input.items.map((item) => {
          const annotations = item.annotations?.length
            ? ` (${item.annotations.join(", ")})`
            : "";
          return `- line ${item.line}: ${item.label}=[REDACTED]${annotations}`;
        })
      : ["- none"]),
    "",
    "Diagnostics:",
    ...(input.diagnostics.length
      ? input.diagnostics.map(
          (diagnostic) =>
            `- [${diagnostic.severity.toUpperCase()}] [${diagnostic.code}] ${diagnosticLocation(diagnostic)}: ${diagnostic.message}`,
        )
      : ["- none"]),
  ];
  return lines.join("\n");
}
