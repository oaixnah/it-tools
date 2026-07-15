import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { DataDiffTool } from "@/features/tools/data-diff/data-diff-tool";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dictionary = getDictionary(locale);
  return {
    title: dictionary.dataDiff.name,
    description: dictionary.dataDiff.description,
  };
}

export default async function DataDiffPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.dataDiff.name}
      format="RFC 6902"
      description={dictionary.dataDiff.description}
      localBadge={dictionary.dataDiff.localBadge}
      localDescription={dictionary.dataDiff.localDescription}
    >
      <DataDiffTool
        copy={dictionary.dataDiff}
        formatNames={dictionary.formats}
      />
    </ToolShell>
  );
}
