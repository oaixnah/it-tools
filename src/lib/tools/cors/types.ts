import type { ToolWarning } from "@/lib/tools/types";

export type CorsCredentialsMode = "omit" | "include";

export interface CorsAnalysisRequest {
  requestOrigin: string;
  targetUrl: string;
  method: string;
  requestHeaders: string;
  credentials: CorsCredentialsMode;
  responseHeaders: string;
}

export interface CorsAnalysis {
  requestOrigin: string;
  targetOrigin: string;
  sameOrigin: boolean;
  preflightRequired: boolean;
  preflightAllowed: boolean;
  actualResponseAllowed: boolean;
  readable: boolean;
  nonSafelistedRequestHeaders: string[];
  exposedResponseHeaders: string[];
  reasons: string[];
  warnings: ToolWarning[];
  report: string;
}
