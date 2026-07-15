"use client";

import * as React from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { getToolHref, type ToolSlug } from "@/lib/tools/registry";
import { searchTools } from "@/lib/tools/search";
import { ToolIcon } from "./tool-icon";
import { usePwaNavigation } from "./offline-link";

export function GlobalSearch({
  locale,
  dictionary,
  open,
  onOpenChange,
}: {
  locale: Locale;
  dictionary: Dictionary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = React.useState("");
  const navigate = usePwaNavigation();
  const results = searchTools(query, locale);

  function selectTool(slug: ToolSlug) {
    onOpenChange(false);
    setQuery("");
    navigate(getToolHref(locale, slug));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="search-dialog-content top-[14%] translate-y-0 overflow-hidden p-0 sm:max-w-xl"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">{dictionary.search.title}</DialogTitle>
        <DialogDescription className="sr-only">
          {dictionary.search.description}
        </DialogDescription>
        <Command shouldFilter={false}>
          <CommandInput
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder={dictionary.search.placeholder}
          />
          <CommandList>
            <CommandEmpty>{dictionary.search.noResults}</CommandEmpty>
            <CommandGroup heading={dictionary.search.tools}>
              {results.map((tool) => (
                <CommandItem
                  key={tool.slug}
                  value={tool.slug}
                  onSelect={() => selectTool(tool.slug)}
                >
                  <span className="text-primary flex size-7 items-center justify-center">
                    <ToolIcon icon={tool.icon} className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium">
                      {tool.name[locale]}
                    </span>
                    <span className="text-muted-foreground block truncate text-[11px]">
                      {tool.description[locale]}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
