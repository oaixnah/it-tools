import { describe, expect, it } from "vitest";

import {
  declaredContentLength,
  hasJsonContentType,
  readBearerToken,
  readBoundedBytes,
  readBoundedTextBody,
  readJsonBody,
} from "./request";

function request(body: string, headers: Record<string, string> = {}) {
  return new Request("https://tools.example/api", {
    method: "POST",
    headers,
    body,
  });
}

describe("server request helpers", () => {
  it("reads exact JSON content within the declared and UTF-8 byte limits", async () => {
    await expect(
      readJsonBody(
        request('{"ok":true}', {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Length": "11",
        }),
        11,
      ),
    ).resolves.toEqual({ ok: true });
    await expect(
      readJsonBody(
        request("{}", {
          "Content-Type": "text/plain",
          "Content-Length": "2",
        }),
        10,
      ),
    ).resolves.toBeNull();
    await expect(
      readJsonBody(
        request("{", {
          "Content-Type": "application/json",
          "Content-Length": "1",
        }),
        10,
      ),
    ).resolves.toBeNull();
  });

  it("rejects invalid declared lengths and oversized UTF-8 bodies", async () => {
    await expect(
      readJsonBody(
        request("{}", {
          "Content-Type": "application/json",
          "Content-Length": "11",
        }),
        10,
      ),
    ).resolves.toBeNull();
    await expect(
      readJsonBody(
        request("{}", {
          "Content-Type": "application/json",
          "Content-Length": "invalid",
        }),
        10,
      ),
    ).resolves.toBeNull();
    await expect(
      readJsonBody(
        request(`"${"界".repeat(4)}"`, {
          "Content-Type": "application/json",
        }),
        10,
      ),
    ).resolves.toBeNull();
  });

  it("matches exact and prefix JSON content types separately", () => {
    expect(
      hasJsonContentType(new Headers({ "content-type": "application/json" })),
    ).toBe(true);
    expect(
      hasJsonContentType(
        new Headers({ "content-type": "application/json; x" }),
      ),
    ).toBe(true);
    expect(
      hasJsonContentType(
        new Headers({ "content-type": "application/json-patch" }),
      ),
    ).toBe(false);
    expect(
      hasJsonContentType(
        new Headers({ "content-type": "application/json-patch" }),
        "prefix",
      ),
    ).toBe(true);
    expect(hasJsonContentType(new Headers())).toBe(false);
  });

  it("reads bounded text and bytes with failure reasons", async () => {
    await expect(readBoundedTextBody(request("hello"), 5)).resolves.toBe(
      "hello",
    );
    await expect(readBoundedTextBody(request("hello"), 4)).resolves.toBeNull();
    expect(declaredContentLength(new Headers({ "content-length": "7" }))).toBe(
      7,
    );
    expect(declaredContentLength(new Headers())).toBe(0);

    const ok = await readBoundedBytes(request("hello"), 5);
    expect(ok).toEqual({
      ok: true,
      bytes: new Uint8Array([104, 101, 108, 108, 111]),
    });
    await expect(readBoundedBytes(request("hello"), 4)).resolves.toEqual({
      ok: false,
      reason: "too-large",
    });

    const broken = {
      headers: new Headers(),
      arrayBuffer: async () => {
        throw new Error("read failed");
      },
    } as unknown as Request;
    await expect(readBoundedBytes(broken, 10)).resolves.toEqual({
      ok: false,
      reason: "read-failed",
    });
  });

  it("parses bearer tokens without changing the token value", () => {
    expect(
      readBearerToken(new Headers({ authorization: "Bearer secret" })),
    ).toBe("secret");
    expect(
      readBearerToken(new Headers({ authorization: "Bearer " })),
    ).toBeNull();
    expect(
      readBearerToken(new Headers({ authorization: "bearer secret" })),
    ).toBeNull();
    expect(readBearerToken(new Headers())).toBeNull();
  });
});
