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

export type JsonLdTemplateKind =
  | "Article"
  | "Organization"
  | "LocalBusiness"
  | "Product"
  | "FAQPage"
  | "BreadcrumbList";

interface JsonLdTemplateBase {
  version: 1;
  kind: JsonLdTemplateKind;
}

export interface JsonLdArticleTemplateInput extends JsonLdTemplateBase {
  kind: "Article";
  headline: string;
  description?: string;
  url?: string;
  image?: string;
  author?: string;
  datePublished?: string;
  dateModified?: string;
}

export interface JsonLdOrganizationTemplateInput extends JsonLdTemplateBase {
  kind: "Organization";
  name: string;
  url?: string;
  logo?: string;
  sameAs?: string[];
}

export interface JsonLdPostalAddressInput {
  streetAddress?: string;
  addressLocality?: string;
  addressRegion?: string;
  postalCode?: string;
  addressCountry?: string;
}

export interface JsonLdLocalBusinessTemplateInput extends JsonLdTemplateBase {
  kind: "LocalBusiness";
  name: string;
  url?: string;
  telephone?: string;
  address?: JsonLdPostalAddressInput;
}

export type JsonLdAvailability =
  "InStock" | "OutOfStock" | "PreOrder" | "BackOrder";

export interface JsonLdProductTemplateInput extends JsonLdTemplateBase {
  kind: "Product";
  name: string;
  description?: string;
  image?: string;
  sku?: string;
  brand?: string;
  price?: string;
  priceCurrency?: string;
  availability?: JsonLdAvailability;
  offerUrl?: string;
}

export interface JsonLdFaqItemInput {
  question: string;
  answer: string;
}

export interface JsonLdFaqTemplateInput extends JsonLdTemplateBase {
  kind: "FAQPage";
  items: JsonLdFaqItemInput[];
}

export interface JsonLdBreadcrumbItemInput {
  name: string;
  item?: string;
}

export interface JsonLdBreadcrumbTemplateInput extends JsonLdTemplateBase {
  kind: "BreadcrumbList";
  items: JsonLdBreadcrumbItemInput[];
}

export type JsonLdTemplateInput =
  | JsonLdArticleTemplateInput
  | JsonLdOrganizationTemplateInput
  | JsonLdLocalBusinessTemplateInput
  | JsonLdProductTemplateInput
  | JsonLdFaqTemplateInput
  | JsonLdBreadcrumbTemplateInput;

export type JsonLdValue =
  | null
  | boolean
  | number
  | string
  | JsonLdValue[]
  | { [key: string]: JsonLdValue };

export type JsonLdObject = { [key: string]: JsonLdValue };

export interface JsonLdTemplateGeneration {
  kind: JsonLdTemplateKind;
  value: JsonLdObject;
  source: string;
}

export interface JsonLdPreviewItem {
  path: string;
  type: string;
  title?: string;
  nestedItems: number;
}

export interface JsonLdAnalysis {
  value: JsonLdObject | JsonLdObject[];
  formatted: string;
  diagnostics: SeoDiagnostic[];
  summary: SeoDiagnosticSummary;
  preview: JsonLdPreviewItem[];
  report: string;
}

export type RobotsRuleDirective = "allow" | "disallow";
export type RobotsRecordKind =
  "user-agent" | RobotsRuleDirective | "sitemap" | "extension" | "unknown";

export interface RobotsRule {
  directive: RobotsRuleDirective;
  value: string;
  line?: number;
}

export interface RobotsGroup {
  userAgents: string[];
  rules: RobotsRule[];
  extensions?: RobotsRecord[];
  startLine?: number;
}

export interface RobotsRecord {
  kind: RobotsRecordKind;
  directive: string;
  value: string;
  line: number;
  groupIndex?: number;
}

export interface RobotsTxtGenerationInput {
  version: 1;
  groups: Array<{
    userAgents: string[];
    rules: RobotsRule[];
  }>;
  sitemaps: string[];
}

export interface RobotsTxtGeneration {
  source: string;
  groups: RobotsGroup[];
  sitemaps: string[];
}

export interface RobotsTxtAnalysis {
  groups: RobotsGroup[];
  sitemaps: string[];
  records: RobotsRecord[];
  formatted: string;
  diagnostics: SeoDiagnostic[];
  summary: SeoDiagnosticSummary;
  counts: {
    groups: number;
    userAgents: number;
    rules: number;
    sitemaps: number;
    extensions: number;
  };
  report: string;
}

export type SitemapDocumentKind = "urlset" | "index";

export type SitemapChangeFrequency =
  "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq?: SitemapChangeFrequency;
  priority?: string;
}

export interface SitemapIndexEntry {
  loc: string;
  lastmod?: string;
}

export type SitemapGenerationInput =
  | {
      version: 1;
      kind: "urlset";
      entries: SitemapUrlEntry[];
    }
  | {
      version: 1;
      kind: "index";
      entries: SitemapIndexEntry[];
    };

export interface SitemapGeneration {
  kind: SitemapDocumentKind;
  entries: Array<SitemapUrlEntry | SitemapIndexEntry>;
  source: string;
}

export interface SitemapAnalysis {
  kind: SitemapDocumentKind;
  entries: Array<SitemapUrlEntry | SitemapIndexEntry>;
  formatted: string;
  diagnostics: SeoDiagnostic[];
  summary: SeoDiagnosticSummary;
  counts: {
    entries: number;
    extensions: number;
  };
  report: string;
}
