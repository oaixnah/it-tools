import { describe, expect, it } from "vitest";

import { getTool, hasToolCapability } from "../registry";
import { buildCommitMessage } from "./commit-message-builder";
import { buildGitCommands } from "./git-command-builder";
import {
  gitWorkflowArtifactFileNames,
  gitWorkflowToolSlugs,
} from "./module-contract";
import {
  conventionalCommitTypes,
  gitCommandWorkflows,
  maximumGitWorkflowFooters,
  maximumGitWorkflowInputBytes,
  maximumGitWorkflowLineBytes,
  maximumGitWorkflowLines,
  maximumGitWorkflowOutputBytes,
  maximumGitWorkflowPathspecs,
} from "./types";

describe("Git workflow text module contract", () => {
  it("locks shared catalogs, resources, and artifact names", () => {
    expect(conventionalCommitTypes).toHaveLength(11);
    expect(gitCommandWorkflows).toEqual([
      "create-branch",
      "stage-and-commit",
      "update-from-remote",
      "publish-branch",
    ]);
    expect({
      input: maximumGitWorkflowInputBytes,
      lines: maximumGitWorkflowLines,
      line: maximumGitWorkflowLineBytes,
      output: maximumGitWorkflowOutputBytes,
      footers: maximumGitWorkflowFooters,
      pathspecs: maximumGitWorkflowPathspecs,
    }).toEqual({
      input: 64 * 1024,
      lines: 1_000,
      line: 512,
      output: 128 * 1024,
      footers: 100,
      pathspecs: 100,
    });
    expect(Object.keys(gitWorkflowArtifactFileNames)).toEqual(
      gitWorkflowToolSlugs,
    );
  });

  it("keeps builder output interoperable with validation and commands", () => {
    const message = buildCommitMessage({
      schemaVersion: 1,
      type: "feat",
      scope: "git",
      breaking: false,
      description: "keep module contracts aligned",
      body: "",
      breakingDescription: "",
      footers: [{ token: "Refs", value: "#42" }],
    });
    expect(message.ok).toBe(true);
    if (!message.ok) return;
    expect(message.value.artifact.fileName).toBe(
      gitWorkflowArtifactFileNames["commit-message-builder"],
    );
    const commands = buildGitCommands({
      schemaVersion: 1,
      workflow: "stage-and-commit",
      branch: "",
      startPoint: "",
      remote: "",
      baseBranch: "",
      message: message.value.message,
      pathspecs: ["src/lib/tools/git-workflow/"],
    });
    expect(commands.ok).toBe(true);
    if (!commands.ok) return;
    expect(commands.value.artifact.fileName).toBe(
      gitWorkflowArtifactFileNames["git-command-builder"],
    );
    expect(commands.value.artifact.content).not.toMatch(
      /git reset|git clean|--force|https?:\/\//u,
    );
  });

  it("locks local normal retention and mutual module relations", () => {
    for (const slug of gitWorkflowToolSlugs) {
      const tool = getTool(slug)!;
      expect(tool).toMatchObject({
        category: "database-devops",
        executionMode: "local",
        sensitivity: "normal",
        privacy: { retention: "none" },
        inputTypes: ["text"],
        outputTypes: ["text", "file"],
        capabilities: ["offline", "file-output", "history"],
        requiredPlan: "free",
      });
      expect(hasToolCapability(tool, "history")).toBe(true);
      expect(tool.relatedTools).toEqual(
        expect.arrayContaining(
          gitWorkflowToolSlugs.filter((candidate) => candidate !== slug),
        ),
      );
      expect(tool.workspace.ports).toHaveLength(2);
      expect(tool.workspace.ports.map((port) => port.direction)).toEqual([
        "input",
        "output",
      ]);
      expect(tool.workspace.ports.every((port) => port.kind === "text")).toBe(
        true,
      );
    }
  });
});
