import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolShell } from "@/components/layout/tool-shell";
import { QueryTransformLab } from "@/features/tools/query-transform-lab/query-transform-lab";
import { isLocale } from "@/lib/i18n/config";
import { getTool } from "@/lib/tools/registry";
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/query-transform-lab">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const tool = getTool("query-transform-lab")!;
  return { title: tool.name[locale], description: tool.description[locale] };
}
export default async function Page({
  params,
}: PageProps<"/[locale]/tools/query-transform-lab">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const tool = getTool("query-transform-lab")!;
  return (
    <ToolShell
      title={tool.name[locale]}
      format="JSON · XML"
      description={tool.description[locale]}
      localBadge={locale === "zh" ? "本地处理" : "Local processing"}
      localDescription={
        locale === "zh"
          ? "表达式和数据仅在浏览器中执行。"
          : "Expressions and data execute only in this browser."
      }
    >
      <QueryTransformLab locale={locale} />
    </ToolShell>
  );
}
