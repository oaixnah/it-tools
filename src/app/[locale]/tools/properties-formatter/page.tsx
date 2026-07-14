import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { PropertiesFormatter } from "@/features/tools/properties-formatter/properties-formatter";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

interface PropertiesFormatterPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: PropertiesFormatterPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dictionary = getDictionary(locale);
  return {
    title: dictionary.propertiesFormatter.name,
    description: dictionary.propertiesFormatter.description,
  };
}

export default async function PropertiesFormatterPage({
  params,
}: PropertiesFormatterPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.propertiesFormatter.name}
      format={dictionary.formats.properties}
      description={dictionary.propertiesFormatter.description}
      localBadge={dictionary.propertiesFormatter.localBadge}
      localDescription={dictionary.propertiesFormatter.localDescription}
    >
      <PropertiesFormatter dictionary={dictionary} />
    </ToolShell>
  );
}
