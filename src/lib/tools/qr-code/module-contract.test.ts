import { describe, expect, it } from "vitest";

import {
  getRelatedTools,
  getTool,
  getToolPrivacyCopy,
  hasToolCapability,
  toolCategories,
} from "../registry";
import { searchTools } from "../search";

describe("structured QR content module contracts", () => {
  it("registers the bilingual QR and barcode category", () => {
    expect(toolCategories["qr-barcode"].name).toEqual({
      zh: "二维码与条码",
      en: "QR codes & barcodes",
    });
  });

  it("keeps the QR generator local, secret, non-persistent, and workspace compatible", () => {
    const tool = getTool("qr-code-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "secret",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output"],
      workspace: { persistence: "disabled" },
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing registered QR Code Generator");
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "Drafts, presets, and execution history are unavailable",
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        id: "primary-text",
        direction: "input",
        kind: "text",
        format: "qr code payload",
        primary: true,
      }),
      expect.objectContaining({
        id: "primary-text-output",
        direction: "output",
        kind: "text",
        format: "qr code svg",
        primary: true,
      }),
    ]);
  });

  it("keeps the QR generator discoverable and related to the OTP QR workflow", () => {
    expect(searchTools("QR generator", "en")[0]?.slug).toBe(
      "qr-code-generator",
    );
    expect(searchTools("二维码", "zh")[0]?.slug).toBe("qr-code-generator");
    const tool = getTool("qr-code-generator");
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing registered QR Code Generator");
    expect(getRelatedTools(tool).map((related) => related.slug)).toEqual([
      "otp-workbench",
    ]);
  });
});
