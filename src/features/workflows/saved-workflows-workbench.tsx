"use client";

import {
  ArrowRight,
  Check,
  ChevronsUpDown,
  Copy,
  Download,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  Workflow,
  X,
} from "lucide-react";
import type { Route } from "next";
import * as React from "react";
import { toast } from "sonner";

import {
  OfflineLink,
  usePwaNavigation,
} from "@/components/layout/offline-link";
import { useSavedWorkflowRun } from "@/components/layout/saved-workflow-run-provider";
import { ToolIcon } from "@/components/layout/tool-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Locale } from "@/lib/i18n/config";
import {
  savedWorkflowsWorkbenchCopyFor,
  type SavedWorkflowsWorkbenchCopy,
} from "@/lib/i18n/ui-copy/saved-workflows-workbench";
import {
  getTool,
  getToolHref,
  toolCategories,
  type RegisteredTool,
  type ToolSlug,
} from "@/lib/tools/registry";
import {
  createSavedWorkflowStore,
  type SavedWorkflowStore,
} from "@/lib/workspace/saved-workflow-storage";
import {
  createSavedWorkflow,
  getCompatibleWorkflowTargets,
  getSavedWorkflowToolSlugs,
  getWorkflowStarterTools,
  parseSavedWorkflowArtifact,
  savedWorkflowMaximumBytes,
  savedWorkflowMaximumRecords,
  savedWorkflowMaximumSteps,
  savedWorkflowMinimumSteps,
  savedWorkflowNameMaximumCharacters,
  serializeSavedWorkflowArtifact,
  type SavedWorkflow,
} from "@/lib/workspace/saved-workflows";
import { WorkflowSyncPanel } from "./workflow-sync-panel";

function safeFileName(name: string) {
  const normalized = name
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 48);
  return `${normalized || "saved-workflow"}.workflow.json`;
}

