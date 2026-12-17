import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import { getDictionary } from "@/lib/i18n/dictionaries";

export function workspaceCopy(locale: Locale) {
  return { ...getDictionary(locale).workspace };
}

export type WorkspaceCopy = ReturnType<typeof workspaceCopy>;

export function workflowRunCopy(locale: Locale) {
  const copy = getDictionary(locale).workflows.run;
  return {
    region: copy.region,
    step: (current: number, total: number) =>
      formatLocalizedCopy(copy.step, { current, total }),
    remaining: (count: number) =>
      formatLocalizedCopy(copy.remaining, { count }),
    next: copy.next,
    paused: copy.paused,
    returnTo: (name: string) => formatLocalizedCopy(copy.returnTo, { name }),
    sendTo: (name: string) => formatLocalizedCopy(copy.sendTo, { name }),
    finish: copy.finish,
    finished: copy.finished,
    cancel: copy.cancel,
    generate: copy.generate,
  };
}

export type WorkflowRunCopy = ReturnType<typeof workflowRunCopy>;
