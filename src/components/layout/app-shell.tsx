"use client";

import { Menu, Search, WifiOff, X } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { GlobalSearch } from "./global-search";
import { LanguageSwitch } from "./language-switch";
import { usePwa } from "./pwa-provider";
import { SidebarContent } from "./sidebar-content";
import { ThemeToggle } from "./theme-toggle";

export function AppShell({
  children,
  locale,
  dictionary,
}: {
  children: React.ReactNode;
  locale: Locale;
  dictionary: Dictionary;
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const { status } = usePwa();

  React.useEffect(() => {
    try {
      setSidebarCollapsed(
        window.localStorage.getItem("it-tools-sidebar-collapsed") === "true",
      );
    } catch {
      // Keep the expanded default when storage is unavailable.
    }
  }, []);

  React.useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((current) => !current);
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function toggleSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem("it-tools-sidebar-collapsed", String(next));
      } catch {
        // The visual state still works when storage is unavailable.
      }
      return next;
    });
  }

  return (
    <div className="min-h-svh">
      <aside
        data-testid="desktop-sidebar"
        data-collapsed={sidebarCollapsed}
        className={
          "bg-sidebar fixed inset-y-0 left-0 z-40 hidden border-r transition-[width] duration-150 ease-out lg:block " +
          (sidebarCollapsed ? "w-13" : "w-52")
        }
      >
        <SidebarContent
          locale={locale}
          dictionary={dictionary}
          collapsed={sidebarCollapsed}
          onToggle={toggleSidebar}
        />
      </aside>

      <header
        className={
          "bg-background fixed top-0 right-0 left-0 z-30 flex h-12 items-center gap-2 border-b px-3 transition-[left] duration-150 ease-out lg:px-3 " +
          (sidebarCollapsed ? "lg:left-13" : "lg:left-52")
        }
      >
        <Button
          variant="ghost"
          size="icon"
          className="-ml-1 size-10 lg:hidden"
          onClick={() => setMobileOpen(true)}
          aria-label={dictionary.navigation.openMenu}
        >
          <Menu />
        </Button>

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="border-input bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground flex h-10 w-10 flex-none cursor-pointer items-center justify-center gap-2 rounded-[5px] border text-[13px] transition-colors sm:h-8 sm:w-auto sm:max-w-md sm:flex-1 sm:justify-start sm:px-2.5"
          aria-label={dictionary.header.search}
        >
          <Search className="size-4 shrink-0" />
          <span className="hidden truncate sm:inline">
            {dictionary.header.search}
          </span>
          <kbd className="bg-muted ml-auto hidden rounded-[3px] border px-1.5 py-px font-mono text-[10px] sm:inline">
            {dictionary.header.searchShortcut}
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-1">
          {status === "offline" ? (
            <Badge
              variant="outline"
              className="h-8 gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              role="status"
              aria-live="polite"
              title={dictionary.pwa.offlineDescription}
            >
              <WifiOff className="size-3.5" />
              {dictionary.pwa.offline}
            </Badge>
          ) : null}
          <LanguageSwitch locale={locale} dictionary={dictionary} />
          <ThemeToggle dictionary={dictionary} />
        </div>
      </header>

      <main
        className={
          "min-h-svh pt-12 transition-[padding] duration-150 ease-out " +
          (sidebarCollapsed ? "lg:pl-13" : "lg:pl-52")
        }
      >
        {children}
      </main>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent
          className="top-0 left-0 h-svh w-[86%] max-w-64 translate-x-0 translate-y-0 rounded-none border-y-0 border-l-0 p-0"
          showCloseButton={false}
        >
          <DialogTitle className="sr-only">
            {dictionary.navigation.openMenu}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {dictionary.navigation.dataTools}
          </DialogDescription>
          <DialogClose asChild>
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-3.5 right-3 z-10"
              aria-label={dictionary.navigation.closeMenu}
            >
              <X />
            </Button>
          </DialogClose>
          <SidebarContent
            locale={locale}
            dictionary={dictionary}
            collapsed={false}
            onNavigate={() => setMobileOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <GlobalSearch
        locale={locale}
        dictionary={dictionary}
        open={searchOpen}
        onOpenChange={setSearchOpen}
      />
    </div>
  );
}
