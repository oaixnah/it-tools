"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] === "zh" ? "zh" : "en";
  const zh = locale === "zh";

  return (
    <div className="flex min-h-[calc(100svh-4rem)] items-center justify-center px-6 text-center">
      <div>
        <p className="text-primary text-sm font-semibold">404</p>
        <h1 className="mt-2 text-2xl font-bold">
          {zh ? "页面未找到" : "Page not found"}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          {zh
            ? "你访问的页面不存在。"
            : "The page you requested does not exist."}
        </p>
        <Button asChild className="mt-6">
          <Link href={`/${locale}` as Route}>
            {zh ? "返回首页" : "Return home"}
          </Link>
        </Button>
      </div>
    </div>
  );
}
