import type { ToolExecutionResult } from "../types";
import type {
  RobotsGroup,
  RobotsRecord,
  RobotsRule,
  RobotsTxtAnalysis,
  RobotsTxtGeneration,
  RobotsTxtGenerationInput,
  SeoDiagnostic,
  SeoDiagnosticSummary,
} from "./types";

export const robotsTxtRuleVersion = 1;
export const maximumRobotsTxtBytes = 512 * 1024;

const userAgentPattern = /^(?:\*|[A-Za-z_-]+)$/u;
const knownExtensions = new Map([
  ["crawl-delay", "Crawl-delay"],
  ["host", "Host"],
]);

function utf8Length(value: string) {
  return new TextEncoder().encode(value).length;
}

function summaryFor(diagnostics: SeoDiagnostic[]): SeoDiagnosticSummary {
  return diagnostics.reduce(
    (summary, diagnostic) => {
      summary[diagnostic.severity === "error" ? "errors" : "warnings"] += 1;
      return summary;
    },
    { errors: 0, warnings: 0 },
  );
}

function isHttpUrl(value: string) {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

function hasControlCharacter(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 31 || codePoint === 127;
  });
}

function linePath(line: number) {
  return `line:${line}`;
}

function addDiagnostic(
  diagnostics: SeoDiagnostic[],
  code: string,
  severity: SeoDiagnostic["severity"],
  path: string,
  message: string,
) {
  diagnostics.push({ code, severity, path, message });
}

function normalizeRule(rule: RobotsRule): RobotsRule {
  return {
    directive: rule.directive,
    value: rule.value.trim(),
    ...(rule.line === undefined ? {} : { line: rule.line }),
  };
}

function validateGenerationInput(
  input: RobotsTxtGenerationInput,
): ToolExecutionResult<RobotsTxtGenerationInput> {
  if (!input.groups.length) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "At least one robots.txt group is required.",
        path: "groups",
      },
    };
  }
  for (const [groupIndex, group] of input.groups.entries()) {
    const agents = group.userAgents
      .map((agent) => agent.trim())
      .filter(Boolean);
    if (!agents.length) {
      return {
        ok: false,
        error: {
          code: "EMPTY_INPUT",
          message: "Each group requires at least one user agent.",
          path: `groups[${groupIndex}].userAgents`,
        },
      };
    }
    for (const [agentIndex, agent] of agents.entries()) {
      if (!userAgentPattern.test(agent)) {
        return {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message:
              "User-agent tokens may contain letters, underscores, hyphens, or a single wildcard.",
            path: `groups[${groupIndex}].userAgents[${agentIndex}]`,
          },
        };
      }
    }
    for (const [ruleIndex, rule] of group.rules.entries()) {
      if (rule.directive !== "allow" && rule.directive !== "disallow") {
        return {
          ok: false,
          error: {
            code: "UNSUPPORTED_VALUE",
            message: "Rule directive must be allow or disallow.",
            path: `groups[${groupIndex}].rules[${ruleIndex}].directive`,
          },
        };
      }
      if (hasControlCharacter(rule.value)) {
        return {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: "Rule paths cannot contain control characters.",
            path: `groups[${groupIndex}].rules[${ruleIndex}].value`,
          },
        };
      }
    }
  }
  for (const [index, sitemap] of input.sitemaps.entries()) {
    if (!isHttpUrl(sitemap.trim())) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Sitemap URLs must be absolute HTTP or HTTPS URLs.",
          path: `sitemaps[${index}]`,
        },
      };
    }
  }
  return { ok: true, value: input };
}

export function generateRobotsTxt(
  input: RobotsTxtGenerationInput,
): ToolExecutionResult<RobotsTxtGeneration> {
  const validated = validateGenerationInput(input);
  if (!validated.ok) return validated;
  const groups: RobotsGroup[] = input.groups.map((group) => ({
    userAgents: group.userAgents.map((agent) => agent.trim()).filter(Boolean),
    rules: group.rules.map(normalizeRule),
  }));
  const sitemaps = input.sitemaps.map(
    (sitemap) => new URL(sitemap.trim()).href,
  );
  const blocks = groups.map((group) =>
    [
      ...group.userAgents.map((agent) => `User-agent: ${agent}`),
      ...group.rules.map(
        (rule) =>
          `${rule.directive === "allow" ? "Allow" : "Disallow"}: ${rule.value}`,
      ),
    ].join("\n"),
  );
  if (sitemaps.length)
    blocks.push(sitemaps.map((sitemap) => `Sitemap: ${sitemap}`).join("\n"));
  return {
    ok: true,
    value: {
      groups,
      sitemaps,
      source: `${blocks.join("\n\n")}\n`,
    },
  };
}

