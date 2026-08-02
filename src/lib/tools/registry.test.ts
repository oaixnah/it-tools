import { describe, expect, it } from "vitest";

import { toolRenderers } from "@/features/tools/tool-renderer";
import {
  getRelatedTools,
  getTool,
  getToolHref,
  getToolMetadata,
  getToolPrivacyCopy,
  hasToolCapability,
  toolCategories,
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

  it("registers file inspectors with secret zero-persistence boundaries", () => {
    for (const slug of [
      "file-type-inspector",
      "text-encoding-inspector",
      "hex-viewer",
      "archive-inspector",
    ]) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        category: "pdf-documents-files",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["file"],
        outputTypes: ["text", "file"],
        capabilities: [
          "offline",
          "file-input",
          "file-output",
          "progress",
          "cancel",
        ],
        workspace: { persistence: "disabled" },
      });
      expect(tool.workspace.ports).toHaveLength(1);
      expect(tool.capabilities).not.toContain("history");
    }
  });

  it("registers the LLM Tokenizer with secret plain-text boundaries", () => {
    expect(toolCategories["ai-development"].name).toEqual({
      zh: "AI 开发辅助",
      en: "AI development",
    });
    const tool = getTool("llm-tokenizer")!;
    expect(tool).toMatchObject({
      category: "ai-development",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "progress", "cancel"],
      relatedTools: [
        "token-cost-estimator",
        "prompt-diff",
        "text-statistics",
        "unicode-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(tool.capabilities).not.toContain("history");
  });

  it("registers Prompt Diff with a content-free secret report boundary", () => {
    const tool = getTool("prompt-diff")!;
    expect(tool).toMatchObject({
      category: "ai-development",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "progress", "cancel"],
      relatedTools: ["llm-tokenizer", "prompt-variable-template", "text-diff"],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(tool.capabilities).not.toContain("history");
  });

  it("registers Prompt Variable Template with secret verbatim rendering", () => {
    const tool = getTool("prompt-variable-template")!;
    expect(tool).toMatchObject({
      category: "ai-development",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output"],
      relatedTools: ["openai-definition", "prompt-diff", "llm-tokenizer"],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(tool.capabilities).not.toContain("history");
  });

  it("registers OpenAI definitions with strict secret Schema boundaries", () => {
    const tool = getTool("openai-definition")!;
    expect(tool).toMatchObject({
      category: "ai-development",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output"],
      relatedTools: [
        "token-cost-estimator",
        "prompt-variable-template",
        "llm-tokenizer",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(tool.capabilities).not.toContain("history");
  });

  it("registers Token Cost Estimator as a secret offline estimate", () => {
    const tool = getTool("token-cost-estimator")!;
    expect(tool).toMatchObject({
      category: "ai-development",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output"],
      relatedTools: ["llm-tokenizer", "openai-definition"],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(tool.capabilities).not.toContain("history");
  });

  it("registers the HTTP header analyzer with secret text boundaries", () => {
    const tool = getTool("http-header-analyzer")!;
    expect(tool).toMatchObject({
      category: "web-api",
      sensitivity: "secret",
      executionMode: "local",
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["url-encoder", "sri-integrity"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({ direction: "input", format: "http fields" }),
      expect.objectContaining({
        direction: "output",
        format: "redacted http report",
      }),
    ]);
  });

  it("registers the Cache-Control analyzer with explicit report ports", () => {
    const tool = getTool("cache-control-analyzer")!;
    expect(tool).toMatchObject({
      category: "web-api",
      sensitivity: "normal",
      executionMode: "local",
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["http-header-analyzer", "network-calculator"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "cache-control fields",
      }),
      expect.objectContaining({
        direction: "output",
        format: "cache-control report",
      }),
    ]);
  });

  it("registers the CORS analyzer with personal local boundaries", () => {
    const tool = getTool("cors-analyzer")!;
    expect(tool).toMatchObject({
      category: "web-api",
      sensitivity: "personal",
      executionMode: "local",
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["http-header-analyzer", "cache-control-analyzer"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "cors response fields",
      }),
      expect.objectContaining({
        direction: "output",
        format: "cors analysis report",
      }),
    ]);
  });

  it("registers the URL inspector with secret local boundaries", () => {
    const tool = getTool("url-inspector")!;
    expect(tool).toMatchObject({
      category: "web-api",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "http-request-builder",
        "curl-request-converter",
        "request-code-generator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "absolute http url",
      }),
      expect.objectContaining({
        direction: "output",
        format: "url inspection report",
      }),
    ]);
  });

  it("registers the HTTP request builder with secret local boundaries", () => {
    const tool = getTool("http-request-builder")!;
    expect(tool).toMatchObject({
      category: "web-api",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "url-inspector",
        "curl-request-converter",
        "request-code-generator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "structured http request",
      }),
      expect.objectContaining({
        direction: "output",
        format: "http request text",
      }),
    ]);
  });

  it("registers the cURL request converter with secret local boundaries", () => {
    const tool = getTool("curl-request-converter")!;
    expect(tool).toMatchObject({
      category: "web-api",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "http-request-builder",
        "url-inspector",
        "request-code-generator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "curl request command",
      }),
      expect.objectContaining({
        direction: "output",
        format: "normalized curl request",
      }),
    ]);
  });

  it("registers the request code generator with secret local boundaries", () => {
    const tool = getTool("request-code-generator")!;
    expect(tool).toMatchObject({
      category: "web-api",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "http-request-builder",
        "curl-request-converter",
        "url-inspector",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "structured http request",
      }),
      expect.objectContaining({
        direction: "output",
        format: "request code",
      }),
    ]);
  });

  it("registers the QR code generator with secret session-only boundaries", () => {
    expect(toolCategories["qr-barcode"].name).toEqual({
      zh: "二维码与条码",
      en: "QR codes & barcodes",
    });
    const tool = getTool("qr-code-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output"],
      relatedTools: [
        "wifi-qr-generator",
        "contact-qr-generator",
        "calendar-event-qr-generator",
        "email-qr-generator",
        "phone-qr-generator",
        "geo-qr-generator",
        "otp-workbench",
      ],
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(
      "persistence" in tool.workspace ? tool.workspace.persistence : "enabled",
    ).toBe("disabled");
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "Drafts, presets, and execution history are unavailable",
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "qr code payload",
        primary: true,
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "qr code svg",
        primary: true,
      }),
    ]);
  });

  it("registers the Wi-Fi QR generator with secret non-persistent boundaries", () => {
    const tool = getTool("wifi-qr-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output"],
      relatedTools: [
        "qr-code-generator",
        "contact-qr-generator",
        "calendar-event-qr-generator",
      ],
      privacy: { retention: "none" },
      workspace: { persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "wifi ssid",
        primary: true,
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "wifi configuration payload",
        primary: true,
      }),
    ]);
  });

  it("registers the Contact QR generator with opt-in personal boundaries", () => {
    const tool = getTool("contact-qr-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "qr-code-generator",
        "wifi-qr-generator",
        "calendar-event-qr-generator",
        "email-qr-generator",
        "phone-qr-generator",
        "geo-qr-generator",
      ],
      privacy: { retention: "none" },
    });
    expect(hasToolCapability(tool, "history")).toBe(true);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "contact display name",
        primary: true,
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "vcard 3.0 contact payload",
        primary: true,
      }),
    ]);
  });

  it("registers the Calendar Event QR generator with opt-in personal boundaries", () => {
    const tool = getTool("calendar-event-qr-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "qr-code-generator",
        "contact-qr-generator",
        "email-qr-generator",
        "geo-qr-generator",
      ],
      privacy: { retention: "none" },
    });
    expect(hasToolCapability(tool, "history")).toBe(true);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "calendar event title",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "icalendar 2.0 event payload",
        primary: true,
      }),
    ]);
  });

  it("registers the Email QR generator with opt-in personal boundaries", () => {
    const tool = getTool("email-qr-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "qr-code-generator",
        "contact-qr-generator",
        "calendar-event-qr-generator",
        "phone-qr-generator",
        "geo-qr-generator",
      ],
      privacy: { retention: "none" },
    });
    expect(hasToolCapability(tool, "history")).toBe(true);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "email recipient",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "mailto uri payload",
        primary: true,
      }),
    ]);
  });

  it("registers the Phone QR generator with opt-in personal boundaries", () => {
    const tool = getTool("phone-qr-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "qr-code-generator",
        "contact-qr-generator",
        "email-qr-generator",
        "geo-qr-generator",
      ],
      privacy: { retention: "none" },
    });
    expect(hasToolCapability(tool, "history")).toBe(true);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "global phone number",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "tel uri payload",
        primary: true,
      }),
    ]);
  });

  it("registers the Geo QR generator with opt-in personal boundaries", () => {
    const tool = getTool("geo-qr-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "qr-code-generator",
        "contact-qr-generator",
        "calendar-event-qr-generator",
        "email-qr-generator",
        "phone-qr-generator",
      ],
      privacy: { retention: "none" },
    });
    expect(hasToolCapability(tool, "history")).toBe(true);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "decimal latitude",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "geo uri payload",
        primary: true,
      }),
    ]);
  });

  it("registers the Linear Barcode generator with secret memory-only boundaries", () => {
    const tool = getTool("linear-barcode-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "progress", "cancel"],
      relatedTools: [
        "retail-barcode-generator",
        "matrix-barcode-generator",
        "qr-code-generator",
      ],
      privacy: { retention: "none" },
      workspace: { persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "linear barcode value",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "linear barcode svg",
        primary: true,
      }),
    ]);
  });

  it("registers the Retail Barcode generator with secret memory-only boundaries", () => {
    const tool = getTool("retail-barcode-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "progress", "cancel"],
      relatedTools: [
        "linear-barcode-generator",
        "matrix-barcode-generator",
        "qr-code-generator",
      ],
      privacy: { retention: "none" },
      workspace: { persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({ format: "retail barcode digits" }),
      expect.objectContaining({ format: "retail barcode svg" }),
    ]);
  });

  it("registers the Matrix Barcode generator with secret memory-only boundaries", () => {
    const tool = getTool("matrix-barcode-generator")!;
    expect(tool).toMatchObject({
      category: "qr-barcode",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "progress", "cancel"],
      relatedTools: [
        "linear-barcode-generator",
        "retail-barcode-generator",
        "qr-code-generator",
      ],
      privacy: { retention: "none" },
      workspace: { persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({ format: "matrix barcode text" }),
      expect.objectContaining({ format: "matrix barcode svg" }),
    ]);
  });

  it("registers the Color Converter with local normal boundaries", () => {
    expect(toolCategories["image-design"].name).toEqual({
      zh: "图片与设计",
      en: "Image & design",
    });
    const tool = getTool("color-converter")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "normal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "contrast-checker",
        "color-palette-generator",
        "css-gradient-generator",
        "qr-code-generator",
      ],
      privacy: { retention: "none" },
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "hex color",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "color conversion json",
        primary: true,
      }),
    ]);
  });

  it("registers the Image Resizer with secret file-only boundaries", () => {
    const tool = getTool("image-resizer")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "image-compressor",
        "image-format-converter",
        "image-crop-rotate",
      ],
      workspace: { persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "Drafts, presets, and execution history are unavailable",
    );
  });

  it("registers the Image Compressor with secret file-only boundaries", () => {
    const tool = getTool("image-compressor")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "image-resizer",
        "image-format-converter",
        "image-crop-rotate",
      ],
      workspace: { persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "Drafts, presets, and execution history are unavailable",
    );
  });

  it("registers the Image Format Converter with secret file-only boundaries", () => {
    const tool = getTool("image-format-converter")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: ["image-resizer", "image-compressor", "image-crop-rotate"],
      workspace: { persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers Image Crop & Rotate with secret file-only boundaries", () => {
    const tool = getTool("image-crop-rotate")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "image-resizer",
        "image-format-converter",
        "image-compressor",
      ],
      workspace: { persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the Contrast Checker with local normal boundaries", () => {
    const tool = getTool("contrast-checker")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "normal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "color-converter",
        "color-palette-generator",
        "css-gradient-generator",
      ],
      privacy: { retention: "none" },
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "foreground hex color",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "wcag contrast json",
        primary: true,
      }),
    ]);
  });

  it("registers the Color Palette Generator with local normal boundaries", () => {
    const tool = getTool("color-palette-generator")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "normal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "color-converter",
        "contrast-checker",
        "css-gradient-generator",
      ],
      privacy: { retention: "none" },
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "seed hex color",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "color palette json",
        primary: true,
      }),
    ]);
  });

  it("registers the CSS Gradient Generator with local normal boundaries", () => {
    const tool = getTool("css-gradient-generator")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "normal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "color-converter",
        "color-palette-generator",
        "contrast-checker",
      ],
      privacy: { retention: "none" },
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "gradient first stop hex color",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "css gradient json",
        primary: true,
      }),
    ]);
  });

  it("registers the File Type Inspector with secret zero-persistence boundaries", () => {
    expect(toolCategories["pdf-documents-files"].name).toEqual({
      zh: "PDF、文档与文件",
      en: "PDF, documents & files",
    });
    const tool = getTool("file-type-inspector")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["file"],
      outputTypes: ["text", "file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "text-encoding-inspector",
        "hex-viewer",
        "archive-inspector",
        "hash-hmac",
      ],
      privacy: { retention: "none" },
      workspace: { persistence: "disabled" },
    });
    expect(tool.workspace.ports).toEqual([
      {
        id: "primary-file",
        direction: "input",
        kind: "file",
        mediaTypes: ["*/*"],
        maxBytes: 100 * 1024 * 1024,
        label: { zh: "待检查文件", en: "File to inspect" },
        primary: true,
      },
    ]);
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "execution history are unavailable",
    );
  });

  it("registers the PDF Merger with secret zero-persistence boundaries", () => {
    const tool = getTool("pdf-merger")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "pdf-page-extractor",
        "pdf-page-organizer",
        "pdf-metadata-inspector",
        "file-type-inspector",
        "archive-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the PDF Page Extractor with secret zero-persistence boundaries", () => {
    const tool = getTool("pdf-page-extractor")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "pdf-merger",
        "pdf-page-organizer",
        "pdf-metadata-inspector",
        "file-type-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the PDF Page Organizer with secret zero-persistence boundaries", () => {
    const tool = getTool("pdf-page-organizer")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "pdf-merger",
        "pdf-page-extractor",
        "pdf-metadata-inspector",
        "file-type-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the PDF Metadata Inspector with secret zero persistence", () => {
    const tool = getTool("pdf-metadata-inspector")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output", "cancel"],
      relatedTools: [
        "pdf-metadata-remover",
        "pdf-text-watermark",
        "pdf-page-organizer",
        "pdf-page-extractor",
        "pdf-merger",
        "file-type-inspector",
      ],
      workspace: {
        persistence: "disabled",
        ports: [
          {
            id: "primary-file",
            direction: "input",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 25 * 1024 * 1024,
            label: { zh: "源 PDF", en: "Source PDF" },
            primary: true,
          },
        ],
      },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the PDF Metadata Remover with secret zero persistence", () => {
    const tool = getTool("pdf-metadata-remover")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output", "cancel"],
      relatedTools: [
        "pdf-text-watermark",
        "pdf-metadata-inspector",
        "pdf-page-organizer",
        "pdf-page-extractor",
        "pdf-merger",
      ],
      workspace: {
        persistence: "disabled",
        ports: [
          expect.objectContaining({
            id: "primary-file",
            direction: "input",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 25 * 1024 * 1024,
            primary: true,
          }),
          expect.objectContaining({
            id: "primary-file-output",
            direction: "output",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 100 * 1024 * 1024,
            primary: true,
          }),
        ],
      },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers PDF Text Watermark with secret zero persistence", () => {
    const tool = getTool("pdf-text-watermark")!;
    expect(tool).toMatchObject({
      category: "pdf-documents-files",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output", "cancel"],
      relatedTools: [
        "pdf-metadata-remover",
        "pdf-metadata-inspector",
        "pdf-page-organizer",
        "pdf-merger",
      ],
      workspace: {
        persistence: "disabled",
        ports: [
          expect.objectContaining({
            id: "primary-file",
            direction: "input",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 25 * 1024 * 1024,
            primary: true,
          }),
          expect.objectContaining({
            id: "primary-file-output",
            direction: "output",
            kind: "file",
            mediaTypes: ["application/pdf"],
            maxBytes: 100 * 1024 * 1024,
            primary: true,
          }),
        ],
      },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers Secret Scanner with value-free zero persistence", () => {
    const tool = getTool("secret-scanner")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output"],
      relatedTools: [
        "personal-data-scanner",
        "text-redactor",
        "env-inspector",
        "http-header-analyzer",
        "database-connection-inspector",
        "jose-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers Personal Data Scanner as candidate-only zero persistence", () => {
    const tool = getTool("personal-data-scanner")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["file"],
      capabilities: ["offline", "file-input", "file-output"],
      relatedTools: [
        "secret-scanner",
        "text-redactor",
        "ip-address-inspector",
        "regex-tester",
        "text-statistics",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.description.en).toContain("format candidates");
  });

  it("registers Text Redactor with no reversible persistence or ports", () => {
    const tool = getTool("text-redactor")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output"],
      relatedTools: [
        "secret-scanner",
        "personal-data-scanner",
        "env-inspector",
        "http-header-analyzer",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the Conventional Commit Validator with local text contracts", () => {
    const tool = getTool("conventional-commit-validator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "commit-message-builder",
        "git-command-builder",
        "gitignore-generator",
        "merge-conflict-resolver",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "conventional commit message",
      }),
      expect.objectContaining({
        direction: "output",
        format: "conventional commit report",
      }),
    ]);
    expect(hasToolCapability(tool, "history")).toBe(true);
  });

  it("registers the Commit Message Builder with local text contracts", () => {
    const tool = getTool("commit-message-builder")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "git-command-builder",
        "conventional-commit-validator",
        "gitignore-generator",
        "semver",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "commit description",
      }),
      expect.objectContaining({
        direction: "output",
        format: "conventional commit message",
      }),
    ]);
    expect(hasToolCapability(tool, "history")).toBe(true);
  });

  it("registers the Git Command Builder with local text contracts", () => {
    const tool = getTool("git-command-builder")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "commit-message-builder",
        "conventional-commit-validator",
        "gitignore-generator",
        "merge-conflict-resolver",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "git workflow field",
      }),
      expect.objectContaining({
        direction: "output",
        format: "posix git command script",
      }),
    ]);
    expect(hasToolCapability(tool, "history")).toBe(true);
  });

  it("registers the SVG Sanitizer without history or workspace ports", () => {
    const tool = getTool("svg-sanitizer")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output"],
      relatedTools: [
        "svg-formatter-minifier",
        "svg-converter",
        "xml-formatter",
        "image-format-converter",
        "image-resizer",
        "file-type-inspector",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the SVG Formatter without history or workspace ports", () => {
    const tool = getTool("svg-formatter-minifier")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output"],
      relatedTools: [
        "svg-sanitizer",
        "svg-converter",
        "xml-formatter",
        "image-format-converter",
        "image-resizer",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the SVG Converter without history or workspace ports", () => {
    const tool = getTool("svg-converter")!;
    expect(tool).toMatchObject({
      category: "image-design",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "cancel"],
      relatedTools: [
        "svg-sanitizer",
        "svg-formatter-minifier",
        "image-format-converter",
        "image-resizer",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
    expect(hasToolCapability(tool, "history")).toBe(false);
  });

  it("registers the Gitignore Generator with local history and text ports", () => {
    const tool = getTool("gitignore-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "editorconfig-generator",
        "prettier-config-generator",
        "eslint-config-generator",
        "env-inspector",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "gitignore custom patterns",
      }),
      expect.objectContaining({ direction: "output", format: "gitignore" }),
    ]);
  });

  it("registers the EditorConfig Generator with safe structured history", () => {
    const tool = getTool("editorconfig-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "gitignore-generator",
        "prettier-config-generator",
        "eslint-config-generator",
        "code-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({ direction: "output", format: "editorconfig" }),
    ]);
  });

  it("registers the Prettier Config Generator with structured history", () => {
    const tool = getTool("prettier-config-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "editorconfig-generator",
        "gitignore-generator",
        "eslint-config-generator",
        "code-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "output",
        format: "prettier config",
      }),
    ]);
  });

  it("registers the ESLint Config Generator with structured history", () => {
    const tool = getTool("eslint-config-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "prettier-config-generator",
        "editorconfig-generator",
        "gitignore-generator",
        "code-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "output",
        format: "eslint flat config",
      }),
    ]);
  });

  it("registers the IP address inspector with personal local boundaries", () => {
    const tool = getTool("ip-address-inspector")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "cidr-subnet-calculator",
        "ip-range-converter",
        "cidr-matcher",
        "network-calculator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "ip address",
      }),
      expect.objectContaining({
        direction: "output",
        format: "ip address report",
      }),
    ]);
  });

  it("registers the CIDR subnet calculator with personal text boundaries", () => {
    const tool = getTool("cidr-subnet-calculator")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "ip-address-inspector",
        "ip-range-converter",
        "cidr-matcher",
        "network-calculator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "cidr network",
      }),
      expect.objectContaining({
        direction: "output",
        format: "cidr subnet report",
      }),
    ]);
  });

  it("registers the IP range converter with personal text boundaries", () => {
    const tool = getTool("ip-range-converter")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "cidr-subnet-calculator",
        "ip-address-inspector",
        "cidr-matcher",
        "network-calculator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "ip range or cidr",
      }),
      expect.objectContaining({
        direction: "output",
        format: "ip range conversion report",
      }),
    ]);
  });

  it("registers the CIDR matcher with personal text boundaries", () => {
    const tool = getTool("cidr-matcher")!;
    expect(tool).toMatchObject({
      category: "network-security",
      sensitivity: "personal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "cidr-subnet-calculator",
        "ip-range-converter",
        "ip-address-inspector",
        "network-calculator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "ip addresses cidr or range",
      }),
      expect.objectContaining({
        direction: "output",
        format: "cidr matcher report",
      }),
    ]);
  });

  it("registers the Meta Tag Generator in the webmaster category", () => {
    const tool = getTool("meta-tag-generator")!;

    expect(toolCategories["webmaster-seo"].name).toEqual({
      zh: "站长与 SEO",
      en: "Webmaster & SEO",
    });
    expect(tool).toMatchObject({
      category: "webmaster-seo",
      sensitivity: "normal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "json-ld-workbench",
        "robots-txt-workbench",
        "sitemap-workbench",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "page title",
      }),
      expect.objectContaining({
        direction: "output",
        format: "meta tag html",
      }),
    ]);
  });

  it("registers the Web App Manifest Generator with local text boundaries", () => {
    const tool = getTool("web-app-manifest-generator")!;

    expect(tool).toMatchObject({
      category: "webmaster-seo",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "favicon-package-generator",
        "pwa-icon-package-generator",
        "meta-tag-generator",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "application name",
      }),
      expect.objectContaining({
        direction: "output",
        format: "web app manifest json",
      }),
    ]);
  });

  it("registers the Favicon Package Generator with secret file boundaries", () => {
    const tool = getTool("favicon-package-generator")!;

    expect(tool).toMatchObject({
      category: "webmaster-seo",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "web-app-manifest-generator",
        "pwa-icon-package-generator",
        "image-resizer",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
  });

  it("registers the PWA Icon Package Generator with secret file boundaries", () => {
    const tool = getTool("pwa-icon-package-generator")!;

    expect(tool).toMatchObject({
      category: "webmaster-seo",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["file"],
      outputTypes: ["file"],
      capabilities: [
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ],
      relatedTools: [
        "web-app-manifest-generator",
        "favicon-package-generator",
        "image-resizer",
      ],
      workspace: { ports: [], persistence: "disabled" },
    });
  });

  it("registers the JSON-LD Workbench with local text boundaries", () => {
    const tool = getTool("json-ld-workbench")!;

    expect(tool).toMatchObject({
      category: "webmaster-seo",
      sensitivity: "normal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "meta-tag-generator",
        "robots-txt-workbench",
        "sitemap-workbench",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "json-ld source",
      }),
      expect.objectContaining({
        direction: "output",
        format: "formatted json-ld",
      }),
    ]);
  });

  it("registers the robots.txt Workbench with local text boundaries", () => {
    const tool = getTool("robots-txt-workbench")!;

    expect(tool).toMatchObject({
      category: "webmaster-seo",
      sensitivity: "normal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "meta-tag-generator",
        "json-ld-workbench",
        "sitemap-workbench",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "robots.txt source",
      }),
      expect.objectContaining({
        direction: "output",
        format: "normalized robots.txt",
      }),
    ]);
  });

  it("registers the Sitemap Workbench with local XML boundaries", () => {
    const tool = getTool("sitemap-workbench")!;

    expect(tool).toMatchObject({
      category: "webmaster-seo",
      sensitivity: "normal",
      executionMode: "local",
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "meta-tag-generator",
        "json-ld-workbench",
        "robots-txt-workbench",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "sitemap xml source",
      }),
      expect.objectContaining({
        direction: "output",
        format: "normalized sitemap xml",
      }),
    ]);
  });

  it("registers the .env Inspector with secret file and redacted workspace boundaries", () => {
    const tool = getTool("env-inspector")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: ["code-formatter", "http-header-analyzer"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "dotenv",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted dotenv report",
      }),
    ]);
  });

  it("registers the Database Connection Inspector with secret redacted boundaries", () => {
    const tool = getTool("database-connection-inspector")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: [
        "sql-ddl-generator",
        "data-to-sql",
        "env-inspector",
        "code-formatter",
        "csv-viewer",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "database connection string",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted database connection report",
      }),
    ]);
  });

  it("registers the SQL DDL Generator with secret local output boundaries", () => {
    const tool = getTool("sql-ddl-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "database-connection-inspector",
        "data-to-sql",
        "code-formatter",
        "csv-viewer",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "output",
        format: "sql ddl",
        primary: true,
      }),
    ]);
  });

  it("registers Data to SQL with secret local worker boundaries", () => {
    const tool = getTool("data-to-sql")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: [
        "sql-ddl-generator",
        "database-connection-inspector",
        "csv-viewer",
        "code-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "csv tsv or json data",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "sql insert",
        primary: true,
      }),
    ]);
  });

  it("registers the Dockerfile analyzer with secret file and redacted workspace boundaries", () => {
    const tool = getTool("dockerfile-analyzer")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: ["env-inspector", "code-formatter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "dockerfile",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted dockerfile report",
      }),
    ]);
  });

  it("registers the Docker Compose analyzer with secret file and redacted workspace boundaries", () => {
    const tool = getTool("docker-compose-analyzer")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: ["dockerfile-analyzer", "env-inspector", "yaml-formatter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "docker compose yaml",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted docker compose report",
      }),
    ]);
  });

  it("registers the Kubernetes analyzer with secret file and redacted workspace boundaries", () => {
    const tool = getTool("kubernetes-manifest-analyzer")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: [
        "docker-compose-analyzer",
        "dockerfile-analyzer",
        "yaml-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "kubernetes yaml",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted kubernetes report",
      }),
    ]);
  });

  it("registers number representation conversion with explicit workspace ports", () => {
    const tool = getTool("number-base-converter")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["base-encoder", "binary-serialization"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "number text",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "number representation report",
      }),
    ]);
  });

  it("registers unit conversion with explicit workspace ports", () => {
    const tool = getTool("unit-converter")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["number-base-converter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "decimal value",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "unit conversion report",
      }),
    ]);
  });

  it("registers math calculations with explicit workspace ports", () => {
    const tool = getTool("math-calculator")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["number-base-converter", "unit-converter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "numeric values",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "math calculation report",
      }),
    ]);
  });

  it("registers network calculations with explicit workspace ports", () => {
    const tool = getTool("network-calculator")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["unit-converter", "math-calculator"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "network calculation values",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "network calculation report",
      }),
    ]);
  });

  it("registers Unix permission conversion with explicit workspace ports", () => {
    const tool = getTool("unix-permissions")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["number-base-converter", "base-encoder"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "unix permission mode",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "unix permission report",
      }),
    ]);
  });

  it("registers SemVer evaluation with explicit workspace ports", () => {
    const tool = getTool("semver")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["unix-permissions", "number-base-converter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "semantic version",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "semantic version report",
      }),
    ]);
  });

  it("registers Cron previews with explicit workspace ports", () => {
    const tool = getTool("cron")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: ["semver", "time-zone-converter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "cron expression",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "cron preview report",
      }),
    ]);
  });

  it("registers Unix time conversion in the date and number category", () => {
    const tool = getTool("unix-time-converter")!;

    expect(toolCategories["date-number-calculation"].name).toEqual({
      zh: "日期、数字与计算",
      en: "Date, numbers & calculations",
    });
    expect(toolCategories["web-api"].name).toEqual({
      zh: "Web 与 API",
      en: "Web & API",
    });
    expect(toolCategories["network-security"].name).toEqual({
      zh: "网络、域名与安全",
      en: "Network, domains & security",
    });
    expect(toolCategories["database-devops"].name).toEqual({
      zh: "数据库与 DevOps",
      en: "Database & DevOps",
    });
    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "time value",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "normalized time report",
      }),
    ]);
  });

  it("registers time zone conversion with explicit workspace ports", () => {
    const tool = getTool("time-zone-converter")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: expect.arrayContaining(["unix-time-converter"]),
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "local date-time",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "time zone conversion report",
      }),
    ]);
  });

  it("registers date difference and age with explicit workspace ports", () => {
    const tool = getTool("date-difference")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: expect.arrayContaining([
        "unix-time-converter",
        "time-zone-converter",
      ]),
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "calendar date",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "date calculation report",
      }),
    ]);
  });

  it("registers countdown with explicit workspace ports", () => {
    const tool = getTool("countdown")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: expect.arrayContaining([
        "unix-time-converter",
        "time-zone-converter",
        "date-difference",
      ]),
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "local date-time",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "countdown report",
      }),
    ]);
  });

  it("registers business day calculation with explicit workspace ports", () => {
    const tool = getTool("business-day")!;

    expect(tool).toMatchObject({
      category: "date-number-calculation",
      sensitivity: "normal",
      inputTypes: ["text"],
      outputTypes: ["text"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: expect.arrayContaining([
        "date-difference",
        "unix-time-converter",
      ]),
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "calendar date",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "business day report",
      }),
    ]);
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

  it.each([
    "json-formatter",
    "yaml-formatter",
    "xml-formatter",
    "toml-formatter",
    "ini-formatter",
    "properties-formatter",
  ] as const)("registers %s with local file import", (slug) => {
    const tool = getTool(slug)!;
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.capabilities).toContain("file-input");
    expect(tool.privacy).toEqual({ retention: "none" });
  });

  it("keeps JOSE inspection session-only because tokens are secret", () => {
    const tool = getTool("jose-inspector")!;
    expect(tool.sensitivity).toBe("secret");
    expect(getToolPrivacyCopy(tool, "en").sensitivityValue).toBe("Secret");
  });

  it("keeps generated secrets output-only and session-only", () => {
    const tool = getTool("secure-generator")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual([]);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        primary: true,
      }),
    ]);
  });

  it("keeps Hash/HMAC input and results session-only", () => {
    const tool = getTool("hash-hmac")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.outputTypes).toEqual(["text"]);
    expect(tool.capabilities).toEqual(
      expect.arrayContaining(["offline", "progress", "cancel", "history"]),
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        primary: true,
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        primary: true,
      }),
    ]);
  });

  it("keeps OTP secrets session-only and disables execution history", () => {
    const tool = getTool("otp-workbench")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        primary: true,
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        primary: true,
      }),
    ]);
  });

  it("keeps AES-GCM keys and payloads session-only", () => {
    const tool = getTool("aes-gcm")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(tool.capabilities).toEqual(
      expect.arrayContaining([
        "offline",
        "file-input",
        "file-output",
        "progress",
        "cancel",
      ]),
    );
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "plaintext or aes-gcm envelope",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "aes-gcm envelope or authenticated plaintext",
      }),
    ]);
  });

  it("keeps SRI source content and metadata session-only", () => {
    const tool = getTool("sri-integrity")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.outputTypes).toEqual(["text"]);
    expect(tool.capabilities).toEqual(
      expect.arrayContaining(["offline", "progress", "cancel", "history"]),
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "resource text",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "sri metadata",
      }),
    ]);
  });

  it("keeps password analysis session-only and returns only a text report", () => {
    const tool = getTool("password-strength")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        primary: true,
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        primary: true,
      }),
    ]);
  });

  it("isolates private key input and exposes only a public JWK output port", () => {
    const tool = getTool("key-pair-workbench")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "public jwk",
        primary: true,
      }),
    ]);
  });

  it("treats certificate metadata as personal and exposes a JSON report", () => {
    const tool = getTool("certificate-inspector")!;
    expect(tool.sensitivity).toBe("personal");
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(tool.capabilities).toEqual(
      expect.arrayContaining(["offline", "progress", "cancel", "history"]),
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "x.509 certificate pem",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "certificate report json",
      }),
    ]);
  });

  it("keeps CSR input session-only and exposes only a redacted JSON report", () => {
    const tool = getTool("csr-inspector")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(tool.capabilities).toEqual(
      expect.arrayContaining(["offline", "progress", "cancel", "history"]),
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "pkcs#10 csr pem",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "csr report json",
      }),
    ]);
  });

  it("isolates CSR generator private keys and exposes only CSR PEM", () => {
    const tool = getTool("csr-generator")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "Drafts, presets, and execution history are unavailable",
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "pkcs#10 csr pem",
        primary: true,
      }),
    ]);
  });

  it("isolates self-signed certificate private keys and exposes only certificate PEM", () => {
    const tool = getTool("self-signed-certificate-generator")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["file"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "Drafts, presets, and execution history are unavailable",
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "x.509 certificate pem",
        primary: true,
      }),
    ]);
  });

  it("keeps PEM / DER private material session-only and out of history", () => {
    const tool = getTool("pem-der-converter")!;
    expect(tool.sensitivity).toBe("secret");
    expect(tool.inputTypes).toEqual(["text", "file"]);
    expect(tool.outputTypes).toEqual(["text", "file"]);
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        format: "pki pem",
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        format: "pki pem",
      }),
    ]);
  });
});
