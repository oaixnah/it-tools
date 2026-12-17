"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/dictionaries";

export default function NotFound() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] === "zh" ? "zh" : "en";
  const copy = getDictionary(locale).layout.notFound;

  return (
    <div className="flex min-h-[calc(100svh-4rem)] items-center justify-center px-6 text-center">
      <div>
        <p className="text-primary text-sm font-semibold">404</p>
        <h1 className="mt-2 text-2xl font-bold">{copy.title}</h1>
        <p className="text-muted-foreground mt-2 text-sm">{copy.description}</p>
        <Button asChild className="mt-6">
          <Link href={`/${locale}` as Route}>{copy.home}</Link>
        </Button>
      </div>
    </div>
  );
}
