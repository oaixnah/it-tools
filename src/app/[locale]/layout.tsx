import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { WorkspaceProvider } from "@/components/layout/workspace-preference-provider";
import { ToolHandoffProvider } from "@/components/layout/tool-workspace-provider";
import { SavedWorkflowRunProvider } from "@/components/layout/saved-workflow-run-provider";
import { PwaProvider } from "@/components/layout/pwa-provider";
import { Toaster } from "@/components/ui/toaster";
import { isLocale, locales } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { pwaThemeColor } from "@/lib/pwa/offline-config";
import "../globals.css";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;

  if (!isLocale(locale)) {
    return {};
  }

  const dictionary = getDictionary(locale);
  return {
    title: {
      default: dictionary.metadata.title,
      template: `%s — IT Tools`,
    },
    description: dictionary.metadata.description,
    applicationName: "IT Tools",
    manifest: `/${locale}/manifest.webmanifest`,
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "IT Tools",
    },
    icons: {
      icon: [
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [
        {
          url: "/icons/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
    },
    alternates: {
      languages: {
        zh: "/zh",
        en: "/en",
      },
    },
  };
}

export function generateViewport() {
  return { themeColor: pwaThemeColor };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  const dictionary = getDictionary(locale);

  return (
    <html lang={locale} suppressHydrationWarning className="overflow-x-hidden">
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} overflow-x-hidden`}
      >
        <ThemeProvider>
          <PwaProvider locale={locale} dictionary={dictionary}>
            <WorkspaceProvider>
              <ToolHandoffProvider>
                <SavedWorkflowRunProvider>
                  <AppShell locale={locale} dictionary={dictionary}>
                    {children}
                  </AppShell>
                </SavedWorkflowRunProvider>
              </ToolHandoffProvider>
            </WorkspaceProvider>
          </PwaProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
