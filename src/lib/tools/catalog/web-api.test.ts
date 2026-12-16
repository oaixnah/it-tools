import { describe, expect, it } from "vitest";

import { getTool } from "../registry";

describe("web-api registry entries", () => {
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
});
