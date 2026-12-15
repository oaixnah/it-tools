import { describe, expect, it } from "vitest";

import { executeEncoding } from "./transform";

function base64url(value: string | object | Uint8Array) {
  const source =
    typeof value === "string"
      ? value
      : value instanceof Uint8Array
        ? value
        : JSON.stringify(value);
  return Buffer.from(source).toString("base64url");
}

function valueOf(request: Parameters<typeof executeEncoding>[0]) {
  const result = executeEncoding(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("Punycode domain conversion", () => {
  it.each([
    ["bücher.example", "xn--bcher-kva.example"],
    ["你好.example", "xn--6qq79v.example"],
    ["😀.example", "xn--e28h.example"],
  ])("encodes and decodes %s", (unicode, ascii) => {
    const encoded = valueOf({
      kind: "punycode",
      operation: "encode",
      text: unicode,
    });
    expect(encoded.kind === "punycode" && encoded.text).toBe(ascii);
    const decoded = valueOf({
      kind: "punycode",
      operation: "decode",
      text: ascii,
    });
    expect(decoded.kind === "punycode" && decoded.text).toBe(unicode);
  });

  it("normalizes Unicode dots, NFC, case, and preserves a root dot", () => {
    const result = valueOf({
      kind: "punycode",
      operation: "encode",
      text: "BU\u0308CHER。Example．",
    });
    expect(result.kind === "punycode" && result.text).toBe(
      "xn--bcher-2pa.example.",
    );
    expect(result.kind === "punycode" && result.warnings).toHaveLength(2);
  });

  it("enforces canonical labels and DNS length boundaries", () => {
    for (const text of ["xn--", "bad_name.example", "-bad.example", "a..b"]) {
      const result = executeEncoding({
        kind: "punycode",
        operation: "decode",
        text,
      });
      expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    }
    expect(
      valueOf({
        kind: "punycode",
        operation: "encode",
        text: `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(61)}`,
      }).kind,
    ).toBe("punycode");
    const tooLong = executeEncoding({
      kind: "punycode",
      operation: "encode",
      text: `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(62)}`,
    });
    expect(!tooLong.ok && tooLong.error.code).toBe("INVALID_INPUT");
  });
});

describe("JOSE compact inspection", () => {
  it("decodes JWT claims and reports deterministic time states", () => {
    const token = [
      base64url({ alg: "HS256", typ: "JWT" }),
      base64url({ sub: "123", aud: ["web"], exp: 100, nbf: 300, iat: 250 }),
      base64url(Uint8Array.from([1, 2, 3])),
    ].join(".");
    const result = valueOf({
      kind: "jose-inspect",
      text: token,
      referenceTimeSeconds: 200,
    });
    expect(result).toMatchObject({
      kind: "jose",
      family: "jws",
      serialization: "compact",
      validStructure: true,
      verification: { status: "not-requested" },
      decrypted: false,
    });
    if (result.kind === "jose") {
      expect(result.payload.kind).toBe("json");
      expect(result.claims.find((claim) => claim.name === "exp")?.status).toBe(
        "expired",
      );
      expect(result.claims.find((claim) => claim.name === "nbf")?.status).toBe(
        "not-yet-valid",
      );
      expect(result.claims.find((claim) => claim.name === "iat")?.status).toBe(
        "future",
      );
    }
  });

  it("supports unsecured and RFC 7797 compact JWS", () => {
    const unsecured = valueOf({
      kind: "jose-inspect",
      text: `${base64url({ alg: "none" })}.${base64url({ sub: "guest" })}.`,
      referenceTimeSeconds: 0,
    });
    expect(
      unsecured.kind === "jose" &&
        unsecured.issues.some((item) => item.code === "UNSECURED_JWT"),
    ).toBe(true);

    const raw = valueOf({
      kind: "jose-inspect",
      text: `${base64url({ alg: "HS256", b64: false, crit: ["b64"] })}.hello.${base64url("sig")}`,
      referenceTimeSeconds: 0,
    });
    expect(raw.kind === "jose" && raw.payload).toMatchObject({
      kind: "text",
      text: "hello",
    });
  });

  it("inspects compact JWE without exposing decrypted content", () => {
    const token = [
      base64url({ alg: "dir", enc: "A256GCM" }),
      "",
      base64url(Uint8Array.from([1, 2, 3])),
      base64url("secret"),
      base64url(Uint8Array.from([4, 5, 6])),
    ].join(".");
    const result = valueOf({
      kind: "jose-inspect",
      text: token,
      referenceTimeSeconds: 0,
    });
    expect(result).toMatchObject({
      kind: "jose",
      family: "jwe",
      validStructure: true,
      payload: { kind: "encrypted", byteLength: 6 },
      recipients: [{ encryptedKeyBytes: 0 }],
    });
  });

  it("rejects malformed compact serialization and canonical Base64URL errors", () => {
    for (const text of ["a.b", "e30.!.AA", "e30.A.AA"]) {
      const result = executeEncoding({
        kind: "jose-inspect",
        text,
        referenceTimeSeconds: 0,
      });
      expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    }
  });
});

describe("JOSE JSON serialization inspection", () => {
  it("supports flattened and general JWS", () => {
    const protectedHeader = base64url({ alg: "HS256" });
    const flattened = valueOf({
      kind: "jose-inspect",
      text: JSON.stringify({
        payload: base64url({ sub: "one" }),
        protected: protectedHeader,
        signature: base64url("sig"),
      }),
      referenceTimeSeconds: 0,
    });
    expect(flattened).toMatchObject({
      kind: "jose",
      serialization: "flattened-json",
      signatures: [{ index: 0 }],
    });

    const general = valueOf({
      kind: "jose-inspect",
      text: JSON.stringify({
        payload: base64url("hello"),
        signatures: [
          { protected: protectedHeader, signature: base64url("one") },
          { header: { alg: "ES256" }, signature: base64url("two") },
        ],
      }),
      referenceTimeSeconds: 0,
    });
    expect(general).toMatchObject({
      kind: "jose",
      serialization: "general-json",
      validStructure: true,
    });
    expect(general.kind === "jose" && general.signatures).toHaveLength(2);
  });

  it("reports detached payloads, inconsistent b64, and duplicate headers", () => {
    const result = valueOf({
      kind: "jose-inspect",
      text: JSON.stringify({
        signatures: [
          {
            protected: base64url({ alg: "HS256", b64: false, crit: ["b64"] }),
            signature: base64url("one"),
          },
          {
            protected: base64url({ alg: "HS256" }),
            header: { alg: "HS512" },
            signature: base64url("two"),
          },
        ],
      }),
      referenceTimeSeconds: 0,
    });
    expect(result.kind === "jose" && result.validStructure).toBe(false);
    if (result.kind === "jose") {
      expect(result.payload.kind).toBe("detached");
      expect(result.issues.map((item) => item.code)).toEqual(
        expect.arrayContaining([
          "DETACHED_PAYLOAD",
          "INCONSISTENT_B64",
          "DUPLICATE_HEADER",
        ]),
      );
    }
  });

  it("rejects crit in an unprotected header", () => {
    const result = valueOf({
      kind: "jose-inspect",
      text: JSON.stringify({
        payload: base64url("hello"),
        protected: base64url({ alg: "HS256" }),
        header: { crit: ["custom"] },
        signature: base64url("sig"),
      }),
      referenceTimeSeconds: 0,
    });
    expect(result.kind === "jose" && result.validStructure).toBe(false);
    if (result.kind === "jose") {
      expect(result.issues.map((item) => item.code)).toContain(
        "UNPROTECTED_CRIT",
      );
    }
  });

  it("does not let a __proto__ header supply alg", () => {
    const result = valueOf({
      kind: "jose-inspect",
      text: `{"payload":"${base64url("hello")}","header":{"__proto__":{"alg":"HS256"}},"signature":"${base64url("sig")}"}`,
      referenceTimeSeconds: 0,
    });
    expect(result.kind === "jose" && result.validStructure).toBe(false);
    if (result.kind === "jose") {
      expect(result.issues.map((item) => item.code)).toContain("MISSING_ALG");
    }
  });

  it.each([false, true])("supports %s general JWE serialization", (general) => {
    const protectedHeader = base64url({ enc: "A256GCM" });
    const recipient = { header: { alg: "dir" }, encrypted_key: "" };
    const value = {
      protected: protectedHeader,
      iv: base64url(Uint8Array.from([1, 2])),
      ciphertext: base64url("secret"),
      tag: base64url(Uint8Array.from([3, 4])),
      ...(general ? { recipients: [recipient, recipient] } : recipient),
    };
    const result = valueOf({
      kind: "jose-inspect",
      text: JSON.stringify(value),
      referenceTimeSeconds: 0,
    });
    expect(result).toMatchObject({
      kind: "jose",
      family: "jwe",
      serialization: general ? "general-json" : "flattened-json",
      validStructure: true,
    });
  });

  it("shows binary payload summaries and rejects mixed JSON forms", () => {
    const binary = valueOf({
      kind: "jose-inspect",
      text: JSON.stringify({
        payload: base64url(Uint8Array.from([0xff, 0x00])),
        protected: base64url({ alg: "HS256" }),
        signature: base64url("sig"),
      }),
      referenceTimeSeconds: 0,
    });
    expect(binary.kind === "jose" && binary.payload).toMatchObject({
      kind: "binary",
      byteLength: 2,
      hexPreview: "ff 00",
    });
    const mixed = executeEncoding({
      kind: "jose-inspect",
      text: JSON.stringify({
        payload: "",
        signature: "",
        signatures: [],
      }),
      referenceTimeSeconds: 0,
    });
    expect(!mixed.ok && mixed.error.code).toBe("INVALID_INPUT");
  });
});
