import { describe, expect, it } from "vitest";

import {
  evaluateSemVer,
  maximumSemVerInputLength,
  maximumSemVerRangeAlternatives,
  maximumSemVerRangeLength,
} from "./transform";
import type {
  SemVerCompareResult,
  SemVerRangeResult,
  SemVerRequest,
} from "./types";

function evaluate(request: SemVerRequest) {
  const result = evaluateSemVer(request);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function compare(left: string, right: string): SemVerCompareResult {
  return evaluate({ mode: "compare", left, right }) as SemVerCompareResult;
}

function range(version: string, value: string): SemVerRangeResult {
  return evaluate({
    mode: "range",
    version,
    range: value,
  }) as SemVerRangeResult;
}

describe("strict SemVer comparison", () => {
  it("publishes parsed version components and precedence", () => {
    expect(compare("1.2.3-alpha.1+linux.x86", "1.2.3")).toEqual({
      mode: "compare",
      left: {
        version: "1.2.3-alpha.1+linux.x86",
        major: "1",
        minor: "2",
        patch: "3",
        prerelease: ["alpha", "1"],
        build: ["linux", "x86"],
      },
      right: {
        version: "1.2.3",
        major: "1",
        minor: "2",
        patch: "3",
        prerelease: [],
        build: [],
      },
      comparison: -1,
      relation: "less",
    });
  });

  it.each([
    ["1.0.0-alpha", "1.0.0-alpha.1"],
    ["1.0.0-alpha.1", "1.0.0-alpha.beta"],
    ["1.0.0-alpha.beta", "1.0.0-beta"],
    ["1.0.0-beta", "1.0.0-beta.2"],
    ["1.0.0-beta.2", "1.0.0-beta.11"],
    ["1.0.0-beta.11", "1.0.0-rc.1"],
    ["1.0.0-rc.1", "1.0.0"],
  ])("orders %s before %s", (left, right) => {
    expect(compare(left, right)).toMatchObject({
      comparison: -1,
      relation: "less",
    });
    expect(compare(right, left)).toMatchObject({
      comparison: 1,
      relation: "greater",
    });
  });

  it("ignores build metadata and compares arbitrarily large core numbers", () => {
    expect(compare("1.0.0+one", "1.0.0+two")).toMatchObject({
      comparison: 0,
      relation: "equal",
    });
    expect(
      compare(
        "90071992547409931234567890.0.0",
        "90071992547409931234567889.999.999",
      ),
    ).toMatchObject({ comparison: 1 });
  });

  it.each([
    "",
    "1",
    "1.2",
    " 1.2.3 ",
    "v1.2.3",
    "=1.2.3",
    "01.2.3",
    "1.02.3",
    "1.2.03",
    "1.2.3-01",
    "1.2.3-alpha..1",
    "1.2.3+",
    "1.2.3_foo",
  ])("rejects non-strict version %s", (version) => {
    expect(
      evaluateSemVer({ mode: "compare", left: version, right: "1.0.0" }),
    ).toMatchObject({
      ok: false,
      error: {
        code: version === "" ? "EMPTY_INPUT" : "INVALID_INPUT",
        path: "left",
      },
    });
  });

  it("rejects an over-limit version with a stable path", () => {
    expect(
      evaluateSemVer({
        mode: "compare",
        left: `1.0.0+${"a".repeat(maximumSemVerInputLength)}`,
        right: "1.0.0",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "left" },
    });
  });
});

describe("SemVer range matching", () => {
  it.each([
    ["1.5.0", ">=1.2.0 <2.0.0", true],
    ["2.0.0", ">=1.2.0 <2.0.0", false],
    ["2.1.0", "1.2.x || >=2.0.0 <3.0.0", true],
    ["3.0.0", "1.2.x || >=2.0.0 <3.0.0", false],
    ["1.4.5", "1.2.3 - 2.3.4", true],
    ["2.3.5", "1.2.3 - 2.3.4", false],
    ["2.3.9", "1.2 - 2.3", true],
    ["2.4.0", "1.2 - 2.3", false],
  ])("tests %s against %s", (version, value, satisfies) => {
    expect(range(version, value).satisfies).toBe(satisfies);
  });

  it.each([
    ["1.9.9", "^1.2.3", true],
    ["2.0.0", "^1.2.3", false],
    ["0.2.9", "^0.2.3", true],
    ["0.3.0", "^0.2.3", false],
    ["0.0.3", "^0.0.3", true],
    ["0.0.4", "^0.0.3", false],
    ["1.2.9", "~1.2.3", true],
    ["1.3.0", "~1.2.3", false],
    ["1.9.0", "~1", true],
    ["2.0.0", "~1", false],
  ])("applies caret or tilde range %s to %s", (version, value, satisfies) => {
    expect(range(version, value).satisfies).toBe(satisfies);
  });

  it.each([
    ["1.2.9", "1.2", true],
    ["1.3.0", "1.2", false],
    ["1.9.9", "1.x", true],
    ["2.0.0", "1.*", false],
    ["99.0.0", "*", true],
    ["1.3.0", ">1.2", true],
    ["1.2.9", ">1.2", false],
    ["2.9.9", "<=2", true],
    ["3.0.0", "<=2", false],
  ])(
    "expands partial or wildcard range %s for %s",
    (version, value, satisfies) => {
      expect(range(version, value).satisfies).toBe(satisfies);
    },
  );

  it("reports the matched alternative index", () => {
    expect(range("2.1.0", "1.x || 2.x || 3.x")).toMatchObject({
      range: "1.x || 2.x || 3.x",
      satisfies: true,
      matchedAlternative: 1,
    });
    expect(range("4.0.0", "1.x || 2.x || 3.x")).toMatchObject({
      satisfies: false,
      matchedAlternative: null,
    });
  });

  it("requires a same-core explicit prerelease comparator", () => {
    expect(range("1.2.3-beta.2", ">=1.2.3-beta.1 <2.0.0").satisfies).toBe(true);
    expect(range("1.2.4-beta.1", ">=1.2.3-beta.1 <2.0.0").satisfies).toBe(
      false,
    );
    expect(range("1.2.3-beta.1", ">=1.0.0 <2.0.0").satisfies).toBe(false);
    expect(range("1.2.3-beta.1", "*").satisfies).toBe(false);
  });

  it("keeps build metadata out of range precedence", () => {
    expect(range("1.2.3+linux", "=1.2.3+darwin").satisfies).toBe(true);
  });
});

describe("SemVer range validation", () => {
  it.each([
    "",
    "latest",
    "v1.2.3",
    "1.2.3, <2.0.0",
    "1.2.3 ||",
    "|| 1.2.3",
    "1.2.3 -",
    "1.2.x.4",
    "1.x.2",
    "^^1.2.3",
    ">=*",
  ])("rejects unsupported or malformed range %s", (value) => {
    expect(
      evaluateSemVer({
        mode: "range",
        version: "1.2.3",
        range: value,
      }),
    ).toMatchObject({
      ok: false,
      error: {
        code: value === "" ? "EMPTY_INPUT" : "INVALID_EXPRESSION",
        path: "range",
      },
    });
  });

  it("rejects range length and alternative count limits", () => {
    expect(
      evaluateSemVer({
        mode: "range",
        version: "1.2.3",
        range: "1".repeat(maximumSemVerRangeLength + 1),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "range" },
    });
    expect(
      evaluateSemVer({
        mode: "range",
        version: "1.2.3",
        range: Array.from(
          { length: maximumSemVerRangeAlternatives + 1 },
          () => "1.x",
        ).join(" || "),
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "range" },
    });
  });

  it("validates the version before the range and rejects unknown modes", () => {
    expect(
      evaluateSemVer({
        mode: "range",
        version: "",
        range: "",
      }),
    ).toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT", path: "version" },
    });
    expect(
      evaluateSemVer({
        mode: "inspect",
      } as unknown as SemVerRequest),
    ).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VALUE", path: "mode" },
    });
  });
});
