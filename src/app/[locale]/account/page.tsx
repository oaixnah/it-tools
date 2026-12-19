import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AccountWorkbench } from "@/features/account/account-workbench";
import { isLocale } from "@/lib/i18n/config";
import { accountPageCopyFor } from "@/lib/i18n/ui-copy/account-page";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = accountPageCopyFor(locale);
  return {
    title: copy.title,
    description: copy.description,
  };
}

export default async function AccountPage({
  params,
}: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <AccountWorkbench locale={locale} />;
}
