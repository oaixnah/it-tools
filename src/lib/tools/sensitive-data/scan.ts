import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumSensitiveDataFindings,
  maximumSensitiveDataInputBytes,
  maximumSensitiveDataLines,
  maximumSensitiveDataOutputBytes,
  maximumSensitiveDataReportBytes,
  type PersonalDataScanResult,
  type SecretScanResult,
  type SensitiveDataConfidence,
  type SensitiveDataFinding,
  type SensitiveDataKind,
  type SensitiveDataLocation,
  type SensitiveDataRedactionResult,
} from "./types";

interface RawFinding {
  startOffset: number;
  endOffset: number;
  kind: SensitiveDataKind;
  rule: string;
  confidence: SensitiveDataConfidence;
  priority: number;
}

function fail(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path = "source",
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function lineStarts(source: string) {
  const starts = [0];
  for (let index = 0; index < source.length; index += 1)
    if (source[index] === "\n") starts.push(index + 1);
  return starts;
}

function positionAt(starts: readonly number[], offset: number) {
  let low = 0;
  let high = starts.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (starts[middle]! <= offset) low = middle + 1;
    else high = middle - 1;
  }
  const lineIndex = Math.max(0, high);
  return {
    line: lineIndex + 1,
    column: offset - starts[lineIndex]! + 1,
  };
}

function locate(
  starts: readonly number[],
  startOffset: number,
  endOffset: number,
): SensitiveDataLocation {
  const start = positionAt(starts, startOffset);
  const end = positionAt(starts, endOffset);
  return {
    startOffset,
    endOffset,
    startLine: start.line,
    startColumn: start.column,
    endLine: end.line,
    endColumn: end.column,
  };
}

function addCapture(
  findings: RawFinding[],
  match: RegExpExecArray,
  value: string | undefined,
  definition: Omit<RawFinding, "startOffset" | "endOffset">,
) {
  if (!value || match.index === undefined) return;
  const relativeOffset = match[0].lastIndexOf(value);
  if (relativeOffset < 0) return;
  findings.push({
    ...definition,
    startOffset: match.index + relativeOffset,
    endOffset: match.index + relativeOffset + value.length,
  });
}

function collectPattern(
  source: string,
  pattern: RegExp,
  findings: RawFinding[],
  capture: (match: RegExpExecArray) => string | undefined,
  definition: Omit<RawFinding, "startOffset" | "endOffset">,
) {
  for (const match of source.matchAll(pattern)) {
    addCapture(findings, match, capture(match), definition);
    if (findings.length > maximumSensitiveDataFindings * 5) break;
  }
}

function decodeBase64UrlJson(value: string) {
  try {
    const normalized = value.replace(/-/gu, "+").replace(/_/gu, "/");
    const padding = "=".repeat((4 - (normalized.length % 4)) % 4);
    const decoded = atob(`${normalized}${padding}`);
    const bytes = Uint8Array.from(decoded, (character) =>
      character.charCodeAt(0),
    );
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return Boolean(
      parsed && typeof parsed === "object" && !Array.isArray(parsed),
    );
  } catch {
    return false;
  }
}

function collectJwtCandidates(source: string, findings: RawFinding[]) {
  const pattern =
    /\beyJ[A-Za-z0-9_-]{2,}\.[A-Za-z0-9_-]{2,}\.[A-Za-z0-9_-]*\b/gu;
  for (const match of source.matchAll(pattern)) {
    const token = match[0];
    const segments = token.split(".");
    if (
      match.index === undefined ||
      !decodeBase64UrlJson(segments[0]!) ||
      !decodeBase64UrlJson(segments[1]!)
    )
      continue;
    findings.push({
      startOffset: match.index,
      endOffset: match.index + token.length,
      kind: "jwt",
      rule: "compact-jwt",
      confidence: "candidate",
      priority: 4,
    });
    if (findings.length > maximumSensitiveDataFindings * 5) break;
  }
}

function collectSecretFindings(source: string) {
  const findings: RawFinding[] = [];
  collectPattern(
    source,
    /-----BEGIN ((?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY)-----[\s\S]*?-----END \1-----/gu,
    findings,
    (match) => match[0],
    {
      kind: "private-key",
      rule: "private-key-pem",
      confidence: "high",
      priority: 0,
    },
  );
  collectPattern(
    source,
    /\bAuthorization\s*[:=]\s*Bearer\s+([A-Za-z0-9._~+/=-]{8,})/giu,
    findings,
    (match) => match[1],
    {
      kind: "bearer-token",
      rule: "authorization-bearer",
      confidence: "high",
      priority: 1,
    },
  );
  collectPattern(
    source,
    /\b(?=[A-Za-z_])[A-Za-z0-9_.-]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|ACCESS_KEY|PRIVATE_KEY|CREDENTIALS?)[A-Za-z0-9_.-]*\s*[:=]\s*(?:"([^"\r\n]{4,})"|'([^'\r\n]{4,})'|([^\s,;#}\]]{4,}))/giu,
    findings,
    (match) => match[1] ?? match[2] ?? match[3],
    {
      kind: "sensitive-assignment",
      rule: "sensitive-name-assignment",
      confidence: "high",
      priority: 3,
    },
  );
  collectPattern(
    source,
    /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps|https?):\/\/[^:\s/@]+:([^@\s/]+)@/giu,
    findings,
    (match) => match[1],
    {
      kind: "credential-uri",
      rule: "uri-userinfo-password",
      confidence: "high",
      priority: 2,
    },
  );
  collectJwtCandidates(source, findings);
  return findings;
}

