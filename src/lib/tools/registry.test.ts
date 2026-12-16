import { describe, expect, it } from "vitest";

import { toolRenderers } from "@/features/tools/tool-renderer";
import {
  getRelatedTools,
  getTool,
  getToolHref,
  getToolMetadata,
  getToolPrivacyCopy,
  hasToolCapability,
  toolRegistry,
} from "./registry";

describe("toolRegistry icons", () => {
  it("assigns every tool an icon", () => {
    const icons = toolRegistry.map((tool) => tool.icon);

    expect(icons.every(Boolean)).toBe(true);
  });

  it("keeps the intended semantic icon mapping", () => {
    expect(
      Object.fromEntries(toolRegistry.map((tool) => [tool.slug, tool.icon])),
    ).toEqual({
      "json-formatter": "braces",
      "data-diff": "git-compare-arrows",
      "yaml-formatter": "file-code",
      "xml-formatter": "code-xml",
      "toml-formatter": "file-cog",
      "ini-formatter": "settings",
      "properties-formatter": "file-key",
      "csv-viewer": "table",
      "tsv-viewer": "columns",
      "json-schema-mock": "file-json",
      "query-transform-lab": "flask",
      "data-structure-generator": "code",
      "text-case-converter": "case-sensitive",
      "line-processor": "list-filter",
      "text-statistics": "chart-column",
      "regex-tester": "regex",
      "text-diff": "file-diff",
      "merge-conflict-resolver": "git-merge",
      "code-formatter": "wand-sparkles",
      "markdown-workbench": "notebook-pen",
      "text-generator": "text-cursor-input",
      "unicode-inspector": "scan-text",
      "base-encoder": "binary",
      "mail-encoding": "mail",
      "url-encoder": "link",
      "punycode-converter": "globe-2",
      "jose-inspector": "scan-search",
      "binary-serialization": "package-search",
      compression: "archive-restore",
      "text-escape": "text-quote",
      "secure-generator": "dice-5",
      "hash-hmac": "fingerprint",
      "aes-gcm": "lock-keyhole",
      "otp-workbench": "key-round",
      "password-strength": "shield-check",
      "key-pair-workbench": "key-square",
      "digital-signature": "signature",
      "certificate-inspector": "badge-check",
      "csr-inspector": "file-signature",
      "csr-generator": "file-plus-2",
      "self-signed-certificate-generator": "shield-plus",
      "pem-der-converter": "file-lock",
      "sri-integrity": "shield-ellipsis",
      "number-base-converter": "binary",
      "unit-converter": "ruler",
      "math-calculator": "calculator",
      "network-calculator": "network",
      "unix-permissions": "file-lock",
      semver: "git-compare-arrows",
      cron: "calendar-clock",
      "unix-time-converter": "clock-3",
      "time-zone-converter": "globe-2",
      countdown: "timer-reset",
      "date-difference": "calendar-range",
      "business-day": "calendar-check-2",
      "http-header-analyzer": "scan-search",
      "cache-control-analyzer": "timer-reset",
      "cors-analyzer": "shield-check",
      "url-inspector": "link",
      "http-request-builder": "code",
      "curl-request-converter": "code",
      "request-code-generator": "code",
      "database-connection-inspector": "scan-search",
      "sql-ddl-generator": "table",
      "data-to-sql": "table",
      "env-inspector": "file-key",
      "dockerfile-analyzer": "package-search",
      "docker-compose-analyzer": "package-search",
      "kubernetes-manifest-analyzer": "package-search",
      "gitignore-generator": "file-code",
      "git-command-builder": "code",
      "svg-sanitizer": "shield-check",
      "svg-formatter-minifier": "file-code",
      "svg-converter": "image",
      "commit-message-builder": "notebook-pen",
      "conventional-commit-validator": "badge-check",
      "editorconfig-generator": "file-cog",
      "prettier-config-generator": "file-cog",
      "eslint-config-generator": "file-cog",
      "ip-address-inspector": "network",
      "cidr-subnet-calculator": "network",
      "ip-range-converter": "network",
      "cidr-matcher": "network",
      "meta-tag-generator": "tags",
      "web-app-manifest-generator": "file-json",
      "favicon-package-generator": "image",
      "pwa-icon-package-generator": "image",
      "pdf-merger": "file-plus-2",
      "pdf-page-extractor": "file-plus-2",
      "pdf-page-organizer": "file-plus-2",
      "pdf-metadata-inspector": "scan-search",
      "pdf-metadata-remover": "shield-check",
      "pdf-text-watermark": "file-plus-2",
      "secret-scanner": "shield-check",
      "personal-data-scanner": "scan-search",
      "text-redactor": "shield-ellipsis",
      "json-ld-workbench": "braces",
      "robots-txt-workbench": "scan-search",
      "sitemap-workbench": "code-xml",
      "qr-code-generator": "qr-code",
      "wifi-qr-generator": "qr-code",
      "contact-qr-generator": "qr-code",
      "calendar-event-qr-generator": "qr-code",
      "email-qr-generator": "qr-code",
      "phone-qr-generator": "qr-code",
      "geo-qr-generator": "qr-code",
      "linear-barcode-generator": "qr-code",
      "retail-barcode-generator": "qr-code",
      "matrix-barcode-generator": "qr-code",
      "image-resizer": "image",
      "image-compressor": "image",
      "image-format-converter": "image",
      "image-crop-rotate": "image",
      "color-converter": "palette",
      "contrast-checker": "palette",
      "color-palette-generator": "palette",
      "css-gradient-generator": "palette",
      "file-type-inspector": "scan-search",
      "text-encoding-inspector": "scan-text",
      "hex-viewer": "binary",
      "archive-inspector": "archive-restore",
      "archive-creator": "archive-restore",
      "archive-entry-extractor": "archive-restore",
      "llm-tokenizer": "scan-text",
      "prompt-diff": "file-diff",
      "prompt-variable-template": "braces",
      "openai-definition": "file-json",
      "token-cost-estimator": "calculator",
    });
  });

  it("keeps slugs, relations, and renderers complete", () => {
    const slugs = toolRegistry.map((tool) => tool.slug);

    expect(new Set(slugs).size).toBe(toolRegistry.length);
    expect(Object.keys(toolRenderers).sort()).toEqual([...slugs].sort());
    for (const tool of toolRegistry) {
      expect(tool.relatedTools).not.toContain(tool.slug);
      expect(getRelatedTools(tool)).toHaveLength(tool.relatedTools.length);
      expect(tool.relatedTools.every((slug) => getTool(slug))).toBe(true);
    }
  });

  it("exposes complete platform metadata and capabilities", () => {
    for (const tool of toolRegistry) {
      expect(tool.sensitivity).toBe(
        [
          "certificate-inspector",
          "cors-analyzer",
          "ip-address-inspector",
          "cidr-subnet-calculator",
          "ip-range-converter",
          "cidr-matcher",
          "contact-qr-generator",
          "calendar-event-qr-generator",
          "email-qr-generator",
          "phone-qr-generator",
          "geo-qr-generator",
        ].includes(tool.slug)
          ? "personal"
          : [
                "jose-inspector",
                "secure-generator",
                "hash-hmac",
                "aes-gcm",
                "otp-workbench",
                "password-strength",
                "key-pair-workbench",
                "digital-signature",
                "csr-inspector",
                "csr-generator",
                "self-signed-certificate-generator",
                "pem-der-converter",
                "sri-integrity",
                "http-header-analyzer",
                "database-connection-inspector",
                "sql-ddl-generator",
                "data-to-sql",
                "env-inspector",
                "dockerfile-analyzer",
                "docker-compose-analyzer",
                "kubernetes-manifest-analyzer",
                "url-inspector",
                "http-request-builder",
                "curl-request-converter",
                "request-code-generator",
                "qr-code-generator",
                "wifi-qr-generator",
                "linear-barcode-generator",
                "retail-barcode-generator",
                "matrix-barcode-generator",
                "file-type-inspector",
                "text-encoding-inspector",
                "hex-viewer",
                "archive-inspector",
                "archive-creator",
                "archive-entry-extractor",
                "llm-tokenizer",
                "prompt-diff",
                "prompt-variable-template",
                "openai-definition",
                "token-cost-estimator",
                "image-resizer",
                "image-compressor",
                "image-format-converter",
                "image-crop-rotate",
                "svg-sanitizer",
                "svg-formatter-minifier",
                "svg-converter",
                "favicon-package-generator",
                "pwa-icon-package-generator",
                "pdf-merger",
                "pdf-page-extractor",
                "pdf-page-organizer",
                "pdf-metadata-inspector",
                "pdf-metadata-remover",
                "pdf-text-watermark",
                "secret-scanner",
                "personal-data-scanner",
                "text-redactor",
              ].includes(tool.slug)
            ? "secret"
            : "normal",
      );
      expect(tool.executionMode).toBe("local");
      expect(tool.privacy.retention).toBe("none");
      if (tool.slug === "secure-generator") expect(tool.inputTypes).toEqual([]);
      else expect(tool.inputTypes.length).toBeGreaterThan(0);
      expect(tool.outputTypes.length).toBeGreaterThan(0);
      expect(tool.formatLabel.zh).not.toBe("");
      expect(tool.seo.title).toEqual(tool.name);
      expect(tool.seo.description).toEqual(tool.description);
      expect(hasToolCapability(tool, "offline")).toBe(true);
      expect(hasToolCapability(tool, "history")).toBe(
        ![
          "otp-workbench",
          "qr-code-generator",
          "wifi-qr-generator",
          "linear-barcode-generator",
          "retail-barcode-generator",
          "matrix-barcode-generator",
          "password-strength",
          "key-pair-workbench",
          "digital-signature",
          "aes-gcm",
          "csr-generator",
          "self-signed-certificate-generator",
          "pem-der-converter",
          "file-type-inspector",
          "text-encoding-inspector",
          "hex-viewer",
          "archive-inspector",
          "archive-creator",
          "archive-entry-extractor",
          "llm-tokenizer",
          "prompt-diff",
          "prompt-variable-template",
          "openai-definition",
          "token-cost-estimator",
          "image-resizer",
          "image-compressor",
          "image-format-converter",
          "image-crop-rotate",
          "svg-sanitizer",
          "svg-formatter-minifier",
          "svg-converter",
          "favicon-package-generator",
          "pwa-icon-package-generator",
          "pdf-merger",
          "pdf-page-extractor",
          "pdf-page-organizer",
          "pdf-metadata-inspector",
          "pdf-metadata-remover",
          "pdf-text-watermark",
          "secret-scanner",
          "personal-data-scanner",
          "text-redactor",
        ].includes(tool.slug),
      );
      const inputPorts = tool.workspace.ports.filter(
        (port) => port.direction === "input",
      );
      const outputPorts = tool.workspace.ports.filter(
        (port) => port.direction === "output",
      );
      expect(inputPorts).toEqual(
        [
          "image-resizer",
          "image-compressor",
          "image-format-converter",
          "image-crop-rotate",
          "pdf-metadata-inspector",
          "pdf-metadata-remover",
          "pdf-text-watermark",
          "file-type-inspector",
          "text-encoding-inspector",
          "hex-viewer",
          "archive-inspector",
          "archive-creator",
          "archive-entry-extractor",
        ].includes(tool.slug)
          ? [
              expect.objectContaining({
                id: "primary-file",
                kind: "file",
                primary: true,
              }),
            ]
          : (tool.inputTypes as readonly string[]).includes("text") &&
              ![
                "key-pair-workbench",
                "csr-generator",
                "self-signed-certificate-generator",
                "sql-ddl-generator",
                "llm-tokenizer",
                "prompt-diff",
                "prompt-variable-template",
                "openai-definition",
                "token-cost-estimator",
                "editorconfig-generator",
                "prettier-config-generator",
                "eslint-config-generator",
                "svg-sanitizer",
                "svg-formatter-minifier",
                "svg-converter",
                "secret-scanner",
                "personal-data-scanner",
                "text-redactor",
              ].includes(tool.slug)
            ? [
                expect.objectContaining({
                  id: "primary-text",
                  kind: "text",
                  primary: true,
                }),
              ]
            : [],
      );
      expect(outputPorts).toEqual(
        [
          "image-resizer",
          "image-compressor",
          "image-format-converter",
          "image-crop-rotate",
          "pdf-metadata-remover",
          "pdf-text-watermark",
          "archive-creator",
          "archive-entry-extractor",
        ].includes(tool.slug)
          ? [
              expect.objectContaining({
                id: "primary-file-output",
                kind: "file",
                primary: true,
              }),
            ]
          : [
                "file-type-inspector",
                "text-encoding-inspector",
                "hex-viewer",
                "archive-inspector",
                "llm-tokenizer",
                "prompt-diff",
                "prompt-variable-template",
                "openai-definition",
                "token-cost-estimator",
                "svg-sanitizer",
                "svg-formatter-minifier",
                "svg-converter",
                "favicon-package-generator",
                "pwa-icon-package-generator",
                "pdf-merger",
                "pdf-page-extractor",
                "pdf-page-organizer",
                "pdf-metadata-inspector",
                "secret-scanner",
                "personal-data-scanner",
                "text-redactor",
              ].includes(tool.slug)
            ? []
            : [
                expect.objectContaining({
                  id: "primary-text-output",
                  kind: "text",
                  primary: true,
                }),
              ],
      );
      expect(new Set(tool.workspace.ports.map((port) => port.id)).size).toBe(
        tool.workspace.ports.length,
      );
    }
  });

  it("builds localized routes, metadata, and privacy copy", () => {
    const tool = getTool("json-formatter")!;
    const metadata = getToolMetadata(tool, "en");
    const privacy = getToolPrivacyCopy(tool, "en");

    expect(getToolHref("zh", tool.slug)).toBe("/zh/tools/json-formatter");
    expect(metadata).toMatchObject({
      title: "JSON Formatter",
      alternates: {
        canonical: "/en/tools/json-formatter",
        languages: {
          zh: "/zh/tools/json-formatter",
          en: "/en/tools/json-formatter",
        },
      },
    });
    expect(privacy).toMatchObject({
      badge: "Local processing",
      processingValue: "Only in this browser",
      retentionValue: "None",
    });
  });
});
