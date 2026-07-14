import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { TsvViewer } from "@/features/tools/tsv-viewer/tsv-viewer";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

interface TsvViewerPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: TsvViewerPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dictionary = getDictionary(locale);
  return {
    title: dictionary.tsvViewer.name,
    description: dictionary.tsvViewer.description,
  };
}

export default async function TsvViewerPage({ params }: TsvViewerPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <ToolShell
      title={dictionary.tsvViewer.name}
      format={dictionary.formats.tsv}
      description={dictionary.tsvViewer.description}
      localBadge={dictionary.tsvViewer.localBadge}
      localDescription={dictionary.tsvViewer.localDescription}
    >
      <TsvViewer dictionary={dictionary} />
    </ToolShell>
  );
}
