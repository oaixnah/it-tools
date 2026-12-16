import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

/* oxlint-disable no-console -- this verifier intentionally writes CLI output */

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = "config/architecture-rules.json";
const sourceExtensions = [".ts", ".tsx", ".mts", ".mjs", ".cjs", ".js"];

function repositoryPath(rootDir, absolutePath) {
  return relative(rootDir, absolutePath).split(sep).join("/");
}

function normalizeModulePath(modulePath) {
  return modulePath.replace(/(?:\.d)?\.[cm]?[jt]sx?$/u, "");
}

function matchesPrefix(path, prefix) {
  return path === prefix || path.startsWith(`${prefix}/`);
}

function scriptKind(filePath) {
  if (filePath.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (filePath.endsWith(".ts") || filePath.endsWith(".mts")) {
    return ts.ScriptKind.TS;
  }
  return ts.ScriptKind.JS;
}

function sourceFiles(directory, files = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      sourceFiles(path, files);
      continue;
    }
    if (sourceExtensions.some((extension) => entry.name.endsWith(extension))) {
      files.push(path);
    }
  }
  return files;
}

function staticSpecifiers(filePath) {
  const file = ts.createSourceFile(
    filePath,
    readFileSync(filePath, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    scriptKind(filePath),
  );
  const specifiers = [];

  function add(node) {
    if (node && ts.isStringLiteralLike(node)) specifiers.push(node.text);
  }

  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier
    ) {
      add(node.moduleSpecifier);
    }
    if (ts.isImportEqualsDeclaration(node)) {
      if (
        ts.isExternalModuleReference(node.moduleReference) &&
        node.moduleReference.expression
      ) {
        add(node.moduleReference.expression);
      }
    }
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require"))
    ) {
      if (node.arguments[0]) add(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  }

  visit(file);
  return specifiers;
}

function resolveModule(rootDir, filePath, specifier) {
  if (specifier.startsWith("@/")) {
    return normalizeModulePath(
      repositoryPath(rootDir, join(rootDir, "src", specifier.slice(2))),
    );
  }
  if (specifier.startsWith(".")) {
    return normalizeModulePath(
      repositoryPath(rootDir, resolve(dirname(filePath), specifier)),
    );
  }
  return null;
}

function validateConfig(config) {
  const problems = [];
  if (!config || typeof config !== "object") {
    return ["config must be a JSON object."];
  }
  if (!Array.isArray(config.sourceRoots) || config.sourceRoots.length === 0) {
    problems.push("sourceRoots must be a non-empty array.");
  }
  if (!Array.isArray(config.rules) || config.rules.length === 0) {
    problems.push("rules must be a non-empty array.");
  } else {
    const ruleIds = new Set();
    for (const rule of config.rules) {
      if (!rule || typeof rule.id !== "string" || rule.id.length === 0) {
        problems.push("every rule must define a non-empty id.");
        continue;
      }
      if (ruleIds.has(rule.id)) problems.push(`duplicate rule id: ${rule.id}`);
      ruleIds.add(rule.id);
      if (
        !Array.isArray(rule.from) ||
        rule.from.length === 0 ||
        !rule.from.every((prefix) => typeof prefix === "string")
      ) {
        problems.push(`${rule.id}: from must be a non-empty string array.`);
      }
      if (typeof rule.reason !== "string" || rule.reason.length === 0) {
        problems.push(`${rule.id}: reason must be a non-empty string.`);
      }
      const hasDisallow = Array.isArray(rule.disallow);
      const hasOnly = Array.isArray(rule.only);
      if (hasDisallow === hasOnly) {
        problems.push(`${rule.id}: define exactly one of disallow or only.`);
      }
      for (const [key, list] of [
        ["disallow", rule.disallow],
        ["only", rule.only],
      ]) {
        if (
          list !== undefined &&
          (!Array.isArray(list) ||
            list.length === 0 ||
            !list.every((prefix) => typeof prefix === "string"))
        ) {
          problems.push(`${rule.id}: ${key} must be a non-empty string array.`);
        }
      }
    }
    if (!Array.isArray(config.exceptions)) {
      problems.push("exceptions must be an array.");
    } else {
      const seen = new Set();
      for (const exception of config.exceptions) {
        if (
          !exception ||
          !ruleIds.has(exception.rule) ||
          typeof exception.from !== "string" ||
          !Array.isArray(exception.to) ||
          exception.to.length === 0 ||
          !exception.to.every((target) => typeof target === "string") ||
          typeof exception.reason !== "string" ||
          exception.reason.length === 0
        ) {
          problems.push(
            `invalid exception entry: ${JSON.stringify(exception)}`,
          );
          continue;
        }
        for (const target of exception.to) {
          const key = `${exception.rule}|${exception.from}|${normalizeModulePath(target)}`;
          if (seen.has(key)) problems.push(`duplicate exception: ${key}`);
          seen.add(key);
        }
      }
    }
  }
  return problems;
}

