import { describe, expect, it } from "vitest";

import {
  getRelatedTools,
  getTool,
  getToolPrivacyCopy,
  hasToolCapability,
} from "../registry";
import { searchTools } from "../search";
import { maximumMatrixBarcodeInputBytes } from "./matrix-transform";
import {
  bwipLinearBarcodeRenderer,
  bwipMatrixBarcodeRenderer,
  bwipRetailBarcodeRenderer,
} from "./render";
import { generateMatrixBarcode } from "./matrix-transform";
import { generateRetailBarcode } from "./retail-transform";
import {
  barcodeWorkerTimeoutMs,
  barcodeWorkerUrl,
  defaultBarcodeAppearance,
  generateLinearBarcode,
  maximumBarcodeDimension,
  maximumBarcodeInputBytes,
  maximumBarcodePngBytes,
  maximumBarcodeSvgBytes,
  maximumLinearBarcodeInputBytes,
} from "./transform";

describe("multi-format barcode module contracts", () => {
  it("shares one bounded worker, appearance contract, and distinct fixed artifacts", () => {
    expect({
      barcodeWorkerUrl,
      barcodeWorkerTimeoutMs,
      maximumBarcodeInputBytes,
      maximumLinearBarcodeInputBytes,
      maximumMatrixBarcodeInputBytes,
      maximumBarcodeSvgBytes,
      maximumBarcodePngBytes,
      maximumBarcodeDimension,
      defaultBarcodeAppearance,
    }).toEqual({
      barcodeWorkerUrl: "/workers/barcode.worker.js",
      barcodeWorkerTimeoutMs: 30_000,
      maximumBarcodeInputBytes: 2_048,
      maximumLinearBarcodeInputBytes: 128,
      maximumMatrixBarcodeInputBytes: 1_500,
      maximumBarcodeSvgBytes: 2 * 1_024 * 1_024,
      maximumBarcodePngBytes: 8 * 1_024 * 1_024,
      maximumBarcodeDimension: 4_096,
      defaultBarcodeAppearance: {
        scale: 3,
        padding: 10,
        foreground: "#000000",
        background: "#FFFFFF",
        includeText: true,
      },
    });

    const linear = generateLinearBarcode(
      {
        version: 1,
        symbology: "code128",
        text: "MODULE-128",
        ...defaultBarcodeAppearance,
      },
      bwipLinearBarcodeRenderer,
    );
    const retail = generateRetailBarcode(
      {
        version: 1,
        symbology: "ean13",
        text: "400638133393",
        ...defaultBarcodeAppearance,
      },
      bwipRetailBarcodeRenderer,
    );
    const matrix = generateMatrixBarcode(
      {
        version: 1,
        symbology: "datamatrix",
        text: "Module 条码",
        ...defaultBarcodeAppearance,
        includeText: false,
      },
      bwipMatrixBarcodeRenderer,
    );
    expect(linear).toMatchObject({
      ok: true,
      value: { svgFileName: "linear-barcode.svg" },
    });
    expect(retail).toMatchObject({
      ok: true,
      value: { svgFileName: "retail-barcode.svg" },
    });
    expect(matrix).toMatchObject({
      ok: true,
      value: { svgFileName: "matrix-barcode.svg" },
    });
  });
  it("keeps the linear generator local, secret, non-persistent, and workspace compatible", () => {
    const tool = getTool("linear-barcode-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "secret",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "progress", "cancel"],
      workspace: { persistence: "disabled" },
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing Linear Barcode Generator");
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(getToolPrivacyCopy(tool, "en").workspace).toContain(
      "Drafts, presets, and execution history are unavailable",
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        kind: "text",
        format: "linear barcode value",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        kind: "text",
        format: "linear barcode svg",
        primary: true,
      }),
    ]);
  });

  it("keeps Code 128 and Code 39 discoverable beside the generic QR workflow", () => {
    expect(searchTools("Code 128", "en")[0]?.slug).toBe(
      "linear-barcode-generator",
    );
    expect(searchTools("一维码", "zh")[0]?.slug).toBe(
      "linear-barcode-generator",
    );
    const tool = getTool("linear-barcode-generator");
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing Linear Barcode Generator");
    expect(getRelatedTools(tool).map((related) => related.slug)).toEqual([
      "retail-barcode-generator",
      "matrix-barcode-generator",
      "qr-code-generator",
    ]);
  });

  it("keeps the retail generator local, secret, non-persistent, and discoverable", () => {
    const tool = getTool("retail-barcode-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "secret",
      privacy: { retention: "none" },
      capabilities: ["offline", "file-output", "progress", "cancel"],
      relatedTools: [
        "linear-barcode-generator",
        "matrix-barcode-generator",
        "qr-code-generator",
      ],
      workspace: { persistence: "disabled" },
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing Retail Barcode Generator");
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(searchTools("EAN-13", "en")[0]?.slug).toBe(
      "retail-barcode-generator",
    );
    expect(searchTools("商品条码", "zh")[0]?.slug).toBe(
      "retail-barcode-generator",
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({ format: "retail barcode digits" }),
      expect.objectContaining({ format: "retail barcode svg" }),
    ]);
  });

  it("keeps the matrix generator local, secret, non-persistent, and discoverable", () => {
    const tool = getTool("matrix-barcode-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "secret",
      privacy: { retention: "none" },
      capabilities: ["offline", "file-output", "progress", "cancel"],
      relatedTools: [
        "linear-barcode-generator",
        "retail-barcode-generator",
        "qr-code-generator",
      ],
      workspace: { persistence: "disabled" },
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing Matrix Barcode Generator");
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(searchTools("Data Matrix", "en")[0]?.slug).toBe(
      "matrix-barcode-generator",
    );
    expect(searchTools("二维条码", "zh")[0]?.slug).toBe(
      "matrix-barcode-generator",
    );
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({ format: "matrix barcode text" }),
      expect.objectContaining({ format: "matrix barcode svg" }),
    ]);
  });
});
