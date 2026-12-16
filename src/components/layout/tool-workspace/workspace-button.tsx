"use client";

import { BriefcaseBusiness } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { ToolWorkspaceContext } from "./contexts";

export function ToolWorkspaceButton({
  labeled = false,
}: {
  labeled?: boolean;
}) {
  const context = React.useContext(ToolWorkspaceContext);
  if (!context) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size={labeled ? "sm" : "icon"}
      className={labeled ? "w-full justify-start" : "size-8"}
      aria-label={context.openLabel}
      onClick={context.openWorkspace}
    >
      <BriefcaseBusiness />
      {labeled ? context.openLabel : null}
    </Button>
  );
}