function isValidEmailCandidate(value: string) {
  const [local, domain, ...extra] = value.split("@");
  if (!local || !domain || extra.length > 0 || local.length > 64) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes(".."))
    return false;
  return value.length <= 254;
}

function passesLuhn(value: string) {
  const digits = value.replace(/[ -]/gu, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let doubleDigit = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

function isStrictIpv4(value: string) {
  return value
    .split(".")
    .every(
      (octet) => /^(?:0|[1-9]\d{0,2})$/u.test(octet) && Number(octet) <= 255,
    );
}

function collectPersonalDataFindings(source: string) {
  const findings: RawFinding[] = [];
  collectPattern(
    source,
    /(?<![A-Za-z0-9.!#$%&'*+/=?^_`{|}~-])([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+)(?![A-Za-z0-9-])/gu,
    findings,
    (match) => (isValidEmailCandidate(match[1]!) ? match[1] : undefined),
    {
      kind: "email",
      rule: "email-address-candidate",
      confidence: "candidate",
      priority: 5,
    },
  );
  collectPattern(
    source,
    /(?<!\d)((?:\d[ -]?){12,18}\d)(?!\d)/gu,
    findings,
    (match) => (passesLuhn(match[1]!) ? match[1] : undefined),
    {
      kind: "payment-card",
      rule: "luhn-payment-card-candidate",
      confidence: "candidate",
      priority: 6,
    },
  );
  collectPattern(
    source,
    /(?<![\w+])(\+(?:\d[ ().-]{0,2}){7,14}\d)(?!\d)/gu,
    findings,
    (match) => match[1],
    {
      kind: "international-phone",
      rule: "explicit-international-phone-candidate",
      confidence: "candidate",
      priority: 7,
    },
  );
  collectPattern(
    source,
    /(?<![\d.])((?:\d{1,3}\.){3}\d{1,3})(?![\d.])/gu,
    findings,
    (match) => (isStrictIpv4(match[1]!) ? match[1] : undefined),
    {
      kind: "ipv4",
      rule: "strict-ipv4-address",
      confidence: "candidate",
      priority: 8,
    },
  );
  return findings;
}

function normalizeFindings(source: string, candidates: RawFinding[]) {
  const starts = lineStarts(source);
  const ordered = [...candidates].sort(
    (left, right) =>
      left.startOffset - right.startOffset ||
      right.endOffset -
        right.startOffset -
        (left.endOffset - left.startOffset) ||
      left.priority - right.priority ||
      left.rule.localeCompare(right.rule),
  );
  const accepted: RawFinding[] = [];
  for (const candidate of ordered) {
    const previous = accepted.at(-1);
    if (previous && candidate.startOffset < previous.endOffset) continue;
    accepted.push(candidate);
  }
  const truncated = accepted.length > maximumSensitiveDataFindings;
  const findings: SensitiveDataFinding[] = accepted
    .slice(0, maximumSensitiveDataFindings)
    .map((finding, index) => ({
      id: `finding-${index + 1}`,
      kind: finding.kind,
      rule: finding.rule,
      confidence: finding.confidence,
      ...locate(starts, finding.startOffset, finding.endOffset),
    }));
  return { findings, truncated, lineCount: starts.length };
}

export function scanSecrets(
  source: unknown,
): ToolExecutionResult<SecretScanResult> {
  if (typeof source !== "string")
    return fail("INVALID_INPUT", "Secret scan input must be text.");
  if (source.trim() === "")
    return fail("EMPTY_INPUT", "Enter text to scan for secrets.");
  if (source.includes("\0"))
    return fail("INVALID_INPUT", "Secret scan input cannot contain NUL bytes.");
  const inputBytes = new TextEncoder().encode(source).byteLength;
  if (inputBytes > maximumSensitiveDataInputBytes)
    return fail("LIMIT_EXCEEDED", "Secret scan input cannot exceed 1 MiB.");
  const lineCount = source.split("\n").length;
  if (lineCount > maximumSensitiveDataLines)
    return fail(
      "LIMIT_EXCEEDED",
      "Secret scan input cannot exceed 100,000 lines.",
    );
  const normalized = normalizeFindings(source, collectSecretFindings(source));
  const counts: Partial<Record<SensitiveDataKind, number>> = {};
  for (const finding of normalized.findings)
    counts[finding.kind] = (counts[finding.kind] ?? 0) + 1;
  const report = {
    schemaVersion: 1 as const,
    scanKind: "secret" as const,
    findingCount: normalized.findings.length,
    truncated: normalized.truncated,
    inputBytes,
    lineCount: normalized.lineCount,
    counts,
    findings: normalized.findings,
  };
  const reportJson = `${JSON.stringify(report, null, 2)}\n`;
  const outputBytes = new TextEncoder().encode(reportJson).byteLength;
  if (outputBytes > maximumSensitiveDataReportBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "The secret scan report exceeds the 4 MiB output limit.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      report,
      reportJson,
      outputBytes,
      fileName: "secret-scan-report.json",
    },
  };
}

export function scanPersonalData(
  source: unknown,
): ToolExecutionResult<PersonalDataScanResult> {
  if (typeof source !== "string")
    return fail("INVALID_INPUT", "Personal data scan input must be text.");
  if (source.trim() === "")
    return fail("EMPTY_INPUT", "Enter text to scan for personal data.");
  if (source.includes("\0"))
    return fail(
      "INVALID_INPUT",
      "Personal data scan input cannot contain NUL bytes.",
    );
  const inputBytes = new TextEncoder().encode(source).byteLength;
  if (inputBytes > maximumSensitiveDataInputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Personal data scan input cannot exceed 1 MiB.",
    );
  const lineCount = source.split("\n").length;
  if (lineCount > maximumSensitiveDataLines)
    return fail(
      "LIMIT_EXCEEDED",
      "Personal data scan input cannot exceed 100,000 lines.",
    );
  const normalized = normalizeFindings(
    source,
    collectPersonalDataFindings(source),
  );
  const counts: Partial<Record<SensitiveDataKind, number>> = {};
  for (const finding of normalized.findings)
    counts[finding.kind] = (counts[finding.kind] ?? 0) + 1;
  const report = {
    schemaVersion: 1 as const,
    scanKind: "personal-data" as const,
    findingCount: normalized.findings.length,
    truncated: normalized.truncated,
    inputBytes,
    lineCount: normalized.lineCount,
    counts,
    findings: normalized.findings,
  };
  const reportJson = `${JSON.stringify(report, null, 2)}\n`;
  const outputBytes = new TextEncoder().encode(reportJson).byteLength;
  if (outputBytes > maximumSensitiveDataReportBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "The personal data scan report exceeds the 4 MiB output limit.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      report,
      reportJson,
      outputBytes,
      fileName: "personal-data-scan-report.json",
    },
  };
}

const redactionPlaceholders: Record<SensitiveDataKind, string> = {
  "private-key": "[REDACTED_PRIVATE_KEY]",
  "bearer-token": "[REDACTED_BEARER_TOKEN]",
  "sensitive-assignment": "[REDACTED_SECRET]",
  "credential-uri": "[REDACTED_URI_PASSWORD]",
  jwt: "[REDACTED_JWT]",
  email: "[REDACTED_EMAIL]",
  "payment-card": "[REDACTED_PAYMENT_CARD]",
  "international-phone": "[REDACTED_PHONE]",
  ipv4: "[REDACTED_IPV4]",
};

export function redactSensitiveData(
  source: unknown,
): ToolExecutionResult<SensitiveDataRedactionResult> {
  if (typeof source !== "string")
    return fail("INVALID_INPUT", "Text redaction input must be text.");
  if (source.trim() === "") return fail("EMPTY_INPUT", "Enter text to redact.");
  if (source.includes("\0"))
    return fail(
      "INVALID_INPUT",
      "Text redaction input cannot contain NUL bytes.",
    );
  const inputBytes = new TextEncoder().encode(source).byteLength;
  if (inputBytes > maximumSensitiveDataInputBytes)
    return fail("LIMIT_EXCEEDED", "Text redaction input cannot exceed 1 MiB.");
  if (source.split("\n").length > maximumSensitiveDataLines)
    return fail(
      "LIMIT_EXCEEDED",
      "Text redaction input cannot exceed 100,000 lines.",
    );

  const normalized = normalizeFindings(source, [
    ...collectSecretFindings(source),
    ...collectPersonalDataFindings(source),
  ]);
  if (normalized.truncated)
    return fail(
      "LIMIT_EXCEEDED",
      "Text redaction input cannot contain more than 10,000 findings.",
      "findings",
    );

  const counts: Partial<Record<SensitiveDataKind, number>> = {};
  const chunks: string[] = [];
  let cursor = 0;
  for (const finding of normalized.findings) {
    chunks.push(source.slice(cursor, finding.startOffset));
    chunks.push(redactionPlaceholders[finding.kind]);
    cursor = finding.endOffset;
    counts[finding.kind] = (counts[finding.kind] ?? 0) + 1;
  }
  chunks.push(source.slice(cursor));
  const redactedText = chunks.join("");
  const outputBytes = new TextEncoder().encode(redactedText).byteLength;
  if (outputBytes > maximumSensitiveDataOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Redacted text cannot exceed the 2 MiB output limit.",
      "output",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      redactedText,
      findingCount: normalized.findings.length,
      counts,
      findings: normalized.findings,
      inputBytes,
      outputBytes,
      fileName: "redacted.txt",
    },
  };
}
