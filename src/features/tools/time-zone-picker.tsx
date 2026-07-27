"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function TimeZonePicker({
  label,
  value,
  options,
  searchPlaceholder,
  emptyText,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  searchPlaceholder: string;
  emptyText: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          className="max-w-64 justify-between font-mono text-xs"
        >
          <span className="truncate">{value}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            {options.map((timeZone) => (
              <CommandItem
                key={timeZone}
                value={timeZone}
                onSelect={() => {
                  onChange(timeZone);
                  setOpen(false);
                }}
              >
                <Check
                  className={cn(
                    "size-4",
                    value === timeZone ? "opacity-100" : "opacity-0",
                  )}
                />
                <span className="font-mono text-xs">{timeZone}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
