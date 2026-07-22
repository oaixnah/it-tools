import { describe, expect, it } from "vitest";

import { bytesToBase64 } from "@/lib/tools/binary";
import {
  joseAlgorithmDetails,
  supportedJoseAlgorithms,
  type SupportedJoseAlgorithm,
} from "@/lib/tools/jws-verification/algorithms";
import { encodePrivateKeyPem } from "@/lib/tools/key-pair/transform";
import { executeJoseSigningRequest } from "./transform";
import type { JoseSigningRequest } from "./types";

function base64url(bytes: Uint8Array) {
  return bytesToBase64(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

async function signingKey(algorithm: SupportedJoseAlgorithm) {
  const details = joseAlgorithmDetails[algorithm];
  if (details.family === "hmac") {
    return {
      kind: "text" as const,
      text: JSON.stringify({
        kty: "oct",
        k: base64url(crypto.getRandomValues(new Uint8Array(64))),
        alg: algorithm,
        use: "sig",
        key_ops: ["sign"],
      }),
    };
  }
  const pair = (await crypto.subtle.generateKey(
    details.family === "ecdsa"
      ? { name: "ECDSA", namedCurve: details.curve }
      : {
          name: details.family === "rsa-pss" ? "RSA-PSS" : "RSASSA-PKCS1-v1_5",
          hash: details.hash,
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
        },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  return {
    kind: "text" as const,
    text: JSON.stringify(await crypto.subtle.exportKey("jwk", pair.privateKey)),
  };
}

async function request(
  algorithm: SupportedJoseAlgorithm,
  overrides: Partial<JoseSigningRequest> = {},
): Promise<JoseSigningRequest> {
  return {
    algorithm,
    serialization: "compact",
    payload: { kind: "text", text: "hello, 世界" },
    key: await signingKey(algorithm),
    protectedHeader: {},
    detached: false,
    unencodedPayload: false,
    referenceTimeSeconds: 1_700_000_000,
    ...overrides,
  };
}

describe("JWS signing", () => {
  it.each(supportedJoseAlgorithms)(
    "generates and self-verifies %s compact JWS",
    async (algorithm) => {
      const result = await executeJoseSigningRequest(await request(algorithm));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.serialized.split(".")).toHaveLength(3);
      expect(result.value.report.signatures[0]).toMatchObject({
        algorithm,
        verification: { status: "valid" },
      });
      expect(result.value.reportJson).not.toContain('"d"');
      expect(result.value.reportJson).not.toContain('"k"');
    },
    20_000,
  );

  it("creates flattened JSON with guided and advanced protected headers", async () => {
    const result = await executeJoseSigningRequest(
      await request("HS256", {
        serialization: "flattened-json",
        protectedHeader: {
          kid: "local-key",
          typ: "JWT",
          cty: "application/json",
          advancedJson: JSON.stringify({ tenant: "example" }),
        },
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const output = JSON.parse(result.value.serialized) as Record<
      string,
      string
    >;
    const header = JSON.parse(
      Buffer.from(output.protected, "base64url").toString("utf8"),
    ) as Record<string, unknown>;
    expect(header).toEqual({
      alg: "HS256",
      kid: "local-key",
      typ: "JWT",
      cty: "application/json",
      tenant: "example",
    });
    expect(output.payload).toBeTruthy();
  });

  it("supports detached binary RFC 7797 payloads without exposing them", async () => {
    const payload = Uint8Array.from([0, 255, 46, 128]);
    const result = await executeJoseSigningRequest(
      await request("HS256", {
        serialization: "flattened-json",
        payload: { kind: "file", bytes: payload, fileName: "payload.bin" },
        detached: true,
        unencodedPayload: true,
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.parse(result.value.serialized)).not.toHaveProperty("payload");
    expect(result.value.report.payload.kind).toBe("detached");
    expect(result.value.reportJson).not.toContain("00ff2e80");
  });

  it("accepts an empty payload and PKCS#8 private key", async () => {
    const details = joseAlgorithmDetails.ES256;
    const pair = (await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: details.curve },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;
    const pkcs8 = new Uint8Array(
      await crypto.subtle.exportKey("pkcs8", pair.privateKey),
    );
    const result = await executeJoseSigningRequest(
      await request("ES256", {
        payload: { kind: "text", text: "" },
        key: { kind: "text", text: encodePrivateKeyPem(pkcs8) },
      }),
    );
    if (!result.ok) throw new Error(result.error.message);
    expect(result.ok).toBe(true);
    expect(result.value.payloadByteLength).toBe(0);
    expect(result.value.key.sourceFormat).toBe("pkcs8-pem");
    expect(result.value.report.signatures[0]?.verification.status).toBe(
      "valid",
    );
  });

  it("rejects unsafe or conflicting protected Header parameters", async () => {
    for (const advancedJson of [
      '{"alg":"none"}',
      '{"crit":["custom"]}',
      '{"jku":"https://example.com/keys"}',
      '{"__proto__":{"polluted":true}}',
      "[]",
      "{",
    ]) {
      const result = await executeJoseSigningRequest(
        await request("HS256", {
          protectedHeader: { advancedJson },
        }),
      );
      expect(result).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT", path: "protectedHeader" },
      });
    }
  });

  it("enforces detached, key strength, metadata, and embedded size rules", async () => {
    const compactUnencoded = await executeJoseSigningRequest(
      await request("HS256", { unencodedPayload: true }),
    );
    expect(compactUnencoded).toMatchObject({
      ok: false,
      error: { path: "detached" },
    });

    const shortHmac = await executeJoseSigningRequest(
      await request("HS512", {
        key: {
          kind: "text",
          text: JSON.stringify({
            kty: "oct",
            k: base64url(new Uint8Array(32)),
            key_ops: ["sign"],
          }),
        },
      }),
    );
    expect(shortHmac).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "key" },
    });

    const wrongMetadata = await executeJoseSigningRequest(
      await request("HS256", {
        key: {
          kind: "text",
          text: JSON.stringify({
            kty: "oct",
            k: base64url(new Uint8Array(32)),
            alg: "HS512",
            key_ops: ["sign"],
          }),
        },
      }),
    );
    expect(wrongMetadata).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "key" },
    });

    const oversized = await executeJoseSigningRequest(
      await request("HS256", {
        payload: { kind: "text", text: "x".repeat(4 * 1024 * 1024) },
      }),
    );
    expect(oversized).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "payload" },
    });
  });
});
