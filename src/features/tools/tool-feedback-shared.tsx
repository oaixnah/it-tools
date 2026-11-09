"use client";

import * as React from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const errorAlertVariants = {
  bare: "text-destructive",
  plain: "text-destructive text-sm",
  compact: "text-destructive text-xs",
  inline: "text-destructive border-b px-3 py-2 text-xs",
  banner:
    "text-destructive border-destructive/40 bg-destructive/5 rounded-md border p-3 text-xs",
  block:
    "text-destructive border-destructive/40 bg-destructive/10 rounded-md border p-3 text-sm",
  strip: "text-destructive border-t px-3 py-2 text-sm",
} as const;

export type ToolErrorAlertVariant = keyof typeof errorAlertVariants;

export function ToolErrorAlert({
  as: Component = "p",
  variant = "plain",
  className,
  children,
}: {
  as?: "p" | "div";
  variant?: ToolErrorAlertVariant;
  className?: string;
  children?: React.ReactNode;
}) {
  if (
    children === null ||
    children === undefined ||
    children === "" ||
    children === false
  ) {
    return null;
  }

  return (
    <Component
      role="alert"
      className={cn(errorAlertVariants[variant], className)}
    >
      {children}
    </Component>
  );
}

export function ToolResultCard({
  title,
  description,
  headerExtra,
  className,
  contentClassName,
  children,
}: {
  title: React.ReactNode;
  description: React.ReactNode;
  headerExtra?: React.ReactNode;
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={className} aria-live="polite">
      <CardHeader>
        {headerExtra ? (
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{title}</CardTitle>
            {headerExtra}
          </div>
        ) : (
          <CardTitle>{title}</CardTitle>
        )}
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  );
}

export function ToolResultEmpty({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "text-muted-foreground flex min-h-64 flex-col items-center justify-center gap-2 text-center text-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}
