"use client";

import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FolderSearch,
  Play,
  Send,
  Star,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import {
  getTool,
  getToolHref,
  toolCategories,
  toolRegistry,
  type RegisteredTool,
  type ToolSlug,
} from "@/lib/tools/registry";
import { cn } from "@/lib/utils";
import { ToolIcon } from "./tool-icon";
import { useWorkspace } from "./workspace-provider";
import { OfflineLink } from "./offline-link";
import { ContentRecommender } from "./content-recommender";

export const homeTaskGroups = [
  {
    title: { zh: "格式化与转换数据", en: "Format and transform data" },
    description: {
      zh: "清理结构化数据、比较变化并执行查询转换。",
      en: "Clean structured data, compare changes, and run query transformations.",
    },
    tools: ["json-formatter", "data-diff", "query-transform-lab"],
  },
  {
    title: { zh: "准备 API 请求", en: "Prepare API requests" },
    description: {
      zh: "检查 URL、构建 HTTP 请求并生成调用代码。",
      en: "Inspect URLs, build HTTP requests, and generate request code.",
    },
    tools: ["url-inspector", "http-request-builder", "request-code-generator"],
  },
  {
    title: {
      zh: "检查与脱敏敏感数据",
      en: "Inspect and redact sensitive data",
    },
    description: {
      zh: "查找密钥和个人信息，安全生成可分享文本。",
      en: "Find secrets and personal data, then create safer shareable text.",
    },
    tools: ["secret-scanner", "personal-data-scanner", "text-redactor"],
  },
  {
    title: { zh: "生成安全材料", en: "Generate secure material" },
    description: {
      zh: "生成密码与令牌、计算摘要并检查密码强度。",
      en: "Generate credentials, calculate digests, and check password strength.",
    },
    tools: ["secure-generator", "hash-hmac", "password-strength"],
  },
  {
    title: { zh: "在本地处理文件", en: "Process files locally" },
    description: {
      zh: "合并 PDF，识别文件类型并检查压缩包内容。",
      en: "Merge PDFs, identify file types, and inspect archive contents.",
    },
    tools: ["pdf-merger", "file-type-inspector", "archive-inspector"],
  },
  {
    title: { zh: "创建编码与 Web 资产", en: "Create codes and web assets" },
    description: {
      zh: "生成二维码、条码和 Web App Manifest。",
      en: "Generate QR codes, linear barcodes, and web app manifests.",
    },
    tools: [
      "qr-code-generator",
      "linear-barcode-generator",
      "web-app-manifest-generator",
    ],
  },
] as const satisfies readonly {
  title: Record<Locale, string>;
  description: Record<Locale, string>;
  tools: readonly ToolSlug[];
}[];

function ToolRow({
  tool,
  locale,
  dictionary,
  compact = false,
}: {
  tool: RegisteredTool;
  locale: Locale;
  dictionary: Dictionary;
  compact?: boolean;
}) {
  const { ready, isFavorite, toggleFavorite } = useWorkspace();
  const favorite = isFavorite(tool.slug);
  const favoriteLabel = favorite
    ? dictionary.home.removeFavorite
    : dictionary.home.addFavorite;

  return (
    <div
      className={cn(
        "group flex items-center border-b last:border-b-0",
        compact ? "min-h-12" : "min-h-15",
      )}
    >
      <OfflineLink
        href={getToolHref(locale, tool.slug)}
        className={cn(
          "hover:bg-accent/60 focus-visible:bg-accent/60 grid min-w-0 flex-1 items-center gap-3 px-2 py-2.5 transition-colors",
          compact
            ? "grid-cols-[32px_minmax(0,1fr)_20px]"
            : "grid-cols-[32px_minmax(0,1fr)_20px] sm:grid-cols-[32px_minmax(160px,0.8fr)_minmax(260px,1.5fr)_72px_72px_20px]",
        )}
        aria-label={`${dictionary.home.openTool} ${tool.name[locale]}`}
      >
        <span className="text-primary flex size-7 items-center justify-center">
          <ToolIcon icon={tool.icon} className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-medium">
            {tool.name[locale]}
          </span>
          <span
            className={cn(
              "text-muted-foreground mt-0.5 block truncate text-[11px]",
              !compact && "sm:hidden",
            )}
          >
            {tool.description[locale]}
          </span>
        </span>
        {!compact ? (
          <>
            <span className="text-muted-foreground hidden truncate text-[12px] sm:block">
              {tool.description[locale]}
            </span>
            <code className="bg-muted text-muted-foreground hidden w-fit rounded-[3px] border px-1.5 py-0.5 text-[10px] sm:inline-block">
              {tool.formatLabel[locale]}
            </code>
            <span className="text-muted-foreground hidden items-center gap-1.5 text-[11px] sm:flex">
              <span className="bg-primary size-1.5 rounded-full" />
              {dictionary.home.localBadge}
            </span>
          </>
        ) : null}
        <ChevronRight className="text-muted-foreground size-3.5 transition-transform group-hover:translate-x-0.5" />
      </OfflineLink>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="mr-1 size-9"
        disabled={!ready}
        aria-label={`${favoriteLabel}: ${tool.name[locale]}`}
        aria-pressed={favorite}
        onClick={() => toggleFavorite(tool.slug)}
      >
        <Star className={favorite ? "text-primary fill-current" : ""} />
      </Button>
    </div>
  );
}

