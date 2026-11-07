export const maxRegexMatches = 10_000;

export type RegexFlag = "g" | "i" | "m" | "s" | "u" | "y";

export interface RegexRequest {
  pattern: string;
  flags: string;
  text: string;
  replacement: string;
}

export interface RegexCapture {
  key: string;
  value: string | null;
}

export interface RegexMatch {
  index: number;
  length: number;
  value: string;
  captures: RegexCapture[];
}

export interface RegexResponse {
  matches: RegexMatch[];
  replaced: string;
}

export interface RegexTemplate {
  id: "email" | "url" | "ipv4" | "uuid" | "iso-date" | "hex-color";
  pattern: string;
  flags: string;
}

export const regexTemplates: readonly RegexTemplate[] = [
  {
    id: "email",
    pattern: String.raw`\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b`,
    flags: "gi",
  },
  {
    id: "url",
    pattern: String.raw`https?:\/\/[^\s/$.?#].[^\s]*`,
    flags: "gi",
  },
  {
    id: "ipv4",
    pattern: String.raw`\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b`,
    flags: "g",
  },
  {
    id: "uuid",
    pattern: String.raw`\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b`,
    flags: "gi",
  },
  {
    id: "iso-date",
    pattern: String.raw`\b\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b`,
    flags: "g",
  },
  {
    id: "hex-color",
    pattern: String.raw`#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b`,
    flags: "gi",
  },
] as const;