function canonicalDirective(kind: RobotsRecord["kind"], directive: string) {
  switch (kind) {
    case "user-agent":
      return "User-agent";
    case "allow":
      return "Allow";
    case "disallow":
      return "Disallow";
    case "sitemap":
      return "Sitemap";
    case "extension":
      return knownExtensions.get(directive.toLowerCase()) ?? directive;
    case "unknown":
      return directive;
  }
}

function formatRecords(records: RobotsRecord[]) {
  const output: string[] = [];
  let previousGroup: number | undefined;
  let previousWasGlobal = false;
  for (const record of records) {
    const currentGroup = record.groupIndex;
    const isGlobal = record.kind === "sitemap";
    if (
      output.length &&
      ((currentGroup !== undefined &&
        previousGroup !== undefined &&
        currentGroup !== previousGroup) ||
        (isGlobal && !previousWasGlobal))
    ) {
      output.push("");
    }
    output.push(
      `${canonicalDirective(record.kind, record.directive)}: ${record.value}`,
    );
    previousGroup = currentGroup;
    previousWasGlobal = isGlobal;
  }
  return `${output.join("\n").replace(/\n{3,}/gu, "\n\n")}\n`;
}

function formatReport(analysis: Omit<RobotsTxtAnalysis, "report">) {
  return [
    "robots.txt Workbench",
    `Offline rule version: ${robotsTxtRuleVersion}`,
    `Groups: ${analysis.counts.groups}`,
    `User agents: ${analysis.counts.userAgents}`,
    `Rules: ${analysis.counts.rules}`,
    `Sitemaps: ${analysis.counts.sitemaps}`,
    `Extensions: ${analysis.counts.extensions}`,
    `Diagnostics: ${analysis.summary.errors} errors, ${analysis.summary.warnings} warnings`,
    ...analysis.diagnostics.map(
      (diagnostic) =>
        `${diagnostic.severity.toUpperCase()} ${diagnostic.code} (${diagnostic.path}): ${diagnostic.message}`,
    ),
    "",
    "Normalized robots.txt",
    analysis.formatted,
  ].join("\n");
}

