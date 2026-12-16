import type { ReactNode } from "react";

import type { Locale } from "@/lib/i18n/config";
import type { RegisteredTool } from "@/lib/tools/registry";
import { ToolHistoryProvider } from "./tool-history-provider";
import { ToolShell } from "./tool-shell";
import { ToolWorkspaceProvider } from "./tool-workspace-provider";

export function ToolHost({
  tool,
  locale,
  children,
}: {
  tool: RegisteredTool;
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <ToolWorkspaceProvider tool={tool} locale={locale}>
      <ToolHistoryProvider tool={tool} locale={locale}>
        <ToolShell tool={tool} locale={locale}>
          {children}
        </ToolShell>
      </ToolHistoryProvider>
    </ToolWorkspaceProvider>
  );
}
