import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ToolShell } from "@/components/layout/tool-shell";
import { JsonSchemaMockTool } from "@/features/tools/json-schema-mock/json-schema-mock-tool";
import { isLocale } from "@/lib/i18n/config";
import { getTool } from "@/lib/tools/registry";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/tools/json-schema-mock">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const tool = getTool("json-schema-mock")!;
  return { title: tool.name[locale], description: tool.description[locale] };
}

export default async function Page({
  params,
}: PageProps<"/[locale]/tools/json-schema-mock">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const tool = getTool("json-schema-mock")!;
  return (
    <ToolShell
      title={tool.name[locale]}
      format="JSON Schema"
      description={tool.description[locale]}
      localBadge={locale === "zh" ? "本地处理" : "Local processing"}
      localDescription={
        locale === "zh"
          ? "内容仅在浏览器中处理，不会发送至服务器。"
          : "Content stays in this browser and is never sent to a server."
      }
    >
      <JsonSchemaMockTool locale={locale} />
    </ToolShell>
  );
}
