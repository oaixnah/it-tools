import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolLauncher } from "@/components/layout/tool-launcher";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toolRegistry } from "@/lib/tools/registry";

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

      <ToolLauncher locale={locale} dictionary={dictionary} />
    </div>
  );
}
