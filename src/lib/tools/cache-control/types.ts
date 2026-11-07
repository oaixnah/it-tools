import type { ToolWarning } from "@/lib/tools/types";

export type CacheControlContext = "request" | "response";

export interface CacheControlRequest {
  context: CacheControlContext;
  headers: string;
}

export interface CacheDirective {
  name: string;
  value: string | null;
  known: boolean;
}

export interface CacheDecision {
  store: boolean;
  reuseWithoutValidation: boolean;
  freshnessSeconds: string | null;
  freshnessSource: "s-maxage" | "max-age" | "expires" | null;
  reasons: string[];
}

export interface CacheControlAnalysis {
  context: CacheControlContext;
  directives: CacheDirective[];
  privateCache: CacheDecision;
  sharedCache: CacheDecision;
  warnings: ToolWarning[];
  report: string;
}