function ruleViolated(rule, edge) {
  if (!rule.from.some((prefix) => matchesPrefix(edge.from, prefix))) {
    return false;
  }
  if (rule.only) {
    return !rule.only.some((prefix) => matchesPrefix(edge.to, prefix));
  }
  return rule.disallow.some((prefix) => matchesPrefix(edge.to, prefix));
}

export function evaluateArchitecture(config, edges) {
  const exceptionKeys = new Set();
  for (const exception of config.exceptions) {
    for (const target of exception.to) {
      const key = `${exception.rule}|${exception.from}|${normalizeModulePath(target)}`;
      exceptionKeys.add(key);
    }
  }

  const used = new Set();
  const violations = [];
  for (const edge of edges) {
    for (const rule of config.rules) {
      if (!ruleViolated(rule, edge)) continue;
      const key = `${rule.id}|${edge.from}|${edge.to}`;
      if (exceptionKeys.has(key)) {
        used.add(key);
      } else {
        violations.push({ ...edge, rule: rule.id });
      }
      break;
    }
  }

  const staleExceptions = config.exceptions.filter(
    (exception) =>
      !exception.to.some((target) => {
        const key = `${exception.rule}|${exception.from}|${normalizeModulePath(target)}`;
        return used.has(key);
      }),
  );

  return {
    violations,
    staleExceptions,
    edgeCount: edges.length,
    exceptionCount: exceptionKeys.size,
  };
}

export function checkArchitecture(rootDir = root) {
  const configFile = join(rootDir, configPath);
  const config = JSON.parse(readFileSync(configFile, "utf8"));
  const configProblems = validateConfig(config);
  if (configProblems.length > 0) {
    return { configProblems, files: 0, edges: [], evaluation: null };
  }

  const files = config.sourceRoots.flatMap((sourceRoot) =>
    sourceFiles(join(rootDir, sourceRoot)),
  );
  const edgesByKey = new Map();
  for (const filePath of files) {
    const from = repositoryPath(rootDir, filePath);
    for (const specifier of staticSpecifiers(filePath)) {
      const to = resolveModule(rootDir, filePath, specifier);
      if (!to) continue;
      edgesByKey.set(`${from}|${to}`, { from, to });
    }
  }
  const edges = [...edgesByKey.values()];
  return {
    config,
    configProblems: [],
    files: files.length,
    edges,
    evaluation: evaluateArchitecture(config, edges),
  };
}

function main() {
  const result = checkArchitecture();

  if (result.configProblems.length > 0) {
    for (const problem of result.configProblems) {
      console.error(`architecture:check: ${configPath}: ${problem}`);
    }
    process.exitCode = 1;
    return;
  }

  const { evaluation } = result;
  const summary = `${result.files} files, ${evaluation.edgeCount} internal imports, ${result.config.rules.length} rules, ${evaluation.exceptionCount} legacy exceptions`;
  const { violations, staleExceptions } = evaluation;

  if (violations.length > 0) {
    for (const violation of violations) {
      console.error(
        `architecture:check: ${violation.rule}: ${violation.from} -> ${violation.to}`,
      );
    }
  }
  if (staleExceptions.length > 0) {
    for (const exception of staleExceptions) {
      console.error(
        `architecture:check: stale exception (${exception.rule}): ${exception.from} -> ${exception.to.join(", ")}`,
      );
    }
    console.error(
      "architecture:check: remove stale exceptions; the legacy whitelist may only shrink.",
    );
  }

  if (violations.length > 0 || staleExceptions.length > 0) {
    console.error(
      `architecture:check failed: ${violations.length} new violation(s), ${staleExceptions.length} stale exception(s); scanned ${summary}.`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(`architecture:check passed; scanned ${summary}.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
