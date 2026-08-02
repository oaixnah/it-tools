import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AccountWorkbench } from "@/features/account/account-workbench";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: locale === "zh" ? "账号与设备" : "Account & devices",
    description:
      locale === "zh"
        ? "管理 IT Tools 的安全登录、Pro/Team 权益、团队空间和活动设备。"
        : "Manage secure sign-in, Pro/Team access, Team spaces, and active IT Tools devices.",
  };
}

export default async function AccountPage({
  params,
}: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <AccountWorkbench locale={locale} />;
}
