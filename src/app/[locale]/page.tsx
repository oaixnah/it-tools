import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toolRegistry } from "@/lib/tools/registry";
import { ToolIcon } from "@/components/layout/tool-icon";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;

  if (!isLocale(locale)) {
    return {};
  }

  const dictionary = getDictionary(locale);
  return {
    title: dictionary.metadata.title,
    description: dictionary.metadata.description,
  };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  const dictionary = getDictionary(locale);

  return (
    <div className="min-h-[calc(100svh-3rem)]">
      <header className="border-b px-4 py-4 sm:px-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              {dictionary.home.title}
            </h1>
            <p className="text-muted-foreground mt-1 max-w-2xl text-[13px] leading-5">
              {dictionary.home.description}
            </p>
          </div>
          <span className="text-muted-foreground shrink-0 font-mono text-[11px] tabular-nums">
            {toolRegistry.length} {dictionary.home.toolCountLabel}
          </span>
        </div>
      </header>

      <section
        className="px-4 py-4 sm:px-5"
        aria-labelledby="available-tools-title"
      >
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

        <div className="border-y">
          {toolRegistry.map((tool) => {
            const format =
              tool.slug === "data-diff"
                ? "RFC 6902"
                : tool.slug.split("-")[0]?.toUpperCase();
            return (
              <Link
                key={tool.slug}
                href={`/${locale}/tools/${tool.slug}` as Route}
                className="group hover:bg-accent/60 focus-visible:bg-accent/60 grid min-h-15 grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 border-b px-2 py-2.5 transition-colors last:border-b-0 sm:grid-cols-[32px_minmax(160px,0.8fr)_minmax(260px,1.5fr)_72px_72px_20px]"
                aria-label={`${dictionary.home.openTool} ${tool.name[locale]}`}
              >
                <span className="text-primary flex size-7 items-center justify-center">
                  <ToolIcon icon={tool.icon} className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">
                    {tool.name[locale]}
                  </span>
                  <span className="text-muted-foreground mt-0.5 block truncate text-[11px] sm:hidden">
                    {tool.description[locale]}
                  </span>
                </span>
                <span className="text-muted-foreground hidden truncate text-[12px] sm:block">
                  {tool.description[locale]}
                </span>
                <code className="bg-muted text-muted-foreground hidden w-fit rounded-[3px] border px-1.5 py-0.5 text-[10px] sm:inline-block">
                  {format}
                </code>
                <span className="text-muted-foreground hidden items-center gap-1.5 text-[11px] sm:flex">
                  <span className="bg-primary size-1.5 rounded-full" />
                  {dictionary.home.localBadge}
                </span>
                <ChevronRight className="text-muted-foreground size-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
