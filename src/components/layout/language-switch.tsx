"use client";

import { Languages } from "lucide-react";
import type { Route } from "next";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { localeCookieName, type Locale } from "@/lib/i18n/config";
import { localizedCopy } from "@/lib/i18n/copy";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { languageBadgeCopy } from "@/lib/i18n/dictionaries/core";
import { usePwaNavigation } from "./offline-link";

export function LanguageSwitch({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  const pathname = usePathname();
  const navigate = usePwaNavigation();
  const targetLocale: Locale = locale === "zh" ? "en" : "zh";

  function switchLanguage() {
    document.cookie = `${localeCookieName}=${targetLocale}; path=/; max-age=31536000; samesite=lax`;
    const segments = pathname.split("/");
    segments[1] = targetLocale;
    navigate(
      `${segments.join("/")}${window.location.search}${window.location.hash}` as Route,
    );
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={switchLanguage}
      aria-label={dictionary.header.language}
      title={dictionary.header.language}
      className="h-10 px-2 sm:h-8"
    >
      <Languages />
      <span className="text-xs font-semibold">
        {localizedCopy(targetLocale, languageBadgeCopy)}
      </span>
    </Button>
  );
}
