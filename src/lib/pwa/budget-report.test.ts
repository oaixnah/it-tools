import {
  parsePwaPrecacheManifest,
  resolvePwaReportCommit,
} from "../../../scripts/report-pwa-budget.mjs";

describe("parsePwaPrecacheManifest", () => {
  it("accepts a structured manifest with revision values", () => {
    const source = JSON.stringify({
      schemaVersion: 1,
      entries: [
        { url: "/offline", revision: "test-revision" },
        { url: "/_next/static/chunks/app.js", revision: null },
      ],
    });

    expect(parsePwaPrecacheManifest(source, "fixture.json")).toEqual([
      { url: "/offline", revision: "test-revision" },
      { url: "/_next/static/chunks/app.js", revision: null },
    ]);
  });

  it("rejects malformed, unsupported, and empty manifests", () => {
    expect(() => parsePwaPrecacheManifest("{not-json", "fixture.json")).toThrow(
      "Unable to parse PWA precache manifest fixture.json",
    );
    expect(() =>
      parsePwaPrecacheManifest(
        JSON.stringify({
          schemaVersion: 2,
          entries: [{ url: "/offline", revision: null }],
        }),
        "fixture.json",
      ),
    ).toThrow("Unsupported PWA precache manifest schema in fixture.json");
    expect(() =>
      parsePwaPrecacheManifest(
        JSON.stringify({ schemaVersion: 1, entries: [] }),
        "fixture.json",
      ),
    ).toThrow("No precache entries found in fixture.json");
  });

  it("rejects invalid URLs, missing revisions, and duplicates", () => {
    expect(() =>
      parsePwaPrecacheManifest(
        JSON.stringify({
          schemaVersion: 1,
          entries: [{ url: "../offline", revision: null }],
        }),
        "fixture.json",
      ),
    ).toThrow("Invalid PWA precache URL at index 0 in fixture.json");
    expect(() =>
      parsePwaPrecacheManifest(
        JSON.stringify({
          schemaVersion: 1,
          entries: [{ url: "/offline" }],
        }),
        "fixture.json",
      ),
    ).toThrow("Invalid PWA precache revision at index 0 in fixture.json");
    expect(() =>
      parsePwaPrecacheManifest(
        JSON.stringify({
          schemaVersion: 1,
          entries: [
            { url: "/offline", revision: null },
            { url: "/offline", revision: null },
          ],
        }),
        "fixture.json",
      ),
    ).toThrow("Duplicate PWA precache URL in fixture.json: /offline");
  });
});

describe("resolvePwaReportCommit", () => {
  it("prefers the git revision when git is available", () => {
    expect(
      resolvePwaReportCommit({
        env: { IT_TOOLS_APP_REVISION: "b".repeat(40) },
        runGit: () => "a".repeat(40),
      }),
    ).toBe("a".repeat(40));
  });

  it("uses the build revision when git metadata is unavailable", () => {
    const runGit = () => {
      throw Object.assign(new Error("spawnSync git ENOENT"), {
        code: "ENOENT",
      });
    };
    expect(
      resolvePwaReportCommit({
        env: { IT_TOOLS_APP_REVISION: "b".repeat(40) },
        runGit,
      }),
    ).toBe("b".repeat(40));
  });

  it("falls back to the GitHub SHA when the build revision is missing or invalid", () => {
    const runGit = () => {
      throw new Error("git unavailable");
    };
    expect(
      resolvePwaReportCommit({
        env: {
          IT_TOOLS_APP_REVISION: "not-a-commit",
          GITHUB_SHA: "c".repeat(40),
        },
        runGit,
      }),
    ).toBe("c".repeat(40));
  });

  it("fails closed without a valid commit source", () => {
    const runGit = () => {
      throw new Error("git unavailable");
    };
    expect(() =>
      resolvePwaReportCommit({
        env: { IT_TOOLS_APP_REVISION: "main", GITHUB_SHA: "" },
        runGit,
      }),
    ).toThrow("Unable to resolve commit for PWA budget report");
  });
});
