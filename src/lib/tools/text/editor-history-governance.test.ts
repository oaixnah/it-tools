import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import { getTool } from "@/lib/tools/registry";
import {
  codeEditorHistorySourceContracts,
  nativeTextareaHistoryExclusions,
} from "./editor-history-governance";

const repositoryRoot = process.cwd();
const featureRoot = join(repositoryRoot, "src/features/tools");

type EditorMode = "editable" | "readOnly" | "conditional";

interface EditorInstance {
  mode: EditorMode;
  hasHistoryControls: boolean;
  line: number;
}

function featureSources(directory = featureRoot): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return featureSources(path);
    return entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx")
      ? [path]
      : [];
  });
}

function repositoryPath(path: string) {
  return relative(repositoryRoot, path).replaceAll("\\", "/");
}

function jsxAttribute(
  node: ts.JsxOpeningLikeElement,
  name: string,
): ts.JsxAttribute | undefined {
  return node.attributes.properties.find(
    (attribute): attribute is ts.JsxAttribute =>
      ts.isJsxAttribute(attribute) && attribute.name.getText() === name,
  );
}

function inspectImportedFields(
  path: string,
  moduleSpecifier: string,
  exportedName: string,
): EditorInstance[] {
  const source = readFileSync(path, "utf8");
  const file = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const aliases = new Set<string>();

  for (const statement of file.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      statement.moduleSpecifier.getText(file) !== `"${moduleSpecifier}"` ||
      !statement.importClause?.namedBindings ||
      !ts.isNamedImports(statement.importClause.namedBindings)
    )
      continue;
    for (const element of statement.importClause.namedBindings.elements) {
      if ((element.propertyName?.text ?? element.name.text) === exportedName)
        aliases.add(element.name.text);
    }
  }

  const instances: EditorInstance[] = [];
  function visit(node: ts.Node) {
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      aliases.has(node.tagName.getText(file))
    ) {
      const readOnly = jsxAttribute(node, "readOnly");
      const mode: EditorMode = !readOnly
        ? "editable"
        : readOnly.initializer
          ? "conditional"
          : "readOnly";
      instances.push({
        mode,
        hasHistoryControls: Boolean(jsxAttribute(node, "historyControls")),
        line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
      });
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return instances;
}

function inspectWorkspaceFields(
  path: string,
  exportedName: "WorkspaceCodeEditor" | "WorkspaceTextarea",
): EditorInstance[] {
  return inspectImportedFields(
    path,
    "@/features/tools/workspace-fields",
    exportedName,
  );
}

function inspectNativeTextareas(path: string): EditorInstance[] {
  return inspectImportedFields(path, "@/components/ui/textarea", "Textarea");
}

function inspectEditors(path: string): EditorInstance[] {
  return inspectWorkspaceFields(path, "WorkspaceCodeEditor");
}

