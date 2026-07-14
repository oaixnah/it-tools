import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { CsvViewer } from "@/features/tools/csv-viewer/csv-viewer";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

interface CsvViewerPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: CsvViewerPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dictionary = getDictionary(locale);
  return {
    title: dictionary.csvViewer.name,
    description: dictionary.csvViewer.description,
  };
}

export default async function CsvViewerPage({ params }: CsvViewerPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.csvViewer.name}
      format={dictionary.formats.csv}
      description={dictionary.csvViewer.description}
      localBadge={dictionary.csvViewer.localBadge}
      localDescription={dictionary.csvViewer.localDescription}
    >
      <CsvViewer dictionary={dictionary} />
    </ToolShell>
  );
}
