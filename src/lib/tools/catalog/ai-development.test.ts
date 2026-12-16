import { describe, expect, it } from "vitest";

import { getTool, toolCategories } from "../registry";

describe("ai-development registry entries", () => {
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
});
