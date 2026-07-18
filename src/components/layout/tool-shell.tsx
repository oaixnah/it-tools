"use client";

import { ShieldCheck, Star } from "lucide-react";
import type { Route } from "next";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Locale } from "@/lib/i18n/config";
import {
  getRelatedTools,
  getToolHref,
  getToolPrivacyCopy,
  type RegisteredTool,
  type ToolSlug,
} from "@/lib/tools/registry";
import { useWorkspace } from "./workspace-provider";
import { ToolIcon } from "./tool-icon";
import { OfflineLink } from "./offline-link";
import { ToolHistoryButton } from "./tool-history-provider";
import { ToolWorkspaceButton } from "./tool-workspace-provider";

export function ToolShell({
  tool,
  locale,
  children,
}: {
  tool: RegisteredTool;
  locale: Locale;
  children: React.ReactNode;
}) {
  const { ready, isFavorite, toggleFavorite, recordVisit } = useWorkspace();
  const recordedSlug = React.useRef<ToolSlug | null>(null);
  const privacy = getToolPrivacyCopy(tool, locale);
  const relatedTools = getRelatedTools(tool);
  const favorite = isFavorite(tool.slug);
  const favoriteLabel = favorite
    ? locale === "zh"
      ? "取消收藏"
      : "Remove from favorites"
    : locale === "zh"
      ? "收藏工具"
      : "Add to favorites";

  React.useEffect(() => {
    if (ready && recordedSlug.current !== tool.slug) {
      recordedSlug.current = tool.slug;
      recordVisit(tool.slug);
    }
  }, [ready, recordVisit, tool.slug]);

  return (
    <div className="flex min-h-[calc(100svh-3rem)] flex-col">
      <div className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-2 sm:px-4">
        <h1 className="text-[14px] font-semibold tracking-tight">
          {tool.name[locale]}
        </h1>
        <code className="bg-muted text-muted-foreground rounded-[3px] border px-1.5 py-0.5 text-[10px]">
          {tool.formatLabel[locale]}
        </code>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="focus-visible:ring-ring cursor-pointer rounded-[4px] outline-none focus-visible:ring-2"
              aria-label={privacy.title}
            >
              <Badge variant="local">
                <span className="bg-primary size-1.5 rounded-full" />
                {privacy.badge}
              </Badge>
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" aria-label={privacy.title}>
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="text-primary size-4" />
              <h2 className="text-[13px] font-semibold">{privacy.title}</h2>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[11px]">
              <dt className="text-muted-foreground">
                {privacy.processingLabel}
              </dt>
              <dd className="text-right font-medium">
                {privacy.processingValue}
              </dd>
              <dt className="text-muted-foreground">
                {privacy.sensitivityLabel}
              </dt>
              <dd className="text-right font-medium">
                {privacy.sensitivityValue}
              </dd>
              <dt className="text-muted-foreground">
                {privacy.retentionLabel}
              </dt>
              <dd className="text-right font-medium">
                {privacy.retentionValue}
              </dd>
            </dl>
            <p className="text-muted-foreground mt-3 border-t pt-3 text-[11px] leading-4">
              {privacy.workspace}
            </p>
          </PopoverContent>
        </Popover>
        <span className="text-muted-foreground hidden min-w-0 flex-1 truncate text-[11px] md:block">
          {tool.description[locale]}
        </span>
        <ToolHistoryButton />
        <ToolWorkspaceButton />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          disabled={!ready}
          aria-label={favoriteLabel}
          aria-pressed={favorite}
          onClick={() => toggleFavorite(tool.slug)}
        >
          <Star className={favorite ? "text-primary fill-current" : ""} />
        </Button>
      </div>
      <div className="flex-1">{children}</div>
      {relatedTools.length > 0 ? (
        <aside
          className="border-t px-4 py-3"
          aria-label={locale === "zh" ? "相关工具" : "Related tools"}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground mr-1 text-[11px] font-medium">
              {locale === "zh" ? "相关工具" : "Related tools"}
            </span>
            {relatedTools.map((related) => (
              <OfflineLink
                key={related.slug}
                href={getToolHref(locale, related.slug) as Route}
                className="hover:bg-accent inline-flex min-h-8 items-center gap-1.5 rounded-[4px] border px-2 text-[11px] transition-colors"
              >
                <ToolIcon icon={related.icon} className="size-3.5" />
                {related.name[locale]}
              </OfflineLink>
            ))}
          </div>
        </aside>
      ) : null}
    </div>
  );
}
