import type { Route } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100svh-4rem)] items-center justify-center px-6 text-center">
      <div>
        <p className="text-primary text-sm font-semibold">404</p>
        <h1 className="mt-2 text-2xl font-bold">Page not found</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          The page you requested does not exist.
        </p>
        <Button asChild className="mt-6">
          <Link href={"/" as Route}>Return home</Link>
        </Button>
      </div>
    </div>
  );
}
