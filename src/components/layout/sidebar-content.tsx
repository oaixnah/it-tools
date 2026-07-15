"use client";

import {
  Braces,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from "lucide-react";
import type { Route } from "next";
import { usePathname } from "next/navigation";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import {
  getToolHref,
  toolCategories,
  toolRegistry,
} from "@/lib/tools/registry";
import { cn } from "@/lib/utils";
import { ToolIcon } from "./tool-icon";
import { OfflineLink } from "./offline-link";

export function SidebarContent({
  locale,
  dictionary,
  collapsed = false,
  onToggle,
  onNavigate,
}: {
  locale: Locale;
  dictionary: Dictionary;
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const homeHref = `/${locale}` as Route;

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-12 items-center border-b",
          collapsed ? "justify-center px-1" : "px-3",
        )}
      >
        <OfflineLink
          href={homeHref}
          onClick={onNavigate}
          className={cn(
            "flex min-h-10 min-w-10 items-center rounded-[4px] lg:min-h-7 lg:min-w-7",
            collapsed ? "justify-center" : "gap-2",
          )}
          aria-label="IT Tools"
          title={collapsed ? "IT Tools" : undefined}
        >
          <span className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-[5px]">
            <Braces className="size-4" strokeWidth={2.2} />
          </span>
          {!collapsed ? (
            <span className="truncate text-[13px] font-semibold tracking-tight">
              IT Tools
            </span>
          ) : null}
        </OfflineLink>
      </div>

      <nav
        className="flex-1 overflow-x-hidden overflow-y-auto px-1.5 py-2"
        aria-label="Primary"
      >
        <OfflineLink
          href={homeHref}
          onClick={onNavigate}
          aria-label={dictionary.navigation.home}
          title={collapsed ? dictionary.navigation.home : undefined}
          className={cn(
            "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground relative flex h-10 items-center rounded-[4px] text-[13px] transition-colors lg:h-8",
            collapsed ? "justify-center px-1" : "gap-2 px-2",
            pathname === `/${locale}` &&
              "bg-sidebar-accent text-sidebar-accent-foreground before:bg-primary before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-r",
          )}
        >
          <Home className="size-3.5 shrink-0" />
          {!collapsed ? dictionary.navigation.home : null}
        </OfflineLink>

        {Object.entries(toolCategories).map(([category, definition]) => (
          <div key={category} className={collapsed ? "mt-2" : "mt-5"}>
            {!collapsed ? (
              <p className="text-muted-foreground mb-1.5 px-2 text-[10px] font-semibold tracking-[0.1em] uppercase">
                {definition.name[locale]}
              </p>
            ) : null}
            <div className="space-y-0.5">
              {toolRegistry
                .filter((tool) => tool.category === category)
                .map((tool) => {
                  const href = getToolHref(locale, tool.slug);
                  const isActive = pathname === href;
                  return (
                    <OfflineLink
                      key={tool.slug}
                      href={href}
                      onClick={onNavigate}
                      aria-label={tool.name[locale]}
                      title={collapsed ? tool.name[locale] : undefined}
                      className={cn(
                        "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground relative flex h-10 items-center rounded-[4px] text-[13px] transition-colors lg:h-8",
                        collapsed ? "justify-center px-1" : "gap-2 px-2",
                        isActive &&
                          "bg-sidebar-accent text-sidebar-accent-foreground before:bg-primary before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-r",
                      )}
                    >
                      <ToolIcon
                        icon={tool.icon}
                        className="size-3.5 shrink-0"
                      />
                      {!collapsed ? (
                        <span className="truncate">{tool.name[locale]}</span>
                      ) : null}
                    </OfflineLink>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t p-1.5">
        <div
          className={cn(
            "text-muted-foreground flex h-10 items-center rounded-[4px] text-[11px] lg:h-8",
            collapsed ? "justify-center" : "gap-2 px-2",
          )}
          title={collapsed ? dictionary.home.localBadge : undefined}
        >
          <ShieldCheck className="text-primary size-3.5 shrink-0" />
          {!collapsed ? <span>{dictionary.home.localBadge}</span> : null}
        </div>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            className={cn(
              "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex h-10 w-full items-center rounded-[4px] text-[11px] transition-colors lg:h-8",
              collapsed ? "justify-center" : "gap-2 px-2",
            )}
            aria-label={
              collapsed
                ? dictionary.navigation.expandSidebar
                : dictionary.navigation.collapseSidebar
            }
            title={
              collapsed
                ? dictionary.navigation.expandSidebar
                : dictionary.navigation.collapseSidebar
            }
          >
            {collapsed ? (
              <PanelLeftOpen className="size-3.5" />
            ) : (
              <PanelLeftClose className="size-3.5" />
            )}
            {!collapsed ? dictionary.navigation.collapseSidebar : null}
          </button>
        ) : null}
      </div>
    </div>
  );
}