export function ToolLauncher({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  const { state, ready, clearRecent } = useWorkspace();
  const favorites = state.favorites
    .map((slug) => getTool(slug))
    .filter((tool): tool is RegisteredTool => Boolean(tool));
  const recent = state.recent
    .map((item) => getTool(item.slug))
    .filter((tool): tool is RegisteredTool => Boolean(tool));

  return (
    <div className="space-y-5 px-4 py-4 sm:px-5">
      <section aria-labelledby="how-it-works-title">
        <h2
          id="how-it-works-title"
          className="mb-2 text-[12px] font-semibold tracking-wide uppercase"
        >
          {dictionary.home.howItWorks}
        </h2>
        <ol className="grid gap-2 sm:grid-cols-3">
          {[
            [
              FolderSearch,
              dictionary.home.findStep,
              dictionary.home.findStepDescription,
            ],
            [Play, dictionary.home.runStep, dictionary.home.runStepDescription],
            [
              Send,
              dictionary.home.continueStep,
              dictionary.home.continueStepDescription,
            ],
          ].map(([Icon, title, description], index) => {
            const StepIcon = Icon as typeof FolderSearch;
            return (
              <li
                key={String(title)}
                className="bg-muted/25 rounded-md border p-3"
              >
                <div className="flex items-center gap-2 text-[12px] font-semibold">
                  <span className="bg-primary/10 text-primary flex size-7 items-center justify-center rounded-full">
                    <StepIcon className="size-3.5" />
                  </span>
                  <span className="text-muted-foreground font-mono text-[10px]">
                    0{index + 1}
                  </span>
                  {String(title)}
                </div>
                <p className="text-muted-foreground mt-2 text-[11px] leading-4">
                  {String(description)}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <ContentRecommender locale={locale} dictionary={dictionary} />

      {ready && favorites.length > 0 ? (
        <section aria-labelledby="favorite-tools-title">
          <h2
            id="favorite-tools-title"
            className="mb-2 text-[12px] font-semibold tracking-wide uppercase"
          >
            {dictionary.home.favoriteTools}
          </h2>
          <div className="border-y">
            {favorites.map((tool) => (
              <ToolRow
                key={tool.slug}
                tool={tool}
                locale={locale}
                dictionary={dictionary}
                compact
              />
            ))}
          </div>
        </section>
      ) : null}

      {ready && recent.length > 0 ? (
        <section aria-labelledby="recent-tools-title">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2
              id="recent-tools-title"
              className="text-[12px] font-semibold tracking-wide uppercase"
            >
              {dictionary.home.recentTools}
            </h2>
            <Button variant="ghost" size="sm" onClick={clearRecent}>
              {dictionary.home.clearRecent}
            </Button>
          </div>
          <div className="border-y">
            {recent.map((tool) => (
              <ToolRow
                key={tool.slug}
                tool={tool}
                locale={locale}
                dictionary={dictionary}
                compact
              />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="task-groups-title">
        <h2
          id="task-groups-title"
          className="mb-2 text-[12px] font-semibold tracking-wide uppercase"
        >
          {dictionary.home.taskGroups}
        </h2>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {homeTaskGroups.map((group) => (
            <article
              key={group.title.en}
              className="flex flex-col rounded-md border p-3"
            >
              <h3 className="text-[13px] font-semibold">
                {group.title[locale]}
              </h3>
              <p className="text-muted-foreground mt-1 text-[11px] leading-4">
                {group.description[locale]}
              </p>
              <div className="mt-3 space-y-1 border-t pt-2">
                {group.tools.map((slug) => {
                  const taskTool = getTool(slug);
                  if (!taskTool) return null;
                  return (
                    <OfflineLink
                      key={slug}
                      href={getToolHref(locale, slug)}
                      className="hover:bg-accent flex min-h-9 items-center gap-2 rounded-[4px] px-2 text-[12px] transition-colors"
                    >
                      <ToolIcon
                        icon={taskTool.icon}
                        className="text-primary size-3.5"
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {taskTool.name[locale]}
                      </span>
                      <ArrowRight className="text-muted-foreground size-3.5" />
                    </OfflineLink>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      </section>

      <details className="group rounded-md border">
        <summary className="hover:bg-accent/50 focus-visible:ring-ring flex cursor-pointer list-none items-center gap-3 rounded-md px-3 py-3 outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
          <ChevronDown className="text-muted-foreground size-4 transition-transform group-open:rotate-180" />
          <span className="min-w-0 flex-1">
            <span
              id="available-tools-title"
              className="block text-[12px] font-semibold"
            >
              {dictionary.home.browseAll}
            </span>
            <span className="text-muted-foreground mt-0.5 block text-[11px]">
              {dictionary.home.browseAllDescription}
            </span>
          </span>
          <span className="text-muted-foreground font-mono text-[11px]">
            {toolRegistry.length}
          </span>
        </summary>
        <section
          aria-labelledby="available-tools-title"
          className="space-y-4 border-t p-3"
        >
          {Object.entries(toolCategories).map(([category, definition]) => (
            <div key={category}>
              <h3 className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-[0.1em] uppercase">
                {definition.name[locale]}
              </h3>
              <div className="border-y">
                {toolRegistry
                  .filter((tool) => tool.category === category)
                  .map((catalogTool) => (
                    <ToolRow
                      key={catalogTool.slug}
                      tool={catalogTool}
                      locale={locale}
                      dictionary={dictionary}
                    />
                  ))}
              </div>
            </div>
          ))}
        </section>
      </details>
    </div>
  );
}
