import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";

export function ToolShell({
  title,
  format,
  description,
  localBadge,
  localDescription,
  children,
}: {
  title: string;
  format: string;
  description: string;
  localBadge: string;
  localDescription: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100svh-3rem)] flex-col">
      <div className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-2 sm:px-4">
        <h1 className="text-[14px] font-semibold tracking-tight">{title}</h1>
        <code className="bg-muted text-muted-foreground rounded-[3px] border px-1.5 py-0.5 text-[10px]">
          {format}
        </code>
        <Badge variant="local">
          <span className="bg-primary size-1.5 rounded-full" />
          {localBadge}
        </Badge>
        <span className="text-muted-foreground hidden min-w-0 flex-1 truncate text-[11px] md:block">
          {description}
        </span>
        <div className="text-muted-foreground ml-auto flex items-center gap-1.5 text-[10px] sm:text-[11px]">
          <ShieldCheck className="text-primary size-3.5 shrink-0" />
          <span className="hidden max-w-sm truncate sm:inline">
            {localDescription}
          </span>
        </div>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}
