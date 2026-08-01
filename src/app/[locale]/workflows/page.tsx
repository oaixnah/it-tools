import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SavedWorkflowsWorkbench } from "@/features/workflows/saved-workflows-workbench";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/workflows">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: locale === "zh" ? "已保存工作流" : "Saved workflows",
    description:
      locale === "zh"
        ? "在此设备本地保存兼容 IT Tools 的处理顺序，不保存工具内容。"
        : "Save ordered paths through compatible IT Tools locally on this device without saving tool content.",
  };
}

export default async function WorkflowsPage({
  params,
}: PageProps<"/[locale]/workflows">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <SavedWorkflowsWorkbench locale={locale} />;
}
