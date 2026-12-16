import { describe, expect, it } from "vitest";

import { getTool, hasToolCapability } from "../registry";

describe("database-devops registry entries", () => {
  it("registers the Conventional Commit Validator with local text contracts", () => {
    const tool = getTool("conventional-commit-validator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "commit-message-builder",
        "git-command-builder",
        "gitignore-generator",
        "merge-conflict-resolver",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "conventional commit message",
      }),
      expect.objectContaining({
        direction: "output",
        format: "conventional commit report",
      }),
    ]);
    expect(hasToolCapability(tool, "history")).toBe(true);
  });

  it("registers the Commit Message Builder with local text contracts", () => {
    const tool = getTool("commit-message-builder")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "git-command-builder",
        "conventional-commit-validator",
        "gitignore-generator",
        "semver",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "commit description",
      }),
      expect.objectContaining({
        direction: "output",
        format: "conventional commit message",
      }),
    ]);
    expect(hasToolCapability(tool, "history")).toBe(true);
  });

  it("registers the Git Command Builder with local text contracts", () => {
    const tool = getTool("git-command-builder")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "commit-message-builder",
        "conventional-commit-validator",
        "gitignore-generator",
        "merge-conflict-resolver",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "git workflow field",
      }),
      expect.objectContaining({
        direction: "output",
        format: "posix git command script",
      }),
    ]);
    expect(hasToolCapability(tool, "history")).toBe(true);
  });

  it("registers the Gitignore Generator with local history and text ports", () => {
    const tool = getTool("gitignore-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "editorconfig-generator",
        "prettier-config-generator",
        "eslint-config-generator",
        "env-inspector",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "gitignore custom patterns",
      }),
      expect.objectContaining({ direction: "output", format: "gitignore" }),
    ]);
  });

  it("registers the EditorConfig Generator with safe structured history", () => {
    const tool = getTool("editorconfig-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "gitignore-generator",
        "prettier-config-generator",
        "eslint-config-generator",
        "code-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({ direction: "output", format: "editorconfig" }),
    ]);
  });

  it("registers the Prettier Config Generator with structured history", () => {
    const tool = getTool("prettier-config-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "editorconfig-generator",
        "gitignore-generator",
        "eslint-config-generator",
        "code-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "output",
        format: "prettier config",
      }),
    ]);
  });

  it("registers the ESLint Config Generator with structured history", () => {
    const tool = getTool("eslint-config-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "normal",
      executionMode: "local",
      privacy: { retention: "none" },
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "prettier-config-generator",
        "editorconfig-generator",
        "gitignore-generator",
        "code-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "output",
        format: "eslint flat config",
      }),
    ]);
  });

  it("registers the .env Inspector with secret file and redacted workspace boundaries", () => {
    const tool = getTool("env-inspector")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: ["code-formatter", "http-header-analyzer"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "dotenv",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted dotenv report",
      }),
    ]);
  });

  it("registers the Database Connection Inspector with secret redacted boundaries", () => {
    const tool = getTool("database-connection-inspector")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: [
        "sql-ddl-generator",
        "data-to-sql",
        "env-inspector",
        "code-formatter",
        "csv-viewer",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "database connection string",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted database connection report",
      }),
    ]);
  });

  it("registers the SQL DDL Generator with secret local output boundaries", () => {
    const tool = getTool("sql-ddl-generator")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-output", "history"],
      relatedTools: [
        "database-connection-inspector",
        "data-to-sql",
        "code-formatter",
        "csv-viewer",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "output",
        format: "sql ddl",
        primary: true,
      }),
    ]);
  });

  it("registers Data to SQL with secret local worker boundaries", () => {
    const tool = getTool("data-to-sql")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: [
        "sql-ddl-generator",
        "database-connection-inspector",
        "csv-viewer",
        "code-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "csv tsv or json data",
        primary: true,
      }),
      expect.objectContaining({
        direction: "output",
        format: "sql insert",
        primary: true,
      }),
    ]);
  });

  it("registers the Dockerfile analyzer with secret file and redacted workspace boundaries", () => {
    const tool = getTool("dockerfile-analyzer")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: ["env-inspector", "code-formatter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "dockerfile",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted dockerfile report",
      }),
    ]);
  });

  it("registers the Docker Compose analyzer with secret file and redacted workspace boundaries", () => {
    const tool = getTool("docker-compose-analyzer")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: ["dockerfile-analyzer", "env-inspector", "yaml-formatter"],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "docker compose yaml",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted docker compose report",
      }),
    ]);
  });

  it("registers the Kubernetes analyzer with secret file and redacted workspace boundaries", () => {
    const tool = getTool("kubernetes-manifest-analyzer")!;
    expect(tool).toMatchObject({
      category: "database-devops",
      sensitivity: "secret",
      executionMode: "local",
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: ["offline", "file-input", "file-output", "history"],
      relatedTools: [
        "docker-compose-analyzer",
        "dockerfile-analyzer",
        "yaml-formatter",
      ],
    });
    expect(tool.workspace.ports).toEqual([
      expect.objectContaining({
        direction: "input",
        format: "kubernetes yaml",
      }),
      expect.objectContaining({
        direction: "output",
        format: "redacted kubernetes report",
      }),
    ]);
  });
});
