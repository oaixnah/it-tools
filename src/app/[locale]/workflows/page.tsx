import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SavedWorkflowsWorkbench } from "@/features/workflows/saved-workflows-workbench";
import { isLocale } from "@/lib/i18n/config";
import { workflowsPageCopyFor } from "@/lib/i18n/ui-copy/workflows-page";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/workflows">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = workflowsPageCopyFor(locale);
  return {
    title: copy.title,
    description: copy.description,
  };
}

export default async function WorkflowsPage({
  params,
}: PageProps<"/[locale]/workflows">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <SavedWorkflowsWorkbench locale={locale} />;
}
