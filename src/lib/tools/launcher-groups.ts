import type { Locale } from "@/lib/i18n/config";
import {
  launcherGroupsCopyFor,
  type LauncherGroupKey,
} from "@/lib/i18n/ui-copy/launcher-groups";
import type { ToolSlug } from "./catalog";

const copy = {
  zh: launcherGroupsCopyFor("zh"),
  en: launcherGroupsCopyFor("en"),
};

function groupCopy(key: LauncherGroupKey) {
  return {
    title: { zh: copy.zh[key].title, en: copy.en[key].title },
    description: {
      zh: copy.zh[key].description,
      en: copy.en[key].description,
    },
  };
}

export const homeTaskGroups = [
  {
    ...groupCopy("formatData"),
    tools: ["json-formatter", "data-diff", "query-transform-lab"],
  },
  {
    ...groupCopy("apiRequests"),
    tools: ["url-inspector", "http-request-builder", "request-code-generator"],
  },
  {
    ...groupCopy("sensitiveData"),
    tools: ["secret-scanner", "personal-data-scanner", "text-redactor"],
  },
  {
    ...groupCopy("secureMaterial"),
    tools: ["secure-generator", "hash-hmac", "password-strength"],
  },
  {
    ...groupCopy("localFiles"),
    tools: ["pdf-merger", "file-type-inspector", "archive-inspector"],
  },
  {
    ...groupCopy("webAssets"),
    tools: [
      "qr-code-generator",
      "linear-barcode-generator",
      "web-app-manifest-generator",
    ],
  },
] as const satisfies readonly {
  title: Record<Locale, string>;
  description: Record<Locale, string>;
  tools: readonly ToolSlug[];
}[];
