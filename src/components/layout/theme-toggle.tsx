"use client";

import { Laptop, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function ThemeToggle({ dictionary }: { dictionary: Dictionary }) {
  const [mounted, setMounted] = React.useState(false);
  const { resolvedTheme, setTheme, theme } = useTheme();

  React.useEffect(() => setMounted(true), []);

  const Icon = !mounted
    ? Laptop
    : resolvedTheme === "dark"
      ? Moon
      : resolvedTheme === "light"
        ? Sun
        : Laptop;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={dictionary.header.theme}
          title={dictionary.header.theme}
        >
          <Icon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={mounted ? theme : "system"}
          onValueChange={setTheme}
        >
          <DropdownMenuRadioItem value="light">
            <Sun />
            {dictionary.header.light}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon />
            {dictionary.header.dark}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Laptop />
            {dictionary.header.system}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
