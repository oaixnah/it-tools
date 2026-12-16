import { describe, expect, it } from "vitest";

import {
  getTool,
  getToolPrivacyCopy,
  hasToolCapability,
  toolCategories,
} from "../registry";

describe("image-design registry entries", () => {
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
});
