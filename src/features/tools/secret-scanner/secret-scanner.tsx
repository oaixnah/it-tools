"use client";

import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  secretScannerCopyFor,
  secretScannerLabelsFor,
} from "@/lib/i18n/tool-copy/secret-scanner";
import { scanSecrets } from "@/lib/tools/sensitive-data/scan";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  maximumVisibleSensitiveDataFindings,
  SensitiveDataScanner,
} from "../sensitive-data-scanner/sensitive-data-scanner";

const sample = [
  "# Synthetic examples — not real credentials",
  "Authorization: Bearer demo-bearer-token-123456",
  'API_TOKEN="demo-assigned-secret-456"',
  "connect(postgresql://demo:demo-password@example.test/app)",
  "JWT=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.demo-signature",
].join("\n");

const filePolicy = {
  extensions: [".txt", ".log", ".json", ".env", ".yaml", ".yml"],
  mimeTypes: [
    "text/plain",
    "application/json",
    "application/yaml",
    "text/yaml",
  ],
} as const satisfies StrictTextFilePolicy;

export function SecretScanner({ locale }: { locale: Locale }) {
  const copy = secretScannerCopyFor(locale);
  return (
    <SensitiveDataScanner
      locale={locale}
      copy={{
        ...copy,
        showing: formatLocalizedCopy(copy.showing, {
          maxVisible: maximumVisibleSensitiveDataFindings,
        }),
      }}
      sample={sample}
      sourceId="secret-scanner-source"
      resultTestId="secret-scan-result"
      filePolicy={filePolicy}
      labels={secretScannerLabelsFor(locale)}
      scan={scanSecrets}
      metrics={(report) => {
        const high = report.findings.filter(
          (finding) => finding.confidence === "high",
        ).length;
        return [
          [copy.findings, report.findingCount],
          [copy.high, high],
          [copy.candidates, report.findingCount - high],
        ];
      }}
    />
  );
}