function downloadText(text: string, fileName: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/json;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function copyName(name: string, suffix: string) {
  const ending = ` (${suffix})`;
  return `${name.slice(0, savedWorkflowNameMaximumCharacters - ending.length)}${ending}`;
}

export function SavedWorkflowsWorkbench({
  locale,
  storeFactory = createSavedWorkflowStore,
  createId = () => crypto.randomUUID(),
  now = () => Date.now(),
}: {
  locale: Locale;
  storeFactory?: () => Promise<SavedWorkflowStore>;
  createId?: () => string;
  now?: () => number;
}) {
  const copy = savedWorkflowsWorkbenchCopyFor(locale, {
    minimumSteps: savedWorkflowMinimumSteps,
    maximumSteps: savedWorkflowMaximumSteps,
    maximumRecords: savedWorkflowMaximumRecords,
  });
  const navigate = usePwaNavigation();
  const { startRun } = useSavedWorkflowRun();
  const importInputRef = React.useRef<HTMLInputElement>(null);
  const storeRef = React.useRef<SavedWorkflowStore | null>(null);
  const [ready, setReady] = React.useState(false);
  const [persistent, setPersistent] = React.useState(false);
  const [workflows, setWorkflows] = React.useState<SavedWorkflow[]>([]);
  const [name, setName] = React.useState("");
  const [toolSlugs, setToolSlugs] = React.useState<ToolSlug[]>([]);
  const [editing, setEditing] = React.useState<SavedWorkflow | null>(null);
  const [deleting, setDeleting] = React.useState<SavedWorkflow | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [localRevision, setLocalRevision] = React.useState(0);

  const refresh = React.useCallback(async () => {
    const store = storeRef.current;
    if (!store) return;
    setWorkflows(await store.listWorkflows());
  }, []);

  React.useEffect(() => {
    let active = true;
    let opened: SavedWorkflowStore | null = null;
    void storeFactory().then(async (store) => {
      opened = store;
      if (!active) {
        store.close();
        return;
      }
      storeRef.current = store;
      setPersistent(store.persistent);
      setWorkflows(await store.listWorkflows());
      setReady(true);
    });
    return () => {
      active = false;
      if (opened?.persistent) opened.close();
    };
  }, [storeFactory]);

  function resetBuilder() {
    setName("");
    setToolSlugs([]);
    setEditing(null);
    setError(null);
  }

  async function saveWorkflow() {
    const result = createSavedWorkflow(name, toolSlugs, {
      createId,
      id: editing?.id,
      createdAt: editing?.createdAt,
      now: now(),
    });
    if (!result.ok) {
      setError(copy.invalid);
      return;
    }
    const written = await storeRef.current?.writeWorkflow(result.value);
    if (!written?.ok) {
      setError(
        written?.reason === "limit" ? copy.storageLimit : copy.saveFailed,
      );
      return;
    }
    toast.success(editing ? copy.updated : copy.saved);
    resetBuilder();
    await refresh();
    setLocalRevision((revision) => revision + 1);
  }

  function editWorkflow(workflow: SavedWorkflow) {
    setEditing(workflow);
    setName(workflow.name);
    setToolSlugs(getSavedWorkflowToolSlugs(workflow));
    setError(null);
  }

  async function duplicateWorkflow(workflow: SavedWorkflow) {
    const result = createSavedWorkflow(
      copyName(workflow.name, copy.duplicateSuffix),
      getSavedWorkflowToolSlugs(workflow),
      { createId, now: now() },
    );
    if (!result.ok) return;
    const written = await storeRef.current?.writeWorkflow(result.value);
    if (!written?.ok) {
      setError(
        written?.reason === "limit" ? copy.storageLimit : copy.saveFailed,
      );
      return;
    }
    toast.success(copy.duplicated);
    await refresh();
    setLocalRevision((revision) => revision + 1);
  }

  async function deleteWorkflow() {
    if (!deleting) return;
    await storeRef.current?.removeWorkflow(deleting.id);
    if (editing?.id === deleting.id) resetBuilder();
    setDeleting(null);
    toast.success(copy.deleted);
    await refresh();
    setLocalRevision((revision) => revision + 1);
  }

  async function importWorkflow(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || file.size > savedWorkflowMaximumBytes) {
      setError(copy.importFailed);
      return;
    }
    const result = parseSavedWorkflowArtifact(await file.text(), {
      createId,
      now: now(),
    });
    if (!result.ok) {
      setError(copy.importFailed);
      return;
    }
    const written = await storeRef.current?.writeWorkflow(result.value);
    if (!written?.ok) {
      setError(
        written?.reason === "limit" ? copy.storageLimit : copy.importFailed,
      );
      return;
    }
    setError(null);
    toast.success(copy.imported);
    await refresh();
    setLocalRevision((revision) => revision + 1);
  }

  function startWorkflow(workflow: SavedWorkflow) {
    const launchHash = startRun(workflow);
    if (!launchHash) {
      setError(copy.startFailed);
      return;
    }
    const firstSlug = getSavedWorkflowToolSlugs(workflow)[0]!;
    navigate(`${getToolHref(locale, firstSlug)}${launchHash}` as Route);
  }

  const lastSlug = toolSlugs.at(-1);
  const nextTools = lastSlug ? getCompatibleWorkflowTargets(lastSlug) : [];
  const canAdd = toolSlugs.length < savedWorkflowMaximumSteps;

  return (
    <div className="mx-auto min-h-[calc(100svh-3rem)] max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
      <OfflineLink
        href={`/${locale}` as Route}
        className="text-muted-foreground hover:text-foreground inline-flex min-h-9 items-center gap-2 text-xs"
      >
        <ArrowRight className="size-3.5 rotate-180" />
        {copy.back}
      </OfflineLink>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {copy.title}
          </h1>
          <Badge variant="local">
            {persistent ? copy.local : copy.session}
          </Badge>
        </div>
        <p className="text-muted-foreground mt-2 max-w-3xl text-sm leading-6">
          {copy.description}
        </p>
        <p className="mt-3 flex max-w-3xl items-start gap-2 text-xs leading-5 text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          {copy.privacy}
        </p>
      </header>

      <WorkflowSyncPanel
        locale={locale}
        workflowStore={ready && persistent ? storeRef.current : null}
        localRevision={localRevision}
        onWorkflowsChanged={refresh}
      />

      <div className="mt-7 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
        <Card className="min-w-0 self-start">
          <CardHeader>
            <CardTitle>
              {editing ? copy.editTitle : copy.builderTitle}
            </CardTitle>
            <CardDescription>{copy.builderDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="grid gap-1.5 text-xs font-semibold">
              {copy.name}
              <Input
                value={name}
                maxLength={savedWorkflowNameMaximumCharacters}
                placeholder={copy.namePlaceholder}
                aria-label={copy.name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError(null);
                }}
              />
            </label>

            {toolSlugs.length === 0 ? (
              <ToolPicker
                copy={copy}
                label={copy.chooseFirst}
                locale={locale}
                tools={getWorkflowStarterTools()}
                onSelect={(slug) => {
                  setToolSlugs([slug]);
                  setError(null);
                }}
              />
            ) : (
              <ol className="space-y-2" aria-label={copy.builderTitle}>
                {toolSlugs.map((slug, index) => {
                  const tool = getTool(slug)!;
                  return (
                    <li key={`${slug}:${index}`} className="relative">
                      {index > 0 ? (
                        <div className="text-muted-foreground flex h-5 items-center gap-2 pl-5 text-[10px]">
                          <span className="bg-border h-full w-px" />
                          {copy.connection}
                        </div>
                      ) : null}
                      <div className="bg-muted/30 flex min-w-0 items-center gap-3 rounded-md border p-3">
                        <span className="bg-background flex size-8 shrink-0 items-center justify-center rounded-md border">
                          <ToolIcon icon={tool.icon} className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-muted-foreground block text-[10px] font-semibold tracking-wide uppercase">
                            {copy.step(index + 1)}
                          </span>
                          <span className="block truncate text-sm font-medium">
                            {tool.name[locale]}
                          </span>
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={copy.removeFrom(index + 1)}
                          onClick={() => {
                            setToolSlugs((current) => current.slice(0, index));
                            setError(null);
                          }}
                        >
                          <X />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {toolSlugs.length > 0 && canAdd && nextTools.length > 0 ? (
              <ToolPicker
                copy={copy}
                label={copy.chooseNext}
                locale={locale}
                tools={nextTools}
                onSelect={(slug) => {
                  setToolSlugs((current) => [...current, slug]);
                  setError(null);
                }}
              />
            ) : toolSlugs.length > 0 ? (
              <p className="text-muted-foreground text-xs">
                {canAdd ? copy.terminal : copy.limitReached}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!ready || !name.trim() || toolSlugs.length < 2}
                onClick={() => void saveWorkflow()}
              >
                {editing ? <Check /> : <Plus />}
                {editing ? copy.update : copy.save}
              </Button>
              {editing || toolSlugs.length || name ? (
                <Button variant="ghost" onClick={resetBuilder}>
                  <RotateCcw />
                  {copy.cancelEdit}
                </Button>
              ) : null}
            </div>
            {error ? (
              <p className="text-destructive text-xs" role="alert">
                {error}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>{copy.libraryTitle}</CardTitle>
                <CardDescription>{copy.libraryDescription}</CardDescription>
              </div>
              <div>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  aria-label={copy.import}
                  onChange={(event) => void importWorkflow(event)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!ready}
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload />
                  {copy.import}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!ready ? (
              <p
                className="text-muted-foreground py-12 text-center text-sm"
                role="status"
              >
                {copy.loading}
              </p>
            ) : workflows.length === 0 ? (
              <div className="text-muted-foreground flex min-h-60 flex-col items-center justify-center gap-3 text-center text-sm">
                <Workflow className="size-8" />
                {copy.empty}
              </div>
            ) : (
              <ul className="space-y-3" aria-label={copy.libraryTitle}>
                {workflows.map((workflow) => {
                  const slugs = getSavedWorkflowToolSlugs(workflow);
                  return (
                    <li
                      key={workflow.id}
                      className="min-w-0 rounded-md border p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h2
                            className="truncate text-sm font-semibold"
                            title={workflow.name}
                          >
                            {workflow.name}
                          </h2>
                          <div className="mt-1 flex flex-wrap gap-2">
                            <Badge variant="outline">
                              {copy.steps(slugs.length)}
                            </Badge>
                            <span className="text-muted-foreground text-[10px]">
                              {copy.updatedAt}{" "}
                              {new Intl.DateTimeFormat(
                                locale === "zh" ? "zh-CN" : "en",
                                { dateStyle: "medium", timeStyle: "short" },
                              ).format(workflow.updatedAt)}
                            </span>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => startWorkflow(workflow)}
                        >
                          <Play />
                          {copy.open}
                        </Button>
                      </div>
                      <div
                        className="mt-4 flex min-w-0 flex-wrap items-center gap-2"
                        aria-label={workflow.name}
                      >
                        {slugs.map((slug, index) => {
                          const tool = getTool(slug)!;
                          return (
                            <React.Fragment key={`${workflow.id}:${index}`}>
                              {index > 0 ? (
                                <ArrowRight className="text-muted-foreground size-3 shrink-0" />
                              ) : null}
                              <span className="bg-muted/40 flex max-w-full items-center gap-1.5 rounded px-2 py-1 text-xs">
                                <ToolIcon
                                  icon={tool.icon}
                                  className="size-3 shrink-0"
                                />
                                <span className="truncate">
                                  {tool.name[locale]}
                                </span>
                              </span>
                            </React.Fragment>
                          );
                        })}
                      </div>
                      <div className="mt-4 flex flex-wrap gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => editWorkflow(workflow)}
                        >
                          <Pencil />
                          {copy.edit}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void duplicateWorkflow(workflow)}
                        >
                          <Copy />
                          {copy.duplicate}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            downloadText(
                              serializeSavedWorkflowArtifact(workflow),
                              safeFileName(workflow.name),
                            );
                            toast.success(copy.exported);
                          }}
                        >
                          <Download />
                          {copy.export}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleting(workflow)}
                        >
                          <Trash2 />
                          {copy.delete}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent closeLabel={copy.dialogClose} className="p-5">
          <DialogTitle>{copy.deleteTitle}</DialogTitle>
          <DialogDescription>{copy.deleteDescription}</DialogDescription>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">{copy.close}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void deleteWorkflow()}>
              <Trash2 />
              {copy.confirmDelete}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ToolPicker({
  copy,
  label,
  locale,
  onSelect,
  tools,
}: {
  copy: SavedWorkflowsWorkbenchCopy;
  label: string;
  locale: Locale;
  onSelect(slug: ToolSlug): void;
  tools: readonly RegisteredTool[];
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          className="w-full justify-between"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={label}
        >
          <span className="flex items-center gap-2">
            <Plus className="size-4" />
            {label}
          </span>
          <ChevronsUpDown className="text-muted-foreground size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(30rem,calc(100vw-2rem))] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder={copy.searchTools} />
          <CommandList>
            <CommandEmpty>{copy.noTools}</CommandEmpty>
            {Object.entries(toolCategories).map(([category, definition]) => {
              const categoryTools = tools.filter(
                (tool) => tool.category === category,
              );
              if (!categoryTools.length) return null;
              return (
                <CommandGroup key={category} heading={definition.name[locale]}>
                  {categoryTools.map((tool) => (
                    <CommandItem
                      key={tool.slug}
                      value={`${tool.name[locale]} ${tool.name[locale === "zh" ? "en" : "zh"]} ${tool.slug} ${tool.keywords[locale].join(" ")}`}
                      onSelect={() => {
                        onSelect(tool.slug);
                        setOpen(false);
                      }}
                    >
                      <ToolIcon icon={tool.icon} className="size-4 shrink-0" />
                      <span className="truncate">{tool.name[locale]}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
