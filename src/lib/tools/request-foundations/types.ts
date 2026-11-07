export interface OrderedRequestValue {
  name: string;
  value: string;
}

export interface HttpRequestModel {
  version: 1;
  method: string;
  url: string;
  query: OrderedRequestValue[];
  headers: OrderedRequestValue[];
  body?: string;
}

export interface HttpRequestBuildResult {
  model: HttpRequestModel;
  finalUrl: string;
  requestTarget: string;
  requestLine: string;
  effectiveHeaders: OrderedRequestValue[];
  headerSection: string;
  requestText: string;
}

export interface CurlRequestGenerationResult {
  request: HttpRequestBuildResult;
  curlText: string;
}

export interface CurlRequestConversionResult extends CurlRequestGenerationResult {
  model: HttpRequestModel;
}

export type RequestCodeTarget = "fetch" | "axios" | "python" | "go" | "java";

export interface RequestCodeGenerationResult {
  request: HttpRequestBuildResult;
  target: RequestCodeTarget;
  code: string;
  fileName: string;
  mimeType: "text/plain";
}

export interface HttpUrlInspection {
  input: string;
  serialized: string;
  protocol: "http:" | "https:";
  origin: string;
  hostname: string;
  host: string;
  port: string;
  pathname: string;
  search: string;
  query: OrderedRequestValue[];
  hash: string;
  fragment: string;
  requestTarget: string;
}

export interface HttpUrlComparison {
  sameCanonicalUrl: boolean;
  sameResource: boolean;
  sameOrigin: boolean;
}

export interface UrlInspectionResult {
  primary: HttpUrlInspection;
  comparison?: HttpUrlInspection;
  matches?: HttpUrlComparison;
  report: string;
}
