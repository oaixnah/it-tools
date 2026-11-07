import { describe, expect, it } from "vitest";

import {
  calculateUnixPermissions,
  maximumUnixModeLength,
  maximumUnixPermissionClauseCount,
  maximumUnixPermissionExpressionLength,
} from "./transform";
import type { UnixPermissionsRequest, UnixPermissionsResult } from "./types";

function calculate(request: UnixPermissionsRequest): UnixPermissionsResult {
  const result = calculateUnixPermissions(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("Unix permission conversion", () => {
  it("normalizes three-digit octal into structured permissions", () => {
    expect(calculate({ mode: "convert", input: "755" })).toEqual({
      mode: "convert",
      octal: "0755",
      symbolic: "rwxr-xr-x",
      chmod: "chmod 0755",
      permissions: {
        owner: { read: true, write: true, execute: true },
        group: { read: true, write: false, execute: true },
        other: { read: true, write: false, execute: true },
        setuid: false,
        setgid: false,
        sticky: false,
      },
    });
  });

  it.each([
    ["4755", "rwsr-xr-x"],
    ["4644", "rwSr--r--"],
    ["2750", "rwxr-s---"],
    ["1777", "rwxrwxrwt"],
    ["1700", "rwx-----T"],
  ])("formats special mode %s as %s", (input, symbolic) => {
    expect(calculate({ mode: "convert", input })).toMatchObject({
      octal: input,
      symbolic,
    });
  });

  it("parses lowercase and uppercase special symbolic positions", () => {
    expect(calculate({ mode: "convert", input: "rwsr-Sr-t" })).toMatchObject({
      octal: "7745",
      symbolic: "rwsr-Sr-t",
    });
  });

  it("trims surrounding whitespace without accepting file type prefixes", () => {
    expect(calculate({ mode: "convert", input: " 0640 " })).toMatchObject({
      octal: "0640",
      symbolic: "rw-r-----",
    });
    expect(
      calculateUnixPermissions({
        mode: "convert",
        input: "-rwxr-xr-x",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "input" },
    });
  });
});

describe("chmod expression application", () => {
  it("applies ordered additions and removals to an octal base", () => {
    expect(
      calculate({
        mode: "apply",
        base: "0644",
        expression: "u+x,g+w,o-r",
      }),
    ).toMatchObject({
      mode: "apply",
      octal: "0760",
      symbolic: "rwxrw----",
      chmod: "chmod 0760",
    });
  });

  it("supports assignment, a targets, and the sticky bit", () => {
    expect(
      calculate({
        mode: "apply",
        base: "4755",
        expression: "a=rw,u+x,o+t",
      }),
    ).toMatchObject({
      octal: "1766",
      symbolic: "rwxrw-rwT",
    });
  });

  it("sets and clears setuid, setgid, and sticky independently", () => {
    expect(
      calculate({
        mode: "apply",
        base: "0755",
        expression: "u+s,g+s,o+t",
      }),
    ).toMatchObject({ octal: "7755", symbolic: "rwsr-sr-t" });
    expect(
      calculate({
        mode: "apply",
        base: "7755",
        expression: "u-s,g-s,o-t",
      }),
    ).toMatchObject({ octal: "0755", symbolic: "rwxr-xr-x" });
  });

  it("allows an empty assignment to clear one class and its special bit", () => {
    expect(
      calculate({
        mode: "apply",
        base: "7777",
        expression: "g=",
      }),
    ).toMatchObject({ octal: "5707", symbolic: "rws---rwt" });
  });
});

describe("Unix permission validation", () => {
  it("rejects empty, malformed, and over-limit modes", () => {
    expect(
      calculateUnixPermissions({ mode: "convert", input: "" }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "input" },
    });
    expect(
      calculateUnixPermissions({ mode: "convert", input: "888" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path: "input" },
    });
    expect(
      calculateUnixPermissions({
        mode: "convert",
        input: "0".repeat(maximumUnixModeLength + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "input" },
    });
  });

  it.each([
    "u+X",
    "+x",
    "g=u",
    "au+r",
    "uu+r",
    "o+s",
    "u+t",
    "u++x",
    "u+r,",
    "u+rr",
    "u+",
  ])("rejects unsupported or malformed expression %s", (expression) => {
    expect(
      calculateUnixPermissions({
        mode: "apply",
        base: "0755",
        expression,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_EXPRESSION" },
    });
  });

  it("rejects empty and over-limit expressions with stable paths", () => {
    expect(
      calculateUnixPermissions({
        mode: "apply",
        base: "0755",
        expression: "",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "expression" },
    });
    expect(
      calculateUnixPermissions({
        mode: "apply",
        base: "0755",
        expression: `u+${"r".repeat(maximumUnixPermissionExpressionLength)}`,
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "expression" },
    });
    expect(
      calculateUnixPermissions({
        mode: "apply",
        base: "0755",
        expression: Array.from(
          { length: maximumUnixPermissionClauseCount + 1 },
          () => "u=",
        ).join(","),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "expression" },
    });
  });

  it("validates the base before the expression and rejects unknown modes", () => {
    expect(
      calculateUnixPermissions({
        mode: "apply",
        base: "",
        expression: "u+x",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "base" },
    });
    expect(
      calculateUnixPermissions({
        mode: "inspect",
      } as unknown as UnixPermissionsRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "mode" },
    });
  });
});
