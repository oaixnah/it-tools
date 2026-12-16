import { describe, expect, it } from "vitest";

import {
  getTool,
  getToolPrivacyCopy,
  hasToolCapability,
  toolCategories,
} from "../registry";

describe("qr-barcode registry entries", () => {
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
});
