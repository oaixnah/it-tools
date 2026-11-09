"use client";

import { toast } from "sonner";

import type { Locale } from "@/lib/i18n/config";

export const copyLabels = {
  zh: {
    copied: "已复制到剪贴板",
    copyFailed: "复制失败，请手动复制",
  },
  en: {
    copied: "Copied to clipboard",
    copyFailed: "Could not copy. Please copy manually.",
  },
} as const;

export async function copyText(text: string, locale: Locale): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(copyLabels[locale].copied);
    return true;
  } catch {
    toast.error(copyLabels[locale].copyFailed);
    return false;
  }
}