describe("CodeMirror edit history governance", () => {
  it("locks every tool-level CodeMirror source and registered adopter", () => {
    const actualSources = featureSources()
      .filter((path) => inspectEditors(path).length > 0)
      .map(repositoryPath)
      .sort();
    const expectedSources = codeEditorHistorySourceContracts
      .map((contract) => contract.sourceFile)
      .sort();
    expect(actualSources).toEqual(expectedSources);

    for (const contract of codeEditorHistorySourceContracts) {
      for (const slug of contract.toolSlugs) {
        expect(getTool(slug)?.slug, contract.sourceFile).toBe(slug);
      }
      expect(contract.editableFields.length).toBeGreaterThanOrEqual(
        contract.editableEditors,
      );
      expect(contract.excludedFields.length).toBeGreaterThanOrEqual(
        contract.readOnlyEditors,
      );
    }
  });

  it("requires history on editable editors and excludes read-only outputs", () => {
    let editable = 0;
    let readOnly = 0;
    let conditional = 0;

    for (const contract of codeEditorHistorySourceContracts) {
      const instances = inspectEditors(
        join(repositoryRoot, contract.sourceFile),
      );
      const counts = { editable: 0, readOnly: 0, conditional: 0 };
      for (const instance of instances) {
        counts[instance.mode] += 1;
        if (instance.mode === "readOnly") {
          expect(
            instance.hasHistoryControls,
            `${contract.sourceFile}:${instance.line}`,
          ).toBe(false);
        } else {
          expect(
            instance.hasHistoryControls,
            `${contract.sourceFile}:${instance.line}`,
          ).toBe(true);
        }
      }
      expect(counts, contract.sourceFile).toEqual({
        editable: contract.editableEditors,
        readOnly: contract.readOnlyEditors,
        conditional: contract.conditionalEditors,
      });
      editable += counts.editable;
      readOnly += counts.readOnly;
      conditional += counts.conditional;
    }

    expect({ editable, readOnly, conditional }).toEqual({
      editable: 52,
      readOnly: 10,
      conditional: 1,
    });
  });

  it("locks native textarea exclusions to explicit product boundaries", () => {
    const slugs = nativeTextareaHistoryExclusions.flatMap(
      (candidate) => candidate.toolSlugs,
    );
    expect(slugs).toHaveLength(1);
    for (const candidate of nativeTextareaHistoryExclusions) {
      const instances = inspectWorkspaceFields(
        join(repositoryRoot, candidate.sourceFile),
        "WorkspaceTextarea",
      );
      expect(
        instances.some((instance) => instance.mode === "editable"),
        candidate.sourceFile,
      ).toBe(true);
      for (const slug of candidate.toolSlugs) {
        expect(getTool(slug)?.slug, candidate.sourceFile).toBe(slug);
      }
      expect(candidate.reason).toBe(
        "secret-zero-persistence-without-history-capability",
      );
    }
  });

  it("keeps only read-only outputs on migrated native textareas", () => {
    const readOnlyOutputSources = [
      "src/features/tools/text/text-tool-shared.tsx",
      "src/features/tools/text-escape/text-escape.tsx",
      "src/features/tools/text-generator/text-generator.tsx",
      "src/features/tools/url-encoder/url-encoder.tsx",
      "src/features/tools/punycode-converter/punycode-converter.tsx",
      "src/features/tools/unicode-inspector/unicode-inspector.tsx",
    ];
    for (const sourceFile of readOnlyOutputSources) {
      expect(
        inspectWorkspaceFields(
          join(repositoryRoot, sourceFile),
          "WorkspaceTextarea",
        ).map((instance) => instance.mode),
        sourceFile,
      ).toEqual(["readOnly"]);
    }
    expect(
      inspectWorkspaceFields(
        join(repositoryRoot, "src/features/tools/text-diff/text-diff-tool.tsx"),
        "WorkspaceTextarea",
      ),
    ).toEqual([]);
    const noNativeTextareaSources = [
      "src/features/tools/commit-message-builder/commit-message-builder.tsx",
      "src/features/tools/conventional-commit-validator/conventional-commit-validator.tsx",
      "src/features/tools/curl-request-converter/curl-request-converter.tsx",
      "src/features/tools/git-command-builder/git-command-builder.tsx",
      "src/features/tools/env-inspector/env-inspector.tsx",
      "src/features/tools/dockerfile-analyzer/dockerfile-analyzer.tsx",
      "src/features/tools/docker-compose-analyzer/docker-compose-analyzer.tsx",
      "src/features/tools/kubernetes-manifest-analyzer/kubernetes-manifest-analyzer.tsx",
      "src/features/tools/cache-control-analyzer/cache-control-analyzer.tsx",
      "src/features/tools/cors-analyzer/cors-analyzer.tsx",
      "src/features/tools/http-header-analyzer/http-header-analyzer.tsx",
      "src/features/tools/http-request-builder/http-request-builder.tsx",
      "src/features/tools/database-connection-inspector/database-connection-inspector.tsx",
      "src/features/tools/gitignore-generator/gitignore-generator.tsx",
      "src/features/tools/request-code-generator/request-code-generator.tsx",
      "src/features/tools/math-calculator/math-calculator-workbench.tsx",
      "src/features/tools/business-day/business-day-workbench.tsx",
      "src/features/tools/cidr-matcher/cidr-matcher.tsx",
    ];
    for (const sourceFile of noNativeTextareaSources) {
      expect(
        inspectWorkspaceFields(
          join(repositoryRoot, sourceFile),
          "WorkspaceTextarea",
        ),
        sourceFile,
      ).toEqual([]);
    }
  });

  it("locks the custom text history batch to local zero-retention tools", () => {
    const slugs = [
      "text-escape",
      "text-generator",
      "url-encoder",
      "punycode-converter",
    ] as const;
    for (const slug of slugs) {
      expect(getTool(slug)).toMatchObject({
        slug,
        executionMode: "local",
        sensitivity: "normal",
        privacy: { retention: "none" },
      });
    }
  });

  it("locks the developer text history batch to local zero-retention tools", () => {
    const tools = [
      ["commit-message-builder", "normal"],
      ["conventional-commit-validator", "normal"],
      ["curl-request-converter", "secret"],
      ["git-command-builder", "normal"],
    ] as const;
    for (const [slug, sensitivity] of tools) {
      expect(getTool(slug)).toMatchObject({
        slug,
        executionMode: "local",
        sensitivity,
        privacy: { retention: "none" },
        capabilities: expect.arrayContaining(["offline", "history"]),
      });
    }
  });

  it("locks the strict DevOps history batch to secret local file tools", () => {
    const slugs = [
      "env-inspector",
      "dockerfile-analyzer",
      "docker-compose-analyzer",
      "kubernetes-manifest-analyzer",
    ] as const;
    for (const slug of slugs) {
      expect(getTool(slug)).toMatchObject({
        slug,
        executionMode: "local",
        sensitivity: "secret",
        privacy: { retention: "none" },
        inputTypes: ["text", "file"],
        capabilities: expect.arrayContaining([
          "offline",
          "file-input",
          "history",
        ]),
      });
    }
  });

  it("locks the HTTP configuration history batch to its privacy tiers", () => {
    const tools = [
      ["cache-control-analyzer", "normal"],
      ["cors-analyzer", "personal"],
      ["http-header-analyzer", "secret"],
      ["http-request-builder", "secret"],
    ] as const;
    for (const [slug, sensitivity] of tools) {
      expect(getTool(slug)).toMatchObject({
        slug,
        executionMode: "local",
        sensitivity,
        privacy: { retention: "none" },
        inputTypes: ["text"],
        outputTypes: ["text", "file"],
        capabilities: expect.arrayContaining(["offline", "history"]),
      });
    }
  });

  it("locks the remaining explicit history batch and QR exclusion", () => {
    const tools = [
      ["database-connection-inspector", "secret", ["text", "file"]],
      ["gitignore-generator", "normal", ["text"]],
      ["request-code-generator", "secret", ["text"]],
    ] as const;
    for (const [slug, sensitivity, inputTypes] of tools) {
      expect(getTool(slug)).toMatchObject({
        slug,
        executionMode: "local",
        sensitivity,
        privacy: { retention: "none" },
        inputTypes,
        outputTypes: ["text", "file"],
        capabilities: expect.arrayContaining(["offline", "history"]),
      });
    }
    expect(getTool("database-connection-inspector")).toMatchObject({
      capabilities: expect.arrayContaining(["file-input"]),
    });
    expect(getTool("qr-code-generator")).toMatchObject({
      executionMode: "local",
      sensitivity: "secret",
      privacy: { retention: "none" },
      workspace: { persistence: "disabled" },
    });
    expect(getTool("qr-code-generator")?.capabilities).not.toContain("history");
  });

  it("locks line-oriented calculation history to local zero-retention tools", () => {
    const tools = [
      ["business-day", "normal"],
      ["cidr-matcher", "personal"],
      ["math-calculator", "normal"],
    ] as const;
    for (const [slug, sensitivity] of tools) {
      expect(getTool(slug)).toMatchObject({
        slug,
        executionMode: "local",
        sensitivity,
        privacy: { retention: "none" },
        inputTypes: ["text"],
        capabilities: expect.arrayContaining(["offline", "history"]),
      });
    }
    for (const sourceFile of [
      "src/features/tools/business-day/business-day-workbench.tsx",
      "src/features/tools/cidr-matcher/cidr-matcher.tsx",
      "src/features/tools/math-calculator/math-calculator-workbench.tsx",
    ]) {
      expect(inspectNativeTextareas(join(repositoryRoot, sourceFile))).toEqual(
        [],
      );
    }
  });

  it("locks line-oriented calculation workspace and artifact contracts", () => {
    const tools = [
      ["business-day", ["text"]],
      ["cidr-matcher", ["text", "file"]],
      ["math-calculator", ["text"]],
    ] as const;
    for (const [slug, outputTypes] of tools) {
      expect(getTool(slug)).toMatchObject({
        outputTypes,
        capabilities: expect.arrayContaining(["file-output", "history"]),
        workspace: {
          ports: expect.arrayContaining([
            expect.objectContaining({
              direction: "input",
              kind: "text",
              primary: true,
            }),
            expect.objectContaining({
              direction: "output",
              kind: "text",
              primary: true,
            }),
          ]),
        },
      });
    }
  });

  it("locks Unicode inspection history to its text-only mode", () => {
    expect(getTool("unicode-inspector")).toMatchObject({
      executionMode: "local",
      sensitivity: "normal",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: expect.arrayContaining([
        "offline",
        "file-input",
        "file-output",
        "history",
      ]),
      workspace: {
        ports: expect.arrayContaining([
          expect.objectContaining({
            direction: "input",
            kind: "text",
            primary: true,
          }),
          expect.objectContaining({
            direction: "output",
            kind: "text",
            primary: true,
          }),
        ]),
      },
    });
    expect(
      inspectWorkspaceFields(
        join(
          repositoryRoot,
          "src/features/tools/unicode-inspector/unicode-inspector.tsx",
        ),
        "WorkspaceTextarea",
      ).map((instance) => instance.mode),
    ).toEqual(["readOnly"]);
  });

  it("locks Base history to text input and excludes binary file mode", () => {
    expect(getTool("base-encoder")).toMatchObject({
      executionMode: "local",
      sensitivity: "normal",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: expect.arrayContaining([
        "offline",
        "file-input",
        "file-output",
        "history",
      ]),
      workspace: {
        ports: expect.arrayContaining([
          expect.objectContaining({
            direction: "input",
            kind: "text",
            primary: true,
          }),
          expect.objectContaining({
            direction: "output",
            kind: "text",
            primary: true,
          }),
        ]),
      },
    });
    expect(
      inspectWorkspaceFields(
        join(
          repositoryRoot,
          "src/features/tools/base-encoder/base-encoder.tsx",
        ),
        "WorkspaceTextarea",
      ).map((instance) => instance.mode),
    ).toEqual(["editable", "readOnly"]);
  });

  it("locks Mail history to shared text and excludes binary file mode", () => {
    expect(getTool("mail-encoding")).toMatchObject({
      executionMode: "local",
      sensitivity: "normal",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: expect.arrayContaining([
        "offline",
        "file-input",
        "file-output",
        "history",
      ]),
      workspace: {
        ports: expect.arrayContaining([
          expect.objectContaining({
            direction: "input",
            kind: "text",
            primary: true,
          }),
          expect.objectContaining({
            direction: "output",
            kind: "text",
            primary: true,
          }),
        ]),
      },
    });
    expect(
      inspectWorkspaceFields(
        join(
          repositoryRoot,
          "src/features/tools/mail-encoding/mail-encoding.tsx",
        ),
        "WorkspaceTextarea",
      ).map((instance) => instance.mode),
    ).toEqual(["editable", "readOnly"]);
  });

  it("locks Compression history to mutually exclusive text modes", () => {
    expect(getTool("compression")).toMatchObject({
      executionMode: "local",
      sensitivity: "normal",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: expect.arrayContaining([
        "offline",
        "file-input",
        "file-output",
        "history",
      ]),
      workspace: {
        ports: expect.arrayContaining([
          expect.objectContaining({
            direction: "input",
            kind: "text",
            primary: true,
          }),
          expect.objectContaining({
            direction: "output",
            kind: "text",
            primary: true,
          }),
        ]),
      },
    });
    expect(
      inspectWorkspaceFields(
        join(
          repositoryRoot,
          "src/features/tools/compression/compression-workbench.tsx",
        ),
        "WorkspaceTextarea",
      ).map((instance) => instance.mode),
    ).toEqual(["readOnly"]);
  });

  it("locks Binary Serialization history to dynamic text inputs", () => {
    expect(getTool("binary-serialization")).toMatchObject({
      executionMode: "local",
      sensitivity: "normal",
      privacy: { retention: "none" },
      inputTypes: ["text", "file"],
      outputTypes: ["text", "file"],
      capabilities: expect.arrayContaining([
        "offline",
        "file-input",
        "file-output",
        "history",
      ]),
      workspace: {
        ports: expect.arrayContaining([
          expect.objectContaining({
            direction: "input",
            kind: "text",
            primary: true,
          }),
          expect.objectContaining({
            direction: "output",
            kind: "text",
            primary: true,
          }),
        ]),
      },
    });
    expect(
      inspectWorkspaceFields(
        join(
          repositoryRoot,
          "src/features/tools/binary-serialization/binary-serialization.tsx",
        ),
        "WorkspaceTextarea",
      ).map((instance) => instance.mode),
    ).toEqual(["readOnly"]);
  });
});
