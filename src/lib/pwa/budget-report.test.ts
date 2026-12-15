import { resolvePwaReportCommit } from "../../../scripts/report-pwa-budget.mjs";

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
