import type { ContentRecommendationKind } from "../content-recommendation";
import type { ToolSlug } from "./index";

export const contentRecommendationTools = {
  json: ["json-formatter", "query-transform-lab", "data-diff"],
  jwt: ["jose-inspector", "secret-scanner", "text-redactor"],
  "database-connection": [
    "database-connection-inspector",
    "secret-scanner",
    "text-redactor",
  ],
  url: ["url-inspector", "http-request-builder", "qr-code-generator"],
  svg: ["svg-sanitizer", "svg-formatter-minifier", "svg-converter"],
  xml: ["xml-formatter", "data-diff", "text-escape"],
  certificate: ["certificate-inspector", "pem-der-converter"],
  csr: ["csr-inspector", "pem-der-converter"],
  "private-key": ["pem-der-converter", "secret-scanner", "text-redactor"],
  dotenv: ["env-inspector", "secret-scanner", "text-redactor"],
  curl: ["curl-request-converter", "http-request-builder", "secret-scanner"],
  csv: ["csv-viewer", "data-to-sql", "data-diff"],
  tsv: ["tsv-viewer", "data-to-sql", "data-diff"],
  "ip-cidr": ["ip-address-inspector", "cidr-matcher", "cidr-subnet-calculator"],
  yaml: ["yaml-formatter", "query-transform-lab", "data-diff"],
} as const satisfies Record<ContentRecommendationKind, readonly ToolSlug[]>;

export const sensitiveJsonRecommendationTools = [
  "secret-scanner",
  "json-formatter",
  "text-redactor",
] as const satisfies readonly ToolSlug[];
