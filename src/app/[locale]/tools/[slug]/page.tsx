import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { ToolHistoryProvider } from "@/components/layout/tool-history-provider";
import { ToolWorkspaceProvider } from "@/components/layout/tool-workspace-provider";
import { renderTool } from "@/features/tools/tool-renderer";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  getTool,
  getToolMetadata,
  isToolSlug,
  toolRegistry,
} from "@/lib/tools/registry";

export function generateStaticParams() {
  return toolRegistry.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isToolSlug(slug)) return {};

  const tool = getTool(slug);
  return tool ? getToolMetadata(tool, locale) : {};
}

export default async function ToolPage({
  params,
}: PageProps<"/[locale]/tools/[slug]">) {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isToolSlug(slug)) notFound();

  const tool = getTool(slug);
  if (!tool) notFound();

  const dictionary = getDictionary(locale);
  return (
    <ToolWorkspaceProvider tool={tool} locale={locale}>
      <ToolHistoryProvider tool={tool} locale={locale}>
        <ToolShell tool={tool} locale={locale}>
          {renderTool(slug, locale, dictionary)}
        </ToolShell>
      </ToolHistoryProvider>
    </ToolWorkspaceProvider>
  );
}
