"use client";

import { ChevronRight, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import {
  getTool,
  getToolHref,
  toolCategories,
  toolRegistry,
  type RegisteredTool,
} from "@/lib/tools/registry";
import { cn } from "@/lib/utils";
import { ToolIcon } from "./tool-icon";
import { useWorkspace } from "./workspace-provider";
import { OfflineLink } from "./offline-link";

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

      <section aria-labelledby="available-tools-title">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2
            id="available-tools-title"
            className="text-[12px] font-semibold tracking-wide uppercase"
          >
            {dictionary.home.availableTools}
          </h2>
          <span className="text-muted-foreground text-[11px]">
            {dictionary.home.availableToolsDescription}
          </span>
        </div>
        <div className="space-y-4">
          {Object.entries(toolCategories).map(([category, definition]) => (
            <div key={category}>
              <h3 className="text-muted-foreground mb-1.5 text-[10px] font-semibold tracking-[0.1em] uppercase">
                {definition.name[locale]}
              </h3>
              <div className="border-y">
                {toolRegistry
                  .filter((tool) => tool.category === category)
                  .map((tool) => (
                    <ToolRow
                      key={tool.slug}
                      tool={tool}
                      locale={locale}
                      dictionary={dictionary}
                    />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
