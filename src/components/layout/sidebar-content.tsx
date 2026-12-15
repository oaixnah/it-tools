"use client";

import {
  Braces,
  ChevronDown,
  CircleHelp,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sparkles,
  UserRound,
  Workflow,
} from "lucide-react";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import * as React from "react";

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
  const workflowsHref = `/${locale}/workflows` as Route;
  const proHref = `/${locale}/pro` as Route;
  const accountHref = `/${locale}/account` as Route;
  const helpHref = `/${locale}/help` as Route;
  const activeTool = toolRegistry.find(
    (tool) => pathname === getToolHref(locale, tool.slug),
  );
  type Category = keyof typeof toolCategories;
  const activeCategory = activeTool?.category as Category | undefined;
  const [expandedCategory, setExpandedCategory] =
    React.useState<Category | null>(activeCategory ?? null);

  React.useEffect(() => {
    if (activeCategory) {
      setExpandedCategory(activeCategory);
      return;
    }
    if (pathname !== homeHref) return;
    try {
      const stored = window.localStorage.getItem("it-tools-sidebar-category");
      if (stored && stored in toolCategories) {
        setExpandedCategory(stored as Category);
      }
    } catch {
      // Keep categories closed when storage is unavailable.
    }
  }, [activeCategory, homeHref, pathname]);

  function toggleCategory(category: Category) {
    setExpandedCategory((current) => {
      const next = current === category ? null : category;
      try {
        if (next)
          window.localStorage.setItem("it-tools-sidebar-category", next);
        else window.localStorage.removeItem("it-tools-sidebar-category");
      } catch {
        // The in-memory expansion state still works.
      }
      return next;
    });
  }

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
        aria-label={dictionary.navigation.primary}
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

        {!collapsed ? (
          <>
            <OfflineLink
              href={workflowsHref}
              onClick={onNavigate}
              aria-label={dictionary.navigation.workflows}
              className={cn(
                "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground relative mt-1 flex h-10 items-center gap-2 rounded-[4px] px-2 text-[13px] transition-colors lg:h-8",
                pathname === workflowsHref &&
                  "bg-sidebar-accent text-sidebar-accent-foreground before:bg-primary before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-r",
              )}
            >
              <Workflow className="size-3.5 shrink-0" />
              {dictionary.navigation.workflows}
            </OfflineLink>
            <OfflineLink
              href={proHref}
              onClick={onNavigate}
              aria-label={dictionary.navigation.pro}
              className={cn(
                "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground relative mt-1 flex h-10 items-center gap-2 rounded-[4px] px-2 text-[13px] transition-colors lg:h-8",
                pathname === proHref &&
                  "bg-sidebar-accent text-sidebar-accent-foreground before:bg-primary before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-r",
              )}
            >
              <Sparkles className="size-3.5 shrink-0" />
              {dictionary.navigation.pro}
            </OfflineLink>
            <OfflineLink
              href={accountHref}
              onClick={onNavigate}
              aria-label={dictionary.navigation.account}
              className={cn(
                "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground relative mt-1 flex h-10 items-center gap-2 rounded-[4px] px-2 text-[13px] transition-colors lg:h-8",
                pathname === accountHref &&
                  "bg-sidebar-accent text-sidebar-accent-foreground before:bg-primary before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-r",
              )}
            >
              <UserRound className="size-3.5 shrink-0" />
              {dictionary.navigation.account}
            </OfflineLink>
          </>
        ) : null}

        {collapsed ? (
          activeTool ? (
            <OfflineLink
              href={getToolHref(locale, activeTool.slug)}
              onClick={onNavigate}
              aria-label={activeTool.name[locale]}
              title={activeTool.name[locale]}
              className="bg-sidebar-accent text-sidebar-accent-foreground before:bg-primary relative mt-2 flex h-10 items-center justify-center rounded-[4px] before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-r lg:h-8"
            >
              <ToolIcon icon={activeTool.icon} className="size-3.5" />
            </OfflineLink>
          ) : null
        ) : (
          Object.entries(toolCategories).map(([categoryValue, definition]) => {
            const category = categoryValue as Category;
            const expanded = expandedCategory === category;
            const tools = toolRegistry.filter(
              (tool) => tool.category === category,
            );
            return (
              <div key={category} className="mt-1">
                <button
                  type="button"
                  className="text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex h-9 w-full items-center gap-2 rounded-[4px] px-2 text-left text-[11px] font-semibold transition-colors"
                  aria-expanded={expanded}
                  aria-controls={
                    expanded ? `sidebar-category-${category}` : undefined
                  }
                  onClick={() => toggleCategory(category)}
                >
                  <ChevronDown
                    className={cn(
                      "size-3.5 shrink-0 -rotate-90 transition-transform",
                      expanded && "rotate-0",
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {definition.name[locale]}
                  </span>
                  <span className="font-mono text-[9px] font-normal">
                    {tools.length}
                  </span>
                </button>
                {expanded ? (
                  <div
                    id={`sidebar-category-${category}`}
                    className="mt-0.5 space-y-0.5"
                  >
                    {tools.map((tool) => {
                      const href = getToolHref(locale, tool.slug);
                      const isActive = pathname === href;
                      return (
                        <OfflineLink
                          key={tool.slug}
                          href={href}
                          onClick={onNavigate}
                          aria-label={tool.name[locale]}
                          className={cn(
                            "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground relative flex h-10 items-center gap-2 rounded-[4px] px-2 pl-7 text-[13px] transition-colors lg:h-8",
                            isActive &&
                              "bg-sidebar-accent text-sidebar-accent-foreground before:bg-primary before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-r",
                          )}
                        >
                          <ToolIcon
                            icon={tool.icon}
                            className="size-3.5 shrink-0"
                          />
                          <span className="truncate">{tool.name[locale]}</span>
                        </OfflineLink>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </nav>

      <div className="border-t p-1.5">
        <OfflineLink
          href={helpHref}
          onClick={onNavigate}
          aria-label={dictionary.navigation.help}
          title={collapsed ? dictionary.navigation.help : undefined}
          className={cn(
            "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex h-10 items-center rounded-[4px] text-[11px] transition-colors lg:h-8",
            collapsed ? "justify-center" : "gap-2 px-2",
            pathname === helpHref &&
              "bg-sidebar-accent text-sidebar-accent-foreground",
          )}
        >
          <CircleHelp className="size-3.5 shrink-0" />
          {!collapsed ? <span>{dictionary.navigation.help}</span> : null}
        </OfflineLink>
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
