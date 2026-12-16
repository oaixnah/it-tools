"use client";

import * as React from "react";

import { renderTool } from "@/features/tools/tool-renderer";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { resolvePwaOfflineToolPath } from "@/lib/pwa/offline-config";
import { getTool } from "@/lib/tools/registry";
import { ToolHost } from "./tool-host";

function OfflineToolShellStatus({
  locale,
  state,
}: {
  locale: Locale;
  state: "loading" | "unavailable";
}) {
  const zh = locale === "zh";
  const loading = state === "loading";

  return (
    <section
      className="flex min-h-[calc(100svh-3rem)] items-center justify-center px-6 text-center"
      aria-live="polite"
    >
      <div className="max-w-md">
        <h1 className="text-lg font-semibold">
          {loading
            ? zh
              ? "正在打开离线工具"
              : "Opening offline tool"
            : zh
              ? "无法打开此离线工具"
              : "This offline tool is unavailable"}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm leading-6">
          {loading
            ? zh
              ? "正在从已安装的本地资源恢复工作区。"
              : "Restoring the workspace from installed local resources."
            : zh
              ? "该地址不是已注册的本地工具。请返回首页选择工具。"
              : "This address is not a registered local tool. Return home and choose a tool."}
        </p>
      </div>
    </section>
  );
}

export function OfflineToolShell({ locale }: { locale: Locale }) {
  const [pathname, setPathname] = React.useState<string | null>(null);

  React.useEffect(() => {
    function syncPathname() {
      setPathname(window.location.pathname);
    }

    syncPathname();
    window.addEventListener("popstate", syncPathname);
    return () => window.removeEventListener("popstate", syncPathname);
  }, []);

  const resolved = pathname ? resolvePwaOfflineToolPath(pathname) : null;
  const tool =
    resolved && resolved.locale === locale ? getTool(resolved.slug) : undefined;

  React.useEffect(() => {
    if (!tool) return;
    document.title = `${tool.seo.title[locale]} — IT Tools`;
  }, [locale, tool]);

  if (pathname === null) {
    return <OfflineToolShellStatus locale={locale} state="loading" />;
  }

  if (!resolved || resolved.locale !== locale || !tool) {
    return <OfflineToolShellStatus locale={locale} state="unavailable" />;
  }

  const dictionary = getDictionary(locale);
  return (
    <div
      data-offline-tool-shell=""
      data-tool-slug={tool.slug}
      data-tool-locale={locale}
    >
      <ToolHost key={tool.slug} tool={tool} locale={locale}>
        {renderTool(resolved.slug, locale, dictionary)}
      </ToolHost>
    </div>
  );
}
