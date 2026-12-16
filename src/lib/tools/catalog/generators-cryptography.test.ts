import { describe, expect, it } from "vitest";

import { getTool, getToolPrivacyCopy, hasToolCapability } from "../registry";

describe("generators-cryptography registry entries", () => {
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
