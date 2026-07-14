import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { JsonFormatter } from "@/features/tools/json-formatter/json-formatter";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/json-formatter">): Promise<Metadata> {
  const { locale } = await params;

  if (!isLocale(locale)) {
    return {};
  }

  const dictionary = getDictionary(locale);
  return {
    title: dictionary.jsonFormatter.name,
    description: dictionary.jsonFormatter.description,
  };
}

export default async function JsonFormatterPage({
  params,
}: PageProps<"/[locale]/tools/json-formatter">) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.jsonFormatter.name}
      format={dictionary.formats.json}
      description={dictionary.jsonFormatter.description}
      localBadge={dictionary.jsonFormatter.localBadge}
      localDescription={dictionary.jsonFormatter.localDescription}
    >
      <JsonFormatter dictionary={dictionary} />
    </ToolShell>
  );
}
