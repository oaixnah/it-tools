export type WebAppManifestDisplay =
  "standalone" | "minimal-ui" | "fullscreen" | "browser";

export type WebAppManifestOrientation = "any" | "portrait" | "landscape";

export type WebAppManifestDirection = "auto" | "ltr" | "rtl";

export interface WebAppManifestRequest {
  version: 1;
  name: string;
  shortName: string;
  description: string;
  id: string;
  startUrl: string;
  scope: string;
  display: WebAppManifestDisplay;
  orientation: WebAppManifestOrientation;
  direction: WebAppManifestDirection;
  language: string;
  themeColor: string;
  backgroundColor: string;
  includeStandardIcons: boolean;
}

export interface WebAppManifestIcon {
  src: string;
  sizes: string;
  type: "image/png";
  purpose: "any" | "maskable";
}

export interface WebAppManifestDocument {
  name: string;
  short_name: string;
  description?: string;
  id: string;
  start_url: string;
  scope: string;
  display: WebAppManifestDisplay;
  orientation: WebAppManifestOrientation;
  dir: WebAppManifestDirection;
  lang?: string;
  theme_color: string;
  background_color: string;
  icons?: WebAppManifestIcon[];
}

export interface GeneratedWebAppManifest {
  schemaVersion: 1;
  manifest: WebAppManifestDocument;
  json: string;
  htmlLink: '<link rel="manifest" href="/manifest.webmanifest">';
  iconCount: number;
  fileName: "manifest.webmanifest";
}
