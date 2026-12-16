"use client";

import { ArrowRight, CheckCircle2, Workflow, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import { getTool, type RegisteredTool } from "@/lib/tools/registry";
import {
  getSavedWorkflowRunCurrentStep,
  getSavedWorkflowRunNextStep,
} from "@/lib/workspace/saved-workflow-run";
import { useOptionalSavedWorkflowRun } from "../saved-workflow-run-provider";
import { ToolWorkflowActionContext } from "./contexts";
import { workflowRunCopy } from "./copy";

export function ToolWorkflowRunBar({
  tool,
  locale,
}: {
  tool: RegisteredTool;
  locale: Locale;
}) {
  const runContext = useOptionalSavedWorkflowRun();
  const workflowAction = React.useContext(ToolWorkflowActionContext);
  const run = runContext?.run;
  if (!run || !workflowAction) return null;
  const copy = workflowRunCopy(locale);
  const current = getSavedWorkflowRunCurrentStep(run);
  const next = getSavedWorkflowRunNextStep(run);
  const currentTool = getTool(current.toolSlug)!;
  const nextTool = next ? getTool(next.toolSlug)! : null;
  const isExpectedTool = current.toolSlug === tool.slug;
  const remaining = run.steps.length - current.index - 1;

  return (
    <section
      className="bg-primary/5 flex min-w-0 flex-wrap items-center gap-2 border-b px-3 py-2 sm:px-4"
      aria-label={`${copy.region}: ${run.name}`}
      aria-live="polite"
    >
      <Workflow className="text-primary size-4 shrink-0" />
      <span className="max-w-56 min-w-0 truncate text-xs font-semibold">
        {run.name}
      </span>
      <Badge variant="outline">
        {copy.step(current.index + 1, run.steps.length)}
      </Badge>
      {isExpectedTool ? (
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-[11px]">
          {nextTool
            ? `${copy.next}: ${nextTool.name[locale]} · ${copy.remaining(remaining)}`
            : copy.remaining(0)}
        </span>
      ) : (
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-[11px]">
          {copy.paused}
        </span>
      )}

      {isExpectedTool ? (
        nextTool ? (
          <Button
            size="sm"
            variant="outline"
            disabled={!workflowAction.hasTransferOutput}
            title={workflowAction.hasTransferOutput ? undefined : copy.generate}
            onClick={workflowAction.sendNext}
          >
            <ArrowRight />
            {copy.sendTo(nextTool.name[locale])}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              runContext.finishRun();
              toast.success(copy.finished);
            }}
          >
            <CheckCircle2 />
            {copy.finish}
          </Button>
        )
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={() => workflowAction.navigateToTool(current.toolSlug)}
        >
          <ArrowRight className="rotate-180" />
          {copy.returnTo(currentTool.name[locale])}
        </Button>
      )}
      <Button
        size="icon"
        variant="ghost"
        className="size-8"
        aria-label={copy.cancel}
        onClick={runContext.finishRun}
      >
        <X />
      </Button>
    </section>
  );
}
