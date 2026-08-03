"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Plus,
  SearchCheck,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceCodeEditor } from "@/features/tools/workspace-fields";
import { getCodeLanguage } from "@/features/tools/data-format/editor-language";
import { Input as WorkspaceInput } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  analyzeRobotsTxt,
  generateRobotsTxt,
} from "@/lib/tools/seo-metadata/robots-txt";
import type {
  RobotsRuleDirective,
  RobotsTxtAnalysis,
  SeoDiagnostic,
} from "@/lib/tools/seo-metadata/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";

interface GeneratorRule {
  directive: RobotsRuleDirective;
  value: string;
}

interface GeneratorGroup {
  userAgents: string[];
  rules: GeneratorRule[];
}

interface RobotsWorkbenchState {
  groups: GeneratorGroup[];
  sitemaps: string[];
  source: string;
}

function initialGroups(): GeneratorGroup[] {
  return [
    {
      userAgents: ["*"],
      rules: [{ directive: "disallow", value: "" }],
    },
  ];
}

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    generate: zh ? "生成 robots.txt" : "Generate robots.txt",
    analyze: zh ? "分析 robots.txt" : "Analyze robots.txt",
    sample: zh ? "载入示例" : "Load sample",
    clear: zh ? "清空" : "Clear",
    generator: zh ? "结构化生成器" : "Structured generator",
    source: zh ? "robots.txt 源码" : "robots.txt source",
    output: zh ? "规范化 robots.txt" : "Normalized robots.txt",
    group: zh ? "分组" : "Group",
    userAgent: "User-agent",
    rule: zh ? "规则" : "Rule",
    path: zh ? "路径模式" : "Path pattern",
    sitemap: "Sitemap",
    addGroup: zh ? "添加分组" : "Add group",
    removeGroup: zh ? "移除分组" : "Remove group",
    addAgent: zh ? "添加 User-agent" : "Add user agent",
    removeAgent: zh ? "移除 User-agent" : "Remove user agent",
    addRule: zh ? "添加规则" : "Add rule",
    removeRule: zh ? "移除规则" : "Remove rule",
    addSitemap: zh ? "添加 Sitemap" : "Add sitemap",
    removeSitemap: zh ? "移除 Sitemap" : "Remove sitemap",
    allow: "Allow",
    disallow: "Disallow",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh ? "未发现本地结构问题。" : "No local structural issues.",
    preview: zh ? "分组预览" : "Group preview",
    agents: zh ? "代理" : "Agents",
    rules: zh ? "规则" : "Rules",
    sitemaps: "Sitemaps",
    extensions: zh ? "扩展" : "Extensions",
    groups: zh ? "分组" : "Groups",
    copy: zh ? "复制 robots.txt" : "Copy robots.txt",
    download: zh ? "下载 robots.txt" : "Download robots.txt",
    downloaded: zh ? "已开始下载" : "Download started",
    copyFailed: zh ? "复制失败" : "Copy failed",
    empty: zh
      ? "使用结构化生成器或粘贴 robots.txt 源码后进行分析。"
      : "Use the structured generator or paste robots.txt source, then analyze it.",
    privacy: zh
      ? "生成、解析和诊断均在当前浏览器完成；不会访问 Sitemap、Host 或任何输入 URL。"
      : "Generation, parsing, and diagnostics stay in this browser; Sitemap, Host, and other input URLs are never fetched.",
    boundary: zh
      ? "版本 1 以 RFC 9309 核心为准；扩展支持因爬虫而异。robots.txt 不是访问控制，也可能公开敏感路径。"
      : "Version 1 follows the RFC 9309 core; extension support varies by crawler. robots.txt is not access control and can expose sensitive paths.",
    sourceRequired: zh
      ? "请输入 robots.txt 源码。"
      : "Enter robots.txt source.",
    tooLarge: zh
      ? "源码不得超过 512 KiB UTF-8 文本。"
      : "Source must not exceed 512 KiB of UTF-8 text.",
    invalidAgent: zh
      ? "User-agent 只能包含字母、下划线、连字符或单个星号。"
      : "User-agent tokens may contain letters, underscores, hyphens, or a single wildcard.",
    invalidSitemap: zh
      ? "Sitemap 必须是绝对 HTTP 或 HTTPS URL。"
      : "Sitemap must be an absolute HTTP or HTTPS URL.",
    generationRequired: zh
      ? "每个分组至少需要一个 User-agent。"
      : "Each group requires at least one user agent.",
  };
}

