import { describe, expect, it } from "vitest";

import { executeJoseVerificationRequest } from "./transform";
import type { JoseVerificationRequest } from "./types";

const encoder = new TextEncoder();

function base64url(value: Uint8Array | string | object) {
  const bytes =
    value instanceof Uint8Array
      ? value
      : encoder.encode(
          typeof value === "string" ? value : JSON.stringify(value),
        );
  return Buffer.from(bytes).toString("base64url");
}

function request(
  source: string,
  key: JsonWebKey | { keys: JsonWebKey[] },
  detachedPayload?: JoseVerificationRequest["detachedPayload"],
): JoseVerificationRequest {
  return {
    source,
    referenceTimeSeconds: 1_700_000_000,
    key: {
      kind: "jwk-or-jwks",
      source: { kind: "text", text: JSON.stringify(key) },
    },
    detachedPayload,
  };
}

async function valueOf(input: JoseVerificationRequest) {
  const result = await executeJoseVerificationRequest(input);
  if (!result.ok) throw new Error(result.error.message);
  return result.value.report;
}

describe("JWS verification", () => {
  it.each([
    ["HS256", "SHA-256"],
    ["HS384", "SHA-384"],
    ["HS512", "SHA-512"],
  ] as const)(
    "verifies %s and detects payload tampering",
    async (alg, hash) => {
      const secret = crypto.getRandomValues(new Uint8Array(64));
      const header = base64url({ alg, kid: "shared" });
      const payload = base64url({ sub: "123" });
      const signingInput = `${header}.${payload}`;
      const key = await crypto.subtle.importKey(
        "raw",
        secret,
        { name: "HMAC", hash },
        false,
        ["sign"],
      );
      const signature = new Uint8Array(
        await crypto.subtle.sign("HMAC", key, encoder.encode(signingInput)),
      );
      const jwk = {
        kty: "oct",
        kid: "shared",
        alg,
        use: "sig",
        key_ops: ["verify"],
        k: base64url(secret),
      };

      const valid = await valueOf(
        request(`${signingInput}.${base64url(signature)}`, jwk),
      );
      expect(valid.signatures[0]?.verification.status).toBe("valid");
      expect(valid.verification).toMatchObject({
        status: "complete",
        valid: 1,
        invalid: 0,
        unresolved: 0,
      });

      const invalid = await valueOf(
        request(
          `${header}.${base64url({ sub: "tampered" })}.${base64url(signature)}`,
          jwk,
        ),
      );
      expect(invalid.signatures[0]?.verification.status).toBe("invalid");
    },
  );

  it("keeps JWT claim findings separate from cryptographic validity", async () => {
    const secret = crypto.getRandomValues(new Uint8Array(32));
    const protectedValue = base64url({ alg: "HS256" });
    const payload = base64url({ exp: "tomorrow" });
    const signingInput = `${protectedValue}.${payload}`;
    const key = await crypto.subtle.importKey(
      "raw",
      secret,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, encoder.encode(signingInput)),
    );
    const report = await valueOf(
      request(`${signingInput}.${base64url(signature)}`, {
        kty: "oct",
        k: base64url(secret),
        key_ops: ["verify"],
      }),
    );

    expect(report.validStructure).toBe(false);
    expect(report.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "INVALID_NUMERIC_DATE" }),
      ]),
    );
    expect(report.signatures[0]?.verification.status).toBe("valid");
  });

  it.each([
    ["RS256", "RSASSA-PKCS1-v1_5", "SHA-256", undefined, undefined],
    ["RS384", "RSASSA-PKCS1-v1_5", "SHA-384", undefined, undefined],
    ["RS512", "RSASSA-PKCS1-v1_5", "SHA-512", undefined, undefined],
    ["PS256", "RSA-PSS", "SHA-256", undefined, 32],
    ["PS384", "RSA-PSS", "SHA-384", undefined, 48],
    ["PS512", "RSA-PSS", "SHA-512", undefined, 64],
    ["ES256", "ECDSA", "SHA-256", "P-256", undefined],
    ["ES384", "ECDSA", "SHA-384", "P-384", undefined],
    ["ES512", "ECDSA", "SHA-512", "P-521", undefined],
  ] as const)(
    "verifies %s with its JWA parameters",
    async (alg, name, hash, curve, saltLength) => {
      const pair = (await crypto.subtle.generateKey(
        name === "ECDSA"
          ? { name, namedCurve: curve! }
          : {
              name,
              hash,
              modulusLength: 2048,
              publicExponent: new Uint8Array([1, 0, 1]),
            },
        true,
        ["sign", "verify"],
      )) as CryptoKeyPair;
      const protectedValue = base64url({ alg });
      const payload = base64url("payload");
      const signingInput = `${protectedValue}.${payload}`;
      const operation =
        name === "ECDSA"
          ? ({ name, hash } as EcdsaParams)
          : name === "RSA-PSS"
            ? ({ name, saltLength: saltLength! } as RsaPssParams)
            : ({ name } as AlgorithmIdentifier);
      const signature = new Uint8Array(
        await crypto.subtle.sign(
          operation,
          pair.privateKey,
          encoder.encode(signingInput),
        ),
      );
      const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);

      const report = await valueOf(
        request(`${signingInput}.${base64url(signature)}`, {
          ...publicJwk,
          alg,
          use: "sig",
          key_ops: ["verify"],
        }),
      );
      expect(report.signatures[0]?.verification.status).toBe("valid");
    },
    20_000,
  );

  it("selects General JSON signatures by kid and reports unresolved keys", async () => {
    const firstSecret = crypto.getRandomValues(new Uint8Array(32));
    const secondSecret = crypto.getRandomValues(new Uint8Array(32));
    const payload = base64url("hello");
    const signatures = await Promise.all(
      [
        ["first", firstSecret],
        ["missing", secondSecret],
      ].map(async ([kid, secret]) => {
        const protectedValue = base64url({ alg: "HS256", kid });
        const key = await crypto.subtle.importKey(
          "raw",
          secret as Uint8Array,
          { name: "HMAC", hash: "SHA-256" },
          false,
          ["sign"],
        );
        const signature = await crypto.subtle.sign(
          "HMAC",
          key,
          encoder.encode(`${protectedValue}.${payload}`),
        );
        return {
          protected: protectedValue,
          signature: base64url(new Uint8Array(signature)),
        };
      }),
    );
    const report = await valueOf(
      request(JSON.stringify({ payload, signatures }), {
        keys: [
          {
            kty: "oct",
            kid: "first",
            k: base64url(firstSecret),
            key_ops: ["verify"],
          },
        ],
      }),
    );
    expect(report.signatures.map((item) => item.verification.status)).toEqual([
      "valid",
      "key-not-found",
    ]);
    expect(report.verification).toMatchObject({
      status: "partial",
      valid: 1,
      unresolved: 1,
    });
  });

  it("verifies a detached binary RFC 7797 payload", async () => {
    const secret = crypto.getRandomValues(new Uint8Array(32));
    const payload = Uint8Array.from([0, 255, 46, 128]);
    const protectedValue = base64url({
      alg: "HS256",
      b64: false,
      crit: ["b64"],
    });
    const signingInput = new Uint8Array(
      encoder.encode(`${protectedValue}.`).byteLength + payload.byteLength,
    );
    signingInput.set(encoder.encode(`${protectedValue}.`));
    signingInput.set(payload, encoder.encode(`${protectedValue}.`).byteLength);
    const key = await crypto.subtle.importKey(
      "raw",
      secret,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, signingInput),
    );
    const report = await valueOf(
      request(
        `${protectedValue}..${base64url(signature)}`,
        { kty: "oct", k: base64url(secret), key_ops: ["verify"] },
        { kind: "file", bytes: payload, fileName: "payload.bin" },
      ),
    );
    expect(report.signatures[0]?.verification.status).toBe("valid");
  });

  it("verifies an asymmetric JWS with a DER SPKI public key", async () => {
    const pair = (await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;
    const protectedValue = base64url({ alg: "ES256" });
    const payload = base64url("SPKI payload");
    const signingInput = `${protectedValue}.${payload}`;
    const signature = new Uint8Array(
      await crypto.subtle.sign(
        { name: "ECDSA", hash: "SHA-256" },
        pair.privateKey,
        encoder.encode(signingInput),
      ),
    );
    const spki = new Uint8Array(
      await crypto.subtle.exportKey("spki", pair.publicKey),
    );
    const report = await valueOf({
      source: `${signingInput}.${base64url(signature)}`,
      referenceTimeSeconds: 1_700_000_000,
      key: {
        kind: "public-key",
        source: {
          kind: "file",
          bytes: spki,
          fileName: "public-key.der",
        },
      },
    });

    expect(report.signatures[0]?.verification.status).toBe("valid");

    const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const wrongSourceKind = await valueOf({
      source: `${signingInput}.${base64url(signature)}`,
      referenceTimeSeconds: 1_700_000_000,
      key: {
        kind: "public-key",
        source: { kind: "text", text: JSON.stringify(publicJwk) },
      },
    });
    expect(wrongSourceKind.signatures[0]?.verification.status).toBe(
      "key-incompatible",
    );
  });

  it("rejects private asymmetric JWK material and ambiguous JWKS selection", async () => {
    const pair = (await crypto.subtle.generateKey(
      {
        name: "ECDSA",
        namedCurve: "P-256",
      },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;
    const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const privateResult = await executeJoseVerificationRequest(
      request(
        `${base64url({ alg: "ES256" })}.${base64url("x")}.AA`,
        privateJwk,
      ),
    );
    expect(!privateResult.ok && privateResult.error.message).toMatch(
      /private JWK/i,
    );

    const secret = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const ambiguous = await valueOf(
      request(`${base64url({ alg: "HS256" })}.${base64url("x")}.AA`, {
        keys: [
          { kty: "oct", k: secret, key_ops: ["verify"] },
          { kty: "oct", k: secret, key_ops: ["verify"] },
        ],
      }),
    );
    expect(ambiguous.signatures[0]?.verification.status).toBe("ambiguous-key");
  });

  it("blocks unsecured or structurally invalid JWS values", async () => {
    const report = await valueOf(
      request(`${base64url({ alg: "none" })}.${base64url("payload")}.AA`, {
        kty: "oct",
        k: base64url("secret"),
        key_ops: ["verify"],
      }),
    );
    expect(report.verification.status).toBe("blocked");
    expect(report.signatures[0]?.verification.status).toBe("structure-blocked");
  });
});
