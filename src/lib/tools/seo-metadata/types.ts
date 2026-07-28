export type SeoDiagnosticSeverity = "warning" | "error";

export interface SeoDiagnostic {
  code: string;
  severity: SeoDiagnosticSeverity;
  path: string;
  message: string;
}

export interface SeoDiagnosticSummary {
  errors: number;
  warnings: number;
}

export type MetaPageType = "website" | "article";
export type TwitterCardType = "summary" | "summary_large_image";

export interface MetaTagInput {
  version: 1;
  title: string;
  description?: string;
  canonicalUrl?: string;
  siteName?: string;
  pageType: MetaPageType;
  language?: string;
  imageUrl?: string;
  twitterCard: TwitterCardType;
  twitterAccount?: string;
}

export interface NormalizedMetaTagInput {
  version: 1;
  title: string;
  description?: string;
  canonicalUrl?: string;
  siteName?: string;
  pageType: MetaPageType;
  language?: string;
  imageUrl?: string;
  twitterCard: TwitterCardType;
  twitterAccount?: string;
}

export interface MetaTagGeneration {
  input: NormalizedMetaTagInput;
  html: string;
  diagnostics: SeoDiagnostic[];
  summary: SeoDiagnosticSummary;
  report: string;
}