export function analyzeRobotsTxt(
  source: string,
): ToolExecutionResult<RobotsTxtAnalysis> {
  if (!source.trim()) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        message: "robots.txt source is required.",
        path: "$",
      },
    };
  }
  if (utf8Length(source) > maximumRobotsTxtBytes) {
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "robots.txt source must not exceed 512 KiB of UTF-8 text.",
        path: "$",
      },
    };
  }

  const diagnostics: SeoDiagnostic[] = [];
  const records: RobotsRecord[] = [];
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let currentGroup: RobotsGroup | undefined;
  let currentGroupIndex: number | undefined;
  let currentGroupHasRules = false;
  const lines = source.split(/\r\n|\n|\r/u);

  for (const [lineIndex, rawLine] of lines.entries()) {
    const line = lineIndex + 1;
    const content = rawLine.split("#", 1)[0]!.trim();
    if (!content) continue;
    const colon = content.indexOf(":");
    if (colon < 0) {
      addDiagnostic(
        diagnostics,
        "MALFORMED_RECORD",
        "error",
        linePath(line),
        "Records must contain a colon between the directive and value.",
      );
      continue;
    }
    const directive = content.slice(0, colon).trim();
    const value = content.slice(colon + 1).trim();
    if (!directive) {
      addDiagnostic(
        diagnostics,
        "EMPTY_DIRECTIVE",
        "error",
        linePath(line),
        "Directive names cannot be empty.",
      );
      continue;
    }
    const normalizedDirective = directive.toLowerCase();

    if (normalizedDirective === "user-agent") {
      if (currentGroup && currentGroupHasRules) {
        currentGroup = undefined;
        currentGroupIndex = undefined;
        currentGroupHasRules = false;
      }
      if (!currentGroup) {
        currentGroup = {
          userAgents: [],
          rules: [],
          extensions: [],
          startLine: line,
        };
        groups.push(currentGroup);
        currentGroupIndex = groups.length - 1;
      }
      records.push({
        kind: "user-agent",
        directive,
        value,
        line,
        groupIndex: currentGroupIndex,
      });
      currentGroup.userAgents.push(value);
      if (!value) {
        addDiagnostic(
          diagnostics,
          "EMPTY_USER_AGENT",
          "error",
          linePath(line),
          "User-agent values cannot be empty.",
        );
      } else if (!userAgentPattern.test(value)) {
        addDiagnostic(
          diagnostics,
          "INVALID_USER_AGENT",
          "error",
          linePath(line),
          "User-agent tokens may contain letters, underscores, hyphens, or a single wildcard.",
        );
      }
      continue;
    }

    if (normalizedDirective === "allow" || normalizedDirective === "disallow") {
      const kind = normalizedDirective;
      records.push({
        kind,
        directive,
        value,
        line,
        ...(currentGroupIndex === undefined
          ? {}
          : { groupIndex: currentGroupIndex }),
      });
      if (!currentGroup) {
        addDiagnostic(
          diagnostics,
          "RULE_OUTSIDE_GROUP",
          "warning",
          linePath(line),
          "Allow and Disallow records outside a user-agent group are ignored.",
        );
        continue;
      }
      currentGroupHasRules = true;
      currentGroup.rules.push({ directive: kind, value, line });
      if (!value) {
        addDiagnostic(
          diagnostics,
          "EMPTY_RULE",
          "warning",
          linePath(line),
          "An empty rule has no effect.",
        );
      } else if (
        hasControlCharacter(value) ||
        value.includes(" ") ||
        (!value.startsWith("/") && !value.startsWith("*"))
      ) {
        addDiagnostic(
          diagnostics,
          "INVALID_RULE_PATTERN",
          "error",
          linePath(line),
          "Rule patterns must start with / or * and cannot contain spaces or control characters.",
        );
      }
      continue;
    }

    if (normalizedDirective === "sitemap") {
      records.push({ kind: "sitemap", directive, value, line });
      sitemaps.push(value);
      if (!isHttpUrl(value)) {
        addDiagnostic(
          diagnostics,
          "INVALID_SITEMAP_URL",
          "error",
          linePath(line),
          "Sitemap values must be absolute HTTP or HTTPS URLs.",
        );
      }
      continue;
    }

    const extension = knownExtensions.has(normalizedDirective);
    const record: RobotsRecord = {
      kind: extension ? "extension" : "unknown",
      directive,
      value,
      line,
      ...(currentGroupIndex === undefined
        ? {}
        : { groupIndex: currentGroupIndex }),
    };
    records.push(record);
    currentGroup?.extensions?.push(record);
    addDiagnostic(
      diagnostics,
      extension ? "NONSTANDARD_DIRECTIVE" : "UNKNOWN_DIRECTIVE",
      "warning",
      linePath(line),
      extension
        ? `${canonicalDirective("extension", directive)} is not part of the RFC 9309 core and crawler support varies.`
        : `${directive} is not recognized by the version 1 offline rules.`,
    );
  }

  for (const [groupIndex, group] of groups.entries()) {
    if (!group.rules.length) {
      addDiagnostic(
        diagnostics,
        "EMPTY_GROUP",
        "warning",
        `groups[${groupIndex}]`,
        "A group without rules implicitly allows all crawling.",
      );
    }
    const seen = new Set<string>();
    for (const rule of group.rules) {
      const key = `${rule.directive}\u0000${rule.value}`;
      if (seen.has(key)) {
        addDiagnostic(
          diagnostics,
          "DUPLICATE_RULE",
          "warning",
          rule.line ? linePath(rule.line) : `groups[${groupIndex}]`,
          "Duplicate rules may be removed without changing behavior.",
        );
      }
      seen.add(key);
    }
    if (
      group.userAgents.includes("*") &&
      group.rules.some(
        (rule) => rule.directive === "disallow" && rule.value === "/",
      )
    ) {
      addDiagnostic(
        diagnostics,
        "ALL_CRAWLERS_BLOCKED",
        "warning",
        `groups[${groupIndex}]`,
        "This group requests that all unmatched crawlers avoid the entire site.",
      );
    }
  }

  const counts = {
    groups: groups.length,
    userAgents: groups.reduce(
      (count, group) => count + group.userAgents.length,
      0,
    ),
    rules: groups.reduce((count, group) => count + group.rules.length, 0),
    sitemaps: sitemaps.length,
    extensions: records.filter((record) => record.kind === "extension").length,
  };
  const summary = summaryFor(diagnostics);
  const formatted = formatRecords(records);
  const partial = {
    groups,
    sitemaps,
    records,
    formatted,
    diagnostics,
    summary,
    counts,
  };
  return {
    ok: true,
    value: {
      ...partial,
      report: formatReport(partial),
    },
  };
}
