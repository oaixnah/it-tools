import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolShell } from "@/components/layout/tool-shell";
import { DataStructureGenerator } from "@/features/tools/data-structure-generator/data-structure-generator";
import { isLocale } from "@/lib/i18n/config";
import { getTool } from "@/lib/tools/registry";
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/data-structure-generator">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const tool = getTool("data-structure-generator")!;
  return { title: tool.name[locale], description: tool.description[locale] };
}
export default async function Page({
  params,
}: PageProps<"/[locale]/tools/data-structure-generator">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const tool = getTool("data-structure-generator")!;
  return (
    <ToolShell
      title={tool.name[locale]}
      format="JSON · YAML · XML → Code"
      description={tool.description[locale]}
      localBadge={locale === "zh" ? "本地处理" : "Local processing"}
      localDescription={
        locale === "zh"
          ? "输入仅在浏览器中转换为模型代码。"
          : "Input is converted to model code only in this browser."
      }
    >
      <DataStructureGenerator locale={locale} />
    </ToolShell>
  );
}
