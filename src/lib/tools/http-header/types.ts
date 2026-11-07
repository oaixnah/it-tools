import type { HttpField, HttpFieldSection } from "@/lib/tools/http/types";
import type { ToolWarning } from "@/lib/tools/types";

export interface HttpHeaderAnalysisRequest {
  headers: string;
  requestUrl?: string;
}

export interface CookieAttribute {
  name: string;
  value: string | null;
}

export interface CookieAnalysis {
  source: "cookie" | "set-cookie";
  name: string;
  value: string;
  attributes: CookieAttribute[];
  warnings: ToolWarning[];
}

export interface HttpHeaderAnalysis {
  section: HttpFieldSection;
  cookies: CookieAnalysis[];
  warnings: ToolWarning[];
  redactedFields: HttpField[];
  report: string;
}
