import {
  assertReportCommit,
  resolvePnpmRuntime,
} from "../../../scripts/report-release-candidate.mjs";

describe("resolvePnpmRuntime", () => {
  it("uses the invoked pnpm version when it matches the repository contract", () => {
    expect(
      resolvePnpmRuntime(
        "pnpm@11.1.0",
        "pnpm/11.1.0 npm/? node/v24.0.0 darwin arm64",
      ),
    ).toEqual({
      version: "11.1.0",
      configured: "11.1.0",
      source: "npm_config_user_agent",
    });
  });

  it("falls back to the declared version without invoking a package manager", () => {
    expect(resolvePnpmRuntime("pnpm@11.1.0", undefined)).toEqual({
      version: "11.1.0",
      configured: "11.1.0",
      source: "packageManager",
    });
  });

  it("accepts an integrity suffix in the packageManager declaration", () => {
    expect(
      resolvePnpmRuntime("pnpm@11.1.0+sha512-deadbeef", undefined),
    ).toEqual({
      version: "11.1.0",
      configured: "11.1.0",
      source: "packageManager",
    });
  });

  it("rejects a mismatched invoked version", () => {
    expect(() =>
      resolvePnpmRuntime("pnpm@11.1.0", "pnpm/11.2.0 npm/? node/v24.0.0"),
    ).toThrow("Invoked pnpm 11.2.0 does not match packageManager pnpm@11.1.0.");
  });

  it("rejects a missing exact pnpm contract", () => {
    expect(() => resolvePnpmRuntime("npm@11.1.0", undefined)).toThrow(
      "package.json must declare an exact pnpm packageManager version.",
    );
    expect(() => resolvePnpmRuntime("pnpm@latest", undefined)).toThrow(
      "package.json must declare an exact pnpm packageManager version.",
    );
  });
});

describe("assertReportCommit", () => {
  it("accepts evidence from the candidate commit", () => {
    expect(() =>
      assertReportCommit("PWA", "a".repeat(40), "a".repeat(40)),
    ).not.toThrow();
  });

  it("rejects evidence from another commit", () => {
    expect(() =>
      assertReportCommit("PWA", "a".repeat(40), "b".repeat(40)),
    ).toThrow("PWA report belongs to another commit; regenerate it.");
  });
});
