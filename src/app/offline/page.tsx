import { Braces, WifiOff } from "lucide-react";

import { locales } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getPwaHomeUrl } from "@/lib/pwa/offline-config";

export default function OfflinePage() {
  const zh = getDictionary("zh").pwa.offlinePage;
  const en = getDictionary("en").pwa.offlinePage;
  const homeLinks = locales.flatMap((locale, index) => [
    ...(index > 0
      ? [
          <span aria-hidden="true" className="text-border">
            ·
          </span>,
        ]
      : []),
    <a className="text-primary hover:underline" href={getPwaHomeUrl(locale)}>
      {getDictionary(locale).pwa.offlinePage.homeLabel}
    </a>,
  ]);

  return (
    <main className="bg-background text-foreground flex min-h-svh items-center justify-center px-6 text-center">
      <div className="max-w-md">
        <span className="bg-primary text-primary-foreground mx-auto flex size-12 items-center justify-center rounded-xl">
          <Braces className="size-6" />
        </span>
        <WifiOff className="text-muted-foreground mx-auto mt-8 size-5" />
        <h1 className="mt-3 text-xl font-semibold">{zh.title}</h1>
        <p className="text-muted-foreground mt-2 text-sm leading-6">
          {zh.description}
        </p>
        <div className="my-6 border-t" />
        <h2 className="text-xl font-semibold">{en.title}</h2>
        <p className="text-muted-foreground mt-2 text-sm leading-6">
          {en.description}
        </p>
        <nav className="mt-6 flex justify-center gap-3 text-sm font-medium">
          {homeLinks}
        </nav>
      </div>
    </main>
  );
}
