export type UnicodeRisk = "high" | "medium" | "info";

export interface UnicodeCharacterDetails {
  character: string;
  codePoint: number;
  code: string;
  name: string;
  aliases: string[];
  category: string;
  script: string;
  block: string;
  bidiClass: string;
  utf8: string;
  utf16: string;
  htmlEscape: string;
  cssEscape: string;
  javascriptEscape: string;
}

export interface UnicodeFinding {
  code: string;
  name: string;
  category: string;
  reason: string;
  risk: UnicodeRisk;
  utf16Offset: number;
  codePointIndex: number;
  line: number;
  column: number;
}

export interface EncodingCandidate {
  name: string;
  confidence: number;
  language?: string;
}

export type UnicodeToolRequest =
  | { kind: "lookup"; query: string; limit?: number }
  | { kind: "inspect"; text: string }
  | { kind: "detect-encoding"; bytes: Uint8Array; fileName: string };

export type UnicodeToolResponse =
  | {
      kind: "lookup";
      unicodeVersion: string;
      results: UnicodeCharacterDetails[];
      truncated: boolean;
    }
  | {
      kind: "inspect";
      unicodeVersion: string;
      findings: UnicodeFinding[];
      totalFindings: number;
      counts: Record<UnicodeRisk, number>;
      escapedText: string;
      truncated: boolean;
    }
  | {
      kind: "detect-encoding";
      fileName: string;
      byteLength: number;
      bom: string | null;
      strictUtf8: boolean;
      asciiOnly: boolean;
      candidates: EncodingCandidate[];
      warnings: string[];
      hexPreview: string;
    };
