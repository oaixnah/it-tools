import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { YamlFormatter } from "@/features/tools/yaml-formatter/yaml-formatter";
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
    title: dictionary.yamlFormatter.name,
    description: dictionary.yamlFormatter.description,
  };
}

export default async function YamlFormatterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.yamlFormatter.name}
      format={dictionary.formats.yaml}
      description={dictionary.yamlFormatter.description}
      localBadge={dictionary.yamlFormatter.localBadge}
      localDescription={dictionary.yamlFormatter.localDescription}
    >
      <YamlFormatter dictionary={dictionary} />
    </ToolShell>
  );
}
