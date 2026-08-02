"use client";

import { ArrowRight, ClipboardPaste, ShieldCheck, X } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import {
  maximumRecommendedContentBytes,
  recommendToolsForContent,
} from "@/lib/tools/content-recommendation";
import { getTool, getToolHref, type ToolSlug } from "@/lib/tools/registry";
import { usePwaNavigation } from "./offline-link";
import { usePwa } from "./pwa-provider";
import { ToolIcon } from "./tool-icon";
import { useToolHandoffSender } from "./tool-workspace-provider";

function hasPrimaryTextInput(slug: ToolSlug) {
  return Boolean(
    getTool(slug)?.workspace.ports.some(
      (port) =>
        port.direction === "input" &&
        port.kind === "text" &&
        port.primary === true,
    ),
  );
}

export function ContentRecommender({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  const copy = dictionary.home.contentRecommendation;
  const [content, setContent] = React.useState("");
  const [rejectedTooLarge, setRejectedTooLarge] = React.useState(false);
  const setHandoff = useToolHandoffSender();
  const navigate = usePwaNavigation();
  const { isOnline } = usePwa();
  const analysis = React.useMemo(
    () => recommendToolsForContent(content),
    [content],
  );

  function updateContent(value: string) {
    if (
      new TextEncoder().encode(value).byteLength >
      maximumRecommendedContentBytes
    ) {
      setRejectedTooLarge(true);
      return;
    }
    setRejectedTooLarge(false);
    setContent(value);
  }

  function clear() {
    setContent("");
    setRejectedTooLarge(false);
  }

  function openTool(slug: ToolSlug, format: string) {
    if (isOnline && content && hasPrimaryTextInput(slug)) {
      setHandoff({
        version: 1,
        sourceTool: "home-discovery",
        outputPortId: "detected-text",
        createdAt: Date.now(),
        text: content,
        format,
      });
      setContent("");
    }
    navigate(getToolHref(locale, slug));
  }

  return (
    <section
      aria-labelledby="content-recommendation-title"
      className="rounded-md border"
    >
      <div className="flex items-start gap-3 border-b p-3">
        <span className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full">
          <ClipboardPaste className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2
            id="content-recommendation-title"
            className="text-[13px] font-semibold"
          >
            {copy.title}
          </h2>
          <p className="text-muted-foreground mt-0.5 text-[11px] leading-4">
            {copy.description}
          </p>
        </div>
        {content || rejectedTooLarge ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0"
            aria-label={copy.clear}
            onClick={clear}
          >
            <X />
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)]">
        <div>
          <label
            htmlFor="content-recommendation-input"
            className="mb-1.5 block text-[11px] font-medium"
          >
            {copy.inputLabel}
          </label>
          <Textarea
            id="content-recommendation-input"
            value={content}
            placeholder={copy.placeholder}
            className="min-h-28 resize-y font-mono text-[12px]"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            onChange={(event) => updateContent(event.target.value)}
          />
          <p className="text-muted-foreground mt-2 flex items-start gap-1.5 text-[10px] leading-4">
            <ShieldCheck className="mt-0.5 size-3 shrink-0" />
            {copy.privacy}
          </p>
          {!isOnline && content ? (
            <p className="text-muted-foreground mt-1.5 text-[10px] leading-4">
              {copy.offlineNotice}
            </p>
          ) : null}
        </div>

        <div className="min-h-28" aria-live="polite">
          {rejectedTooLarge || analysis.status === "too-large" ? (
            <p className="text-destructive rounded-md border p-3 text-[11px] leading-4">
              {copy.tooLarge}
            </p>
          ) : analysis.status === "unknown" ? (
            <p className="text-muted-foreground rounded-md border p-3 text-[11px] leading-4">
              {copy.unknown}
            </p>
          ) : analysis.status === "matched" ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium">
                  {copy.detected} {copy.kinds[analysis.kind]}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {analysis.confidence === "high"
                    ? copy.highConfidence
                    : copy.mediumConfidence}
                </Badge>
                {analysis.sensitive ? (
                  <Badge variant="secondary" className="text-[10px]">
                    {copy.sensitive}
                  </Badge>
                ) : null}
              </div>
              <div className="divide-y rounded-md border">
                {analysis.tools.map((slug) => {
                  const tool = getTool(slug)!;
                  const transfers = isOnline && hasPrimaryTextInput(slug);
                  return (
                    <button
                      key={slug}
                      type="button"
                      className="hover:bg-accent focus-visible:ring-ring flex min-h-12 w-full items-center gap-2 px-2.5 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset"
                      aria-label={`${transfers ? copy.openWithContent : copy.openTool}: ${tool.name[locale]}`}
                      onClick={() => openTool(slug, analysis.format)}
                    >
                      <ToolIcon
                        icon={tool.icon}
                        className="text-primary size-4 shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium">
                          {tool.name[locale]}
                        </span>
                        <span className="text-muted-foreground block truncate text-[10px]">
                          {transfers ? copy.openWithContent : copy.openTool}
                        </span>
                      </span>
                      <ArrowRight className="text-muted-foreground size-3.5 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-muted/20 flex min-h-28 items-center justify-center rounded-md border border-dashed p-4">
              <p className="text-muted-foreground max-w-xs text-center text-[11px] leading-4">
                {copy.description}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
