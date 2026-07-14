import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { IniFormatter } from "@/features/tools/ini-formatter/ini-formatter";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

interface IniFormatterPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: IniFormatterPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dictionary = getDictionary(locale);
  return {
    title: dictionary.iniFormatter.name,
    description: dictionary.iniFormatter.description,
  };
}

export default async function IniFormatterPage({
  params,
}: IniFormatterPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.iniFormatter.name}
      format={dictionary.formats.ini}
      description={dictionary.iniFormatter.description}
      localBadge={dictionary.iniFormatter.localBadge}
      localDescription={dictionary.iniFormatter.localDescription}
    >
      <IniFormatter dictionary={dictionary} />
    </ToolShell>
  );
}
