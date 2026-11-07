import { describe, expect, it, vi } from "vitest";

import { getTool, hasToolCapability } from "../registry";
import { generateEmailQrCode } from "./email-transform";
import { generateGeoQrCode, normalizeGeoCoordinate } from "./geo-transform";
import {
  generatePhoneQrCode,
  normalizeGlobalPhoneNumber,
} from "./phone-transform";
import { defaultQrCodeOptions } from "./transform";
import type { QrCodeRenderer } from "./types";

function renderer(): QrCodeRenderer {
  return {
    inspect: vi.fn(() => ({ version: 5, moduleCount: 37 })),
    renderSvg: vi.fn(async (payload: string) => `<svg>${payload}</svg>`),
    renderPngDataUrl: vi.fn(async () => "data:image/png;base64,bW9kdWxl"),
  };
}

describe("communication and location QR module", () => {
  it("generates deterministic mailto, tel, and geo payloads through the shared QR renderer", async () => {
    const adapter = renderer();
    const [email, phone, geo] = await Promise.all([
      generateEmailQrCode(
        {
          version: 1,
          recipient: "ada@example.com",
          subject: "Review",
          body: "Section 2",
          ...defaultQrCodeOptions,
        },
        adapter,
      ),
      generatePhoneQrCode(
        {
          version: 1,
          phoneNumber: "+1 (212) 555-0187",
          ...defaultQrCodeOptions,
        },
        adapter,
      ),
      generateGeoQrCode(
        {
          version: 1,
          latitude: "31.230400",
          longitude: "121.473700",
          label: "People's Square",
          ...defaultQrCodeOptions,
        },
        adapter,
      ),
    ]);
    expect(email).toMatchObject({
      ok: true,
      value: {
        payload: "mailto:ada@example.com?subject=Review&body=Section%202",
        qrCode: { qrVersion: 5, moduleCount: 37 },
      },
    });
    expect(phone).toMatchObject({
      ok: true,
      value: {
        payload: "tel:+12125550187",
        qrCode: { qrVersion: 5, moduleCount: 37 },
      },
    });
    expect(geo).toMatchObject({
      ok: true,
      value: {
        payload:
          "geo:31.2304,121.4737?q=31.2304%2C121.4737%28People%27s%20Square%29",
        qrCode: { qrVersion: 5, moduleCount: 37 },
      },
    });
  });

  it("uses one control-character boundary across communication and location inputs", async () => {
    await expect(
      generateEmailQrCode(
        {
          version: 1,
          recipient: "ada@example.com",
          subject: "unsafe\nsubject",
          body: "",
          ...defaultQrCodeOptions,
        },
        renderer(),
      ),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "subject" },
    });
    expect(normalizeGlobalPhoneNumber("+1\n2125550187")).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "phoneNumber" },
    });
    expect(normalizeGeoCoordinate("31\n.2304", "latitude")).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "latitude" },
    });
  });

  it("keeps the three tools mutually related, personal, opt-in, and memory-only", () => {
    const slugs = [
      "email-qr-generator",
      "phone-qr-generator",
      "geo-qr-generator",
    ] as const;
    for (const slug of slugs) {
      const tool = getTool(slug);
      expect(tool).toMatchObject({
        executionMode: "local",
        sensitivity: "personal",
        privacy: { retention: "none" },
        capabilities: ["offline", "file-output", "history"],
      });
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing ${slug}`);
      expect(hasToolCapability(tool, "history")).toBe(true);
      for (const related of slugs.filter((candidate) => candidate !== slug))
        expect(tool.relatedTools).toContain(related);
      expect(tool.workspace.ports).toEqual([
        expect.objectContaining({ direction: "input", primary: true }),
        expect.objectContaining({ direction: "output", primary: true }),
      ]);
    }
  });
});
