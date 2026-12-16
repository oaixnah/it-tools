import { Braces, WifiOff } from "lucide-react";

import { locales, type Locale } from "@/lib/i18n/config";
import { getPwaHomeUrl } from "@/lib/pwa/offline-config";

const homeLabels: Record<Locale, string> = {
  zh: "中文首页",
  en: "English home",
};

export default function OfflinePage() {
  const homeLinks = locales.flatMap((locale, index) => [
    ...(index > 0
      ? [
          <span aria-hidden="true" className="text-border">
            ·
          </span>,
        ]
      : []),
    <a className="text-primary hover:underline" href={getPwaHomeUrl(locale)}>
      {homeLabels[locale]}
    </a>,
  ]);

  return (
    <main className="bg-background text-foreground flex min-h-svh items-center justify-center px-6 text-center">
      <div className="max-w-md">
        <span className="bg-primary text-primary-foreground mx-auto flex size-12 items-center justify-center rounded-xl">
          <Braces className="size-6" />
        </span>
        <WifiOff className="text-muted-foreground mx-auto mt-8 size-5" />
        <h1 className="mt-3 text-xl font-semibold">当前页面尚未缓存</h1>
        <p className="text-muted-foreground mt-2 text-sm leading-6">
          请恢复网络后重试。已经安装的本地工具仍可从缓存中打开。
        </p>
        <div className="my-6 border-t" />
        <h2 className="text-xl font-semibold">This page is not cached yet</h2>
        <p className="text-muted-foreground mt-2 text-sm leading-6">
          Reconnect and try again. Installed local tools remain available from
          the offline cache.
        </p>
        <nav className="mt-6 flex justify-center gap-3 text-sm font-medium">
          {homeLinks}
        </nav>
      </div>
    </main>
  );
}
