import { describe, expect, it } from "vitest";

import { getTool, toolCategories } from "../registry";

describe("webmaster-seo registry entries", () => {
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
});
