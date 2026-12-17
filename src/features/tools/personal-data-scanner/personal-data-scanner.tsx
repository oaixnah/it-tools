"use client";

import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  personalDataScannerCopyFor,
  personalDataScannerLabelsFor,
} from "@/lib/i18n/tool-copy/personal-data-scanner";
import { scanPersonalData } from "@/lib/tools/sensitive-data/scan";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import {
  maximumVisibleSensitiveDataFindings,
  SensitiveDataScanner,
} from "../sensitive-data-scanner/sensitive-data-scanner";

const sample = [
  "# Synthetic format examples — not real personal data",
  "Email: demo.person@example.test",
  "Card candidate: 4111 1111 1111 1111",
  "International phone candidate: +44 (20) 7946 0958",
  "IPv4 candidate: 192.0.2.42",
].join("\n");

const filePolicy = {
  extensions: [".txt", ".log", ".json", ".csv", ".tsv"],
  mimeTypes: [
    "text/plain",
    "application/json",
    "text/csv",
    "text/tab-separated-values",
  ],
} as const satisfies StrictTextFilePolicy;

export function PersonalDataScanner({ locale }: { locale: Locale }) {
  const copy = personalDataScannerCopyFor(locale);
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
      sourceId="personal-data-scanner-source"
      resultTestId="personal-data-scan-result"
      filePolicy={filePolicy}
      labels={personalDataScannerLabelsFor(locale)}
      scan={scanPersonalData}
      metrics={(report) => [
        [copy.findings, report.findingCount],
        [copy.lines, report.lineCount],
        [copy.bytes, report.inputBytes],
      ]}
    />
  );
}
