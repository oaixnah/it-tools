"use client";

import { toast } from "sonner";

import type { Locale } from "@/lib/i18n/config";
import {
  clipboardCopyBundle,
  clipboardCopyFor,
} from "@/lib/i18n/ui-copy/clipboard";

export const copyLabels = {
  zh: clipboardCopyBundle.zh.ui,
  en: clipboardCopyBundle.en.ui,
} as const;

export async function copyText(text: string, locale: Locale): Promise<boolean> {
  const copy = clipboardCopyFor(locale);
  try {
    await navigator.clipboard.writeText(text);
    toast.success(copy.copied);
    return true;
  } catch {
    toast.error(copy.copyFailed);
    return false;
  }
}
