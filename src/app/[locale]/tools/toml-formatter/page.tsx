import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { TomlFormatter } from "@/features/tools/toml-formatter/toml-formatter";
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
    title: dictionary.tomlFormatter.name,
    description: dictionary.tomlFormatter.description,
  };
}

export default async function TomlFormatterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.tomlFormatter.name}
      format={dictionary.formats.toml}
      description={dictionary.tomlFormatter.description}
      localBadge={dictionary.tomlFormatter.localBadge}
      localDescription={dictionary.tomlFormatter.localDescription}
    >
      <TomlFormatter dictionary={dictionary} />
    </ToolShell>
  );
}
