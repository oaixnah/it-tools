import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { XmlFormatter } from "@/features/tools/xml-formatter/xml-formatter";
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
    title: dictionary.xmlFormatter.name,
    description: dictionary.xmlFormatter.description,
  };
}

export default async function XmlFormatterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.xmlFormatter.name}
      format={dictionary.formats.xml}
      description={dictionary.xmlFormatter.description}
      localBadge={dictionary.xmlFormatter.localBadge}
      localDescription={dictionary.xmlFormatter.localDescription}
    >
      <XmlFormatter dictionary={dictionary} />
    </ToolShell>
  );
}
