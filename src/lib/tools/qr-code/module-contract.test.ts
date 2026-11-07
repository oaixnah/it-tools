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
      "wifi-qr-generator",
      "contact-qr-generator",
      "calendar-event-qr-generator",
      "email-qr-generator",
      "phone-qr-generator",
      "geo-qr-generator",
      "otp-workbench",
    ]);
  });

  it("keeps the Wi-Fi generator local, secret, non-persistent, and workspace compatible", () => {
    const tool = getTool("wifi-qr-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "secret",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output"],
      relatedTools: [
        "qr-code-generator",
        "contact-qr-generator",
        "calendar-event-qr-generator",
      ],
      workspace: { persistence: "disabled" },
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing registered Wi-Fi QR Generator");
    expect(hasToolCapability(tool, "history")).toBe(false);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "wifi ssid",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "wifi configuration payload",
        primary: true,
      }),
    ]);
    expect(searchTools("Wi-Fi QR", "en")[0]?.slug).toBe("wifi-qr-generator");
    expect(searchTools("无线网络二维码", "zh")[0]?.slug).toBe(
      "wifi-qr-generator",
    );
  });

  it("keeps the contact generator local, personal, opt-in, and workspace compatible", () => {
    const tool = getTool("contact-qr-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "personal",
      privacy: { retention: "none" },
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
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing registered Contact QR Generator");
    expect(hasToolCapability(tool, "history")).toBe(true);
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "contact display name",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "vcard 3.0 contact payload",
        primary: true,
      }),
    ]);
    expect(searchTools("contact vCard", "en")[0]?.slug).toBe(
      "contact-qr-generator",
    );
    expect(searchTools("联系人二维码", "zh")[0]?.slug).toBe(
      "contact-qr-generator",
    );
  });

  it("keeps the calendar event generator local, personal, opt-in, and workspace compatible", () => {
    const tool = getTool("calendar-event-qr-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "personal",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "qr-code-generator",
        "contact-qr-generator",
        "email-qr-generator",
        "geo-qr-generator",
      ],
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing Calendar Event QR Generator");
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
    expect(searchTools("calendar iCalendar", "en")[0]?.slug).toBe(
      "calendar-event-qr-generator",
    );
    expect(searchTools("日历事件二维码", "zh")[0]?.slug).toBe(
      "calendar-event-qr-generator",
    );
  });

  it("keeps the email generator local, personal, opt-in, and workspace compatible", () => {
    const tool = getTool("email-qr-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "personal",
      privacy: { retention: "none" },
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
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing Email QR Generator");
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
    expect(searchTools("mailto", "en")[0]?.slug).toBe("email-qr-generator");
    expect(searchTools("邮件二维码", "zh")[0]?.slug).toBe("email-qr-generator");
  });

  it("keeps the phone generator local, personal, opt-in, and workspace compatible", () => {
    const tool = getTool("phone-qr-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "personal",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "qr-code-generator",
        "contact-qr-generator",
        "email-qr-generator",
        "geo-qr-generator",
      ],
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing Phone QR Generator");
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
    expect(searchTools("E.164", "en")[0]?.slug).toBe("phone-qr-generator");
    expect(searchTools("电话二维码", "zh")[0]?.slug).toBe("phone-qr-generator");
  });

  it("keeps the geo generator local, personal, opt-in, and workspace compatible", () => {
    const tool = getTool("geo-qr-generator");
    expect(tool).toMatchObject({
      category: "qr-barcode",
      executionMode: "local",
      sensitivity: "personal",
      privacy: { retention: "none" },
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
    });
    expect(tool).toBeDefined();
    if (!tool) throw new Error("Missing Geo QR Generator");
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
    expect(searchTools("latitude", "en")[0]?.slug).toBe("geo-qr-generator");
    expect(searchTools("位置二维码", "zh")[0]?.slug).toBe("geo-qr-generator");
  });
});
