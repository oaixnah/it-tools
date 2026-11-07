import { describe, expect, it } from "vitest";

import { buildGitCommands } from "./git-command-builder";
import {
  maximumGitWorkflowInputBytes,
  maximumGitWorkflowLineBytes,
  maximumGitWorkflowLines,
  type GitCommandBuilderRequest,
} from "./types";

function request(
  patch: Partial<GitCommandBuilderRequest> = {},
): GitCommandBuilderRequest {
  return {
    schemaVersion: 1,
    workflow: "create-branch",
    branch: "feat/local-tools",
    startPoint: "main",
    remote: "origin",
    baseBranch: "main",
    message: "feat(git): add safe commands",
    pathspecs: ["src/tool.ts"],
    ...patch,
  };
}

describe("buildGitCommands", () => {
  it("creates a branch from an optional start point", () => {
    const result = buildGitCommands(request());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.commands).toEqual([
      "git switch --create 'feat/local-tools' 'main'",
    ]);
    expect(result.value.artifact).toMatchObject({
      kind: "command-sequence",
      fileName: "git-commands.sh",
    });
  });

  it("stages literal paths and safely quotes a Conventional Commit", () => {
    const result = buildGitCommands(
      request({
        workflow: "stage-and-commit",
        message: "fix(shell): preserve user's path",
        pathspecs: ["src/user's file.ts", "文档/"],
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.commands[0]).toBe(
      "git add -- ':(literal)src/user'\\''s file.ts' ':(literal)文档/'",
    );
    expect(result.value.commands[1]).toBe(
      "git commit --message 'fix(shell): preserve user'\\''s path'",
    );
  });

  it("updates from a remote baseline without pull or force flags", () => {
    const result = buildGitCommands(
      request({ workflow: "update-from-remote" }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.commands).toEqual([
      "git fetch -- 'origin' 'main'",
      "git rebase 'origin/main'",
    ]);
  });

  it("publishes a branch without force", () => {
    const result = buildGitCommands(request({ workflow: "publish-branch" }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.commands).toEqual([
      "git push --set-upstream -- 'origin' 'feat/local-tools'",
    ]);
    expect(result.value.artifact.content).not.toMatch(/--force|reset|clean/u);
  });

  it.each([
    ["branch", request({ branch: "../escape" })],
    ["branch", request({ branch: "feature.lock" })],
    ["startPoint", request({ startPoint: "main~1" })],
    [
      "remote",
      request({ workflow: "publish-branch", remote: "https://host/repo" }),
    ],
    [
      "baseBranch",
      request({ workflow: "update-from-remote", baseBranch: "bad branch" }),
    ],
    [
      "message",
      request({ workflow: "stage-and-commit", message: "not conventional" }),
    ],
    [
      "pathspecs.0",
      request({ workflow: "stage-and-commit", pathspecs: ["../secret"] }),
    ],
  ])("rejects unsafe %s input", (path, input) => {
    const result = buildGitCommands(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.path).toBe(path);
  });

  it("rejects empty and excessive pathspec lists", () => {
    const empty = buildGitCommands(
      request({ workflow: "stage-and-commit", pathspecs: [] }),
    );
    expect(empty.ok).toBe(false);
    const excessive = buildGitCommands(
      request({
        workflow: "stage-and-commit",
        pathspecs: Array.from({ length: 101 }, (_, index) => `src/${index}`),
      }),
    );
    expect(excessive.ok).toBe(false);
  });

  it("rejects NUL, oversized lines, line counts, and aggregate bytes", () => {
    expect(buildGitCommands(request({ branch: "bad\0name" })).ok).toBe(false);
    expect(
      buildGitCommands(
        request({ branch: "x".repeat(maximumGitWorkflowLineBytes + 1) }),
      ).ok,
    ).toBe(false);
    const lines = buildGitCommands(
      request({
        message: [
          "feat(git): keep lines bounded",
          "",
          ...Array(maximumGitWorkflowLines).fill("x"),
        ].join("\n"),
        workflow: "stage-and-commit",
      }),
    );
    expect(lines.ok).toBe(false);
    const bytes = buildGitCommands(
      request({
        message: [
          "feat(git): keep bytes bounded",
          "",
          ...Array(140).fill("x".repeat(500)),
        ].join("\n"),
        workflow: "stage-and-commit",
      }),
    );
    expect(bytes.ok).toBe(false);
    expect(maximumGitWorkflowInputBytes).toBe(65_536);
  });

  it("rejects malformed requests", () => {
    expect(buildGitCommands(null).ok).toBe(false);
    expect(buildGitCommands({ schemaVersion: 2 }).ok).toBe(false);
  });
});