function isRule(value: unknown): value is GeneratorRule {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<GeneratorRule>;
  return (
    (candidate.directive === "allow" || candidate.directive === "disallow") &&
    typeof candidate.value === "string"
  );
}

function isGroup(value: unknown): value is GeneratorGroup {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<GeneratorGroup>;
  return (
    Array.isArray(candidate.userAgents) &&
    candidate.userAgents.every((agent) => typeof agent === "string") &&
    Array.isArray(candidate.rules) &&
    candidate.rules.every(isRule)
  );
}

function isState(value: unknown): value is RobotsWorkbenchState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<RobotsWorkbenchState>;
  return (
    Array.isArray(candidate.groups) &&
    candidate.groups.every(isGroup) &&
    Array.isArray(candidate.sitemaps) &&
    candidate.sitemaps.every((sitemap) => typeof sitemap === "string") &&
    typeof candidate.source === "string"
  );
}

function localizeError(error: ToolError, locale: Locale) {
  const copy = copyFor(locale);
  if (error.code === "EMPTY_INPUT") {
    return error.path === "$" ? copy.sourceRequired : copy.generationRequired;
  }
  if (error.code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (error.path?.includes("userAgents")) return copy.invalidAgent;
  if (error.path?.includes("sitemaps")) return copy.invalidSitemap;
  return error.message;
}

function diagnosticText(diagnostic: SeoDiagnostic, locale: Locale) {
  if (locale === "en") return diagnostic.message;
  const messages: Record<string, string> = {
    MALFORMED_RECORD: "记录必须使用冒号分隔指令和值。",
    EMPTY_DIRECTIVE: "指令名称不能为空。",
    EMPTY_USER_AGENT: "User-agent 值不能为空。",
    INVALID_USER_AGENT: "User-agent 只能包含字母、下划线、连字符或单个星号。",
    RULE_OUTSIDE_GROUP:
      "User-agent 分组之外的 Allow 和 Disallow 记录会被忽略。",
    EMPTY_RULE: "空规则没有实际效果。",
    INVALID_RULE_PATTERN:
      "规则模式必须以 / 或 * 开头，且不能包含空格或控制字符。",
    INVALID_SITEMAP_URL: "Sitemap 必须是绝对 HTTP 或 HTTPS URL。",
    NONSTANDARD_DIRECTIVE:
      "该指令不属于 RFC 9309 核心，不同爬虫的支持可能不同。",
    UNKNOWN_DIRECTIVE: "版本 1 的离线规则无法识别该指令。",
    EMPTY_GROUP: "没有规则的分组会隐式允许全部抓取。",
    DUPLICATE_RULE: "重复规则可以移除而不改变行为。",
    ALL_CRAWLERS_BLOCKED: "该分组要求所有未匹配的爬虫避开整个站点。",
  };
  return messages[diagnostic.code] ?? diagnostic.message;
}

function sampleState(): RobotsWorkbenchState {
  const groups: GeneratorGroup[] = [
    {
      userAgents: ["*"],
      rules: [
        { directive: "disallow", value: "/private/" },
        { directive: "allow", value: "/private/public.html" },
      ],
    },
    {
      userAgents: ["ArchiveBot"],
      rules: [{ directive: "disallow", value: "/" }],
    },
  ];
  const sitemaps = ["https://example.com/sitemap.xml"];
  const generated = generateRobotsTxt({
    version: 1,
    groups,
    sitemaps,
  });
  return {
    groups,
    sitemaps,
    source: generated.ok ? generated.value.source : "",
  };
}

function fieldClass() {
  return "flex flex-col gap-2";
}

export function RobotsTxtWorkbench({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const [groups, setGroups] = React.useState<GeneratorGroup[]>(initialGroups);
  const [sitemaps, setSitemaps] = React.useState<string[]>([""]);
  const [source, setSource] = React.useState("");
  const [analysis, setAnalysis] = React.useState<RobotsTxtAnalysis | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(analysis?.formatted ?? "");

  const clearResult = React.useCallback(() => {
    setAnalysis(null);
    setError(null);
  }, []);

  React.useEffect(
    () =>
      registerRestore({
        kind: "robots-txt-workbench",
        hasContent: () => Boolean(source || analysis),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "robots-txt-workbench" ||
            !isState(snapshot.state)
          )
            return;
          const result = analyzeRobotsTxt(snapshot.state.source);
          setGroups(snapshot.state.groups);
          setSitemaps(snapshot.state.sitemaps);
          setSource(snapshot.state.source);
          setAnalysis(result.ok ? result.value : null);
          setError(result.ok ? null : localizeError(result.error, locale));
        },
      }),
    [analysis, locale, registerRestore, source],
  );

  function updateAgent(groupIndex: number, agentIndex: number, value: string) {
    setGroups((current) =>
      current.map((group, index) =>
        index === groupIndex
          ? {
              ...group,
              userAgents: group.userAgents.map((agent, itemIndex) =>
                itemIndex === agentIndex ? value : agent,
              ),
            }
          : group,
      ),
    );
  }

  function updateRule(
    groupIndex: number,
    ruleIndex: number,
    patch: Partial<GeneratorRule>,
  ) {
    setGroups((current) =>
      current.map((group, index) =>
        index === groupIndex
          ? {
              ...group,
              rules: group.rules.map((rule, itemIndex) =>
                itemIndex === ruleIndex ? { ...rule, ...patch } : rule,
              ),
            }
          : group,
      ),
    );
  }

  function analyzeSource(nextSource = source, record = true) {
    const startedAt = Date.now();
    const result = analyzeRobotsTxt(nextSource);
    if (!result.ok) {
      setAnalysis(null);
      setError(localizeError(result.error, locale));
      return;
    }
    setAnalysis(result.value);
    setError(null);
    if (!record) return;
    const state: RobotsWorkbenchState = {
      groups,
      sitemaps,
      source: nextSource,
    };
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: { characters: [...nextSource].length },
      output: {
        groups: result.value.counts.groups,
        rules: result.value.counts.rules,
        errors: result.value.summary.errors,
        warnings: result.value.summary.warnings,
      },
      detail: `${result.value.counts.groups} groups · ${result.value.counts.rules} rules · ${result.value.summary.errors} errors · ${result.value.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "robots-txt-workbench",
        state,
      },
    });
  }

  function generateSource() {
    const result = generateRobotsTxt({
      version: 1,
      groups,
      sitemaps: sitemaps.filter((sitemap) => sitemap.trim()),
    });
    if (!result.ok) {
      setAnalysis(null);
      setError(localizeError(result.error, locale));
      return;
    }
    setSource(result.value.source);
    analyzeSource(result.value.source, false);
  }

  function loadSample() {
    const sample = sampleState();
    setGroups(sample.groups);
    setSitemaps(sample.sitemaps);
    setSource(sample.source);
    const result = analyzeRobotsTxt(sample.source);
    setAnalysis(result.ok ? result.value : null);
    setError(null);
  }

  function clear() {
    setGroups(initialGroups());
    setSitemaps([""]);
    setSource("");
    clearResult();
  }

  async function copyOutput() {
    if (!analysis) return;
    try {
      await copyText(analysis.formatted, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadOutput() {
    if (!analysis) return;
    downloadText(analysis.formatted, "robots.txt", "text/plain;charset=utf-8");
    toast.success(copy.downloaded);
  }

  return (
    <div className="flex min-h-[48rem] flex-col overflow-hidden rounded-lg border">
      <div className="bg-muted/30 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex items-center gap-2 text-xs">
          <ShieldCheck className="size-4" />
          <span>{copy.privacy}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={loadSample}
          >
            <SearchCheck />
            {copy.sample}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={clear}>
            <Eraser />
            {copy.clear}
          </Button>
          <Button type="button" size="sm" onClick={generateSource}>
            {copy.generate}
          </Button>
          <Button type="button" size="sm" onClick={() => analyzeSource()}>
            <SearchCheck />
            {copy.analyze}
          </Button>
        </div>
      </div>

      <div className="grid flex-1 xl:grid-cols-[minmax(20rem,0.85fr)_minmax(0,1.5fr)]">
        <section className="space-y-4 border-b p-3 xl:border-r xl:border-b-0">
          <h2 className="text-sm font-semibold">{copy.generator}</h2>
          {groups.map((group, groupIndex) => (
            <div key={groupIndex} className="space-y-3 rounded-md border p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold">
                  {copy.group} {groupIndex + 1}
                </h3>
                {groups.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`${copy.removeGroup} ${groupIndex + 1}`}
                    onClick={() =>
                      setGroups((current) =>
                        current.filter((_, index) => index !== groupIndex),
                      )
                    }
                  >
                    <Trash2 />
                    {copy.removeGroup}
                  </Button>
                )}
              </div>
              {group.userAgents.map((agent, agentIndex) => (
                <div
                  key={agentIndex}
                  className="grid items-end gap-2 sm:grid-cols-[1fr_auto]"
                >
                  <label className={fieldClass()}>
                    <span className="text-xs font-medium">
                      {copy.userAgent} {agentIndex + 1}
                    </span>
                    <WorkspaceInput
                      aria-label={`${copy.userAgent} ${groupIndex + 1}.${agentIndex + 1}`}
                      value={agent}
                      onChange={(event) =>
                        updateAgent(groupIndex, agentIndex, event.target.value)
                      }
                    />
                  </label>
                  {group.userAgents.length > 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`${copy.removeAgent} ${groupIndex + 1}.${agentIndex + 1}`}
                      onClick={() =>
                        setGroups((current) =>
                          current.map((item, index) =>
                            index === groupIndex
                              ? {
                                  ...item,
                                  userAgents: item.userAgents.filter(
                                    (_, itemIndex) => itemIndex !== agentIndex,
                                  ),
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setGroups((current) =>
                    current.map((item, index) =>
                      index === groupIndex
                        ? { ...item, userAgents: [...item.userAgents, ""] }
                        : item,
                    ),
                  )
                }
              >
                <Plus />
                {copy.addAgent}
              </Button>

              {group.rules.map((rule, ruleIndex) => (
                <div
                  key={ruleIndex}
                  className="grid items-end gap-2 sm:grid-cols-[8rem_1fr_auto]"
                >
                  <label className={fieldClass()}>
                    <span className="text-xs font-medium">
                      {copy.rule} {ruleIndex + 1}
                    </span>
                    <Select
                      value={rule.directive}
                      onValueChange={(value: RobotsRuleDirective) =>
                        updateRule(groupIndex, ruleIndex, { directive: value })
                      }
                    >
                      <SelectTrigger
                        aria-label={`${copy.rule} ${groupIndex + 1}.${ruleIndex + 1}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="allow">{copy.allow}</SelectItem>
                        <SelectItem value="disallow">
                          {copy.disallow}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </label>
                  <label className={fieldClass()}>
                    <span className="text-xs font-medium">{copy.path}</span>
                    <WorkspaceInput
                      aria-label={`${copy.path} ${groupIndex + 1}.${ruleIndex + 1}`}
                      value={rule.value}
                      placeholder="/private/"
                      onChange={(event) =>
                        updateRule(groupIndex, ruleIndex, {
                          value: event.target.value,
                        })
                      }
                    />
                  </label>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`${copy.removeRule} ${groupIndex + 1}.${ruleIndex + 1}`}
                    onClick={() =>
                      setGroups((current) =>
                        current.map((item, index) =>
                          index === groupIndex
                            ? {
                                ...item,
                                rules: item.rules.filter(
                                  (_, itemIndex) => itemIndex !== ruleIndex,
                                ),
                              }
                            : item,
                        ),
                      )
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setGroups((current) =>
                    current.map((item, index) =>
                      index === groupIndex
                        ? {
                            ...item,
                            rules: [
                              ...item.rules,
                              { directive: "disallow", value: "" },
                            ],
                          }
                        : item,
                    ),
                  )
                }
              >
                <Plus />
                {copy.addRule}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setGroups((current) => [
                ...current,
                {
                  userAgents: ["ExampleBot"],
                  rules: [{ directive: "disallow", value: "" }],
                },
              ])
            }
          >
            <Plus />
            {copy.addGroup}
          </Button>

          <div className="space-y-3 rounded-md border p-3">
            <h3 className="text-xs font-semibold">{copy.sitemap}</h3>
            {sitemaps.map((sitemap, index) => (
              <div
                key={index}
                className="grid items-end gap-2 sm:grid-cols-[1fr_auto]"
              >
                <label className={fieldClass()}>
                  <span className="text-xs font-medium">
                    {copy.sitemap} {index + 1}
                  </span>
                  <WorkspaceInput
                    aria-label={`${copy.sitemap} ${index + 1}`}
                    value={sitemap}
                    placeholder="https://example.com/sitemap.xml"
                    onChange={(event) =>
                      setSitemaps((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index ? event.target.value : item,
                        ),
                      )
                    }
                  />
                </label>
                {sitemaps.length > 1 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`${copy.removeSitemap} ${index + 1}`}
                    onClick={() =>
                      setSitemaps((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSitemaps((current) => [...current, ""])}
            >
              <Plus />
              {copy.addSitemap}
            </Button>
          </div>
        </section>

        <section className="grid min-h-[48rem] lg:grid-rows-2">
          <div className="flex min-h-80 flex-col border-b">
            <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
              <h2
                id="robots-txt-source-label"
                className="text-xs font-semibold"
              >
                {copy.source}
              </h2>
              <span className="text-muted-foreground text-xs">
                {source.length.toLocaleString()} chars
              </span>
            </div>
            <WorkspaceCodeEditor
              value={source}
              language={getCodeLanguage("text")}
              languageName="robots.txt"
              ariaLabelledBy="robots-txt-source-label"
              placeholder={"User-agent: *\nDisallow: /private/"}
              onChange={(value) => {
                setSource(value);
                clearResult();
              }}
              historyControls={getEditorHistoryControls(locale)}
              className="min-h-72 flex-1"
            />
          </div>

          <div className="flex min-h-80 flex-col p-3">
            {error ? (
              <p
                role="alert"
                className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
              >
                {error}
              </p>
            ) : analysis ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold">{copy.output}</h2>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void copyOutput()}
                    >
                      <Clipboard />
                      {copy.copy}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={downloadOutput}
                    >
                      <Download />
                      {copy.download}
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {[
                    [copy.groups, analysis.counts.groups],
                    [copy.agents, analysis.counts.userAgents],
                    [copy.rules, analysis.counts.rules],
                    [copy.sitemaps, analysis.counts.sitemaps],
                    [copy.extensions, analysis.counts.extensions],
                  ].map(([label, value]) => (
                    <div
                      key={String(label)}
                      className="bg-muted/30 rounded-md border p-2"
                    >
                      <p className="text-muted-foreground text-xs">{label}</p>
                      <p className="text-sm font-semibold">{value}</p>
                    </div>
                  ))}
                </div>

                <section className="rounded-md border p-3">
                  <h3 className="flex items-center gap-2 text-xs font-semibold">
                    {analysis.diagnostics.length ? (
                      <TriangleAlert className="size-4" />
                    ) : (
                      <ShieldCheck className="size-4" />
                    )}
                    {copy.diagnostics}
                  </h3>
                  {analysis.diagnostics.length ? (
                    <ul className="mt-2 space-y-2">
                      {analysis.diagnostics.map((diagnostic, index) => (
                        <li
                          key={`${diagnostic.code}-${diagnostic.path}-${index}`}
                          className="text-xs"
                        >
                          <span className="font-mono font-semibold">
                            {diagnostic.code}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            {diagnostic.path}
                          </span>
                          <p>{diagnosticText(diagnostic, locale)}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground mt-2 text-xs">
                      {copy.noDiagnostics}
                    </p>
                  )}
                </section>

                <section className="rounded-md border p-3">
                  <h3 className="text-xs font-semibold">{copy.preview}</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {analysis.groups.map((group, index) => (
                      <article
                        key={`${group.startLine ?? index}-${index}`}
                        className="bg-muted/30 rounded-md border p-3"
                      >
                        <p className="text-sm font-medium">
                          {copy.group} {index + 1}
                        </p>
                        <p className="mt-1 text-xs">
                          {group.userAgents.join(", ") || "—"}
                        </p>
                        <p className="text-muted-foreground mt-2 text-xs">
                          {copy.rules}: {group.rules.length}
                        </p>
                      </article>
                    ))}
                  </div>
                </section>

                <pre className="bg-muted/30 max-h-72 overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap">
                  <code>{analysis.formatted}</code>
                </pre>
              </div>
            ) : (
              <p className="text-muted-foreground m-auto max-w-md text-center text-sm">
                {copy.empty}
              </p>
            )}
            <p className="text-muted-foreground mt-auto pt-4 text-xs">
              {copy.boundary}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
