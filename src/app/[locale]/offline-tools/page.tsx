import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OfflineToolShell } from "@/components/layout/offline-tool-shell";
import { isLocale } from "@/lib/i18n/config";

export const metadata: Metadata = {
  title: "Offline tools",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function OfflineToolsPage({
  params,
}: PageProps<"/[locale]/offline-tools">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return <OfflineToolShell locale={locale} />;
}
