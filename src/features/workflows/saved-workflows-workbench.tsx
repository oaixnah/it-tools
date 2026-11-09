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

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    title: zh ? "已保存工作流" : "Saved workflows",
    description: zh
      ? "在本地保存兼容工具的处理顺序；符合权益时可主动开启端到端加密同步。不会保存或自动运行任何工具内容。"
      : "Save an ordered path through compatible tools locally, with optional end-to-end encrypted sync when eligible. Tool content is never saved or run automatically.",
    back: zh ? "返回首页" : "Back to home",
    local: zh ? "本地优先" : "Local-first",
    session: zh ? "仅当前会话" : "Current session only",
    privacy: zh
      ? "工作流只包含名称、工具标识和端口连接。输入、结果、文件、密钥、草稿、预设和历史不会被读取或写入工作流。"
      : "A workflow contains only its name, tool identifiers, and port connections. Inputs, results, files, keys, drafts, presets, and history are never read or written into it.",
    builderTitle: zh ? "创建线性工作流" : "Create a linear workflow",
    editTitle: zh ? "编辑工作流" : "Edit workflow",
    builderDescription: zh
      ? `选择 ${savedWorkflowMinimumSteps}–${savedWorkflowMaximumSteps} 个工具；每一步必须能把主文本输出发送给下一步。`
      : `Choose ${savedWorkflowMinimumSteps}–${savedWorkflowMaximumSteps} tools. Each step must send its primary text output to the next step.`,
    name: zh ? "工作流名称" : "Workflow name",
    namePlaceholder: zh
      ? "例如：JSON 清理并转 YAML"
      : "For example: Clean JSON and convert to YAML",
    chooseFirst: zh ? "选择第一个工具" : "Choose the first tool",
    chooseNext: zh ? "添加下一步" : "Add the next step",
    searchTools: zh ? "搜索可用工具…" : "Search available tools…",
    noTools: zh ? "没有兼容工具。" : "No compatible tools found.",
    step: (index: number) => (zh ? `第 ${index} 步` : `Step ${index}`),
    removeFrom: (index: number) =>
      zh
        ? `移除第 ${index} 步及其后步骤`
        : `Remove step ${index} and later steps`,
    terminal: zh
      ? "此工具没有可继续的主文本输出。"
      : "This tool has no primary text output to continue from.",
    limitReached: zh
      ? "已达到 8 步上限。"
      : "The 8-step limit has been reached.",
    save: zh ? "保存工作流" : "Save workflow",
    update: zh ? "更新工作流" : "Update workflow",
    cancelEdit: zh ? "取消编辑" : "Cancel editing",
    saved: zh ? "工作流已保存" : "Workflow saved",
    updated: zh ? "工作流已更新" : "Workflow updated",
    saveFailed: zh ? "无法保存工作流。" : "The workflow could not be saved.",
    invalid: zh
      ? "请填写名称并选择兼容的步骤。"
      : "Enter a name and choose compatible steps.",
    storageLimit: zh
      ? `此设备最多保存 ${savedWorkflowMaximumRecords} 个工作流。`
      : `This device can store up to ${savedWorkflowMaximumRecords} workflows.`,
    libraryTitle: zh ? "你的工作流" : "Your workflows",
    libraryDescription: zh
      ? "按最近更新排序；打开后从第一步开始，后续步骤仍由你确认并手动流转。"
      : "Sorted by latest update. Opening starts at step one; you still confirm and send every later handoff manually.",
    empty: zh ? "还没有保存工作流。" : "No workflows saved yet.",
    open: zh ? "开始工作流" : "Start workflow",
    startFailed: zh
      ? "无法开始该工作流。"
      : "The workflow could not be started.",
    edit: zh ? "编辑" : "Edit",
    duplicate: zh ? "复制" : "Duplicate",
    duplicateSuffix: zh ? "副本" : "copy",
    duplicated: zh ? "已复制工作流" : "Workflow duplicated",
    export: zh ? "导出 JSON" : "Export JSON",
    exported: zh ? "已导出工作流" : "Workflow exported",
    import: zh ? "导入 JSON" : "Import JSON",
    imported: zh ? "已导入工作流" : "Workflow imported",
    importFailed: zh
      ? "无法导入：文件必须是当前版本、连接兼容且不包含额外字段。"
      : "Import failed. The file must use the current version, compatible connections, and no extra fields.",
    delete: zh ? "删除" : "Delete",
    deleteTitle: zh ? "删除这个工作流？" : "Delete this workflow?",
    deleteDescription: zh
      ? "这只会删除本地保存的工具顺序，不会影响工具数据。"
      : "This removes only the locally saved tool order and does not affect tool data.",
    deleted: zh ? "工作流已删除" : "Workflow deleted",
    close: zh ? "取消" : "Cancel",
    dialogClose: zh ? "关闭" : "Close",
    confirmDelete: zh ? "确认删除" : "Delete workflow",
    steps: (count: number) => (zh ? `${count} 步` : `${count} steps`),
    updatedAt: zh ? "更新于" : "Updated",
    loading: zh ? "正在读取本地工作流…" : "Loading local workflows…",
    connection: zh ? "兼容文本连接" : "Compatible text connection",
  };
}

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
  const copy = copyFor(locale);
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
  copy: ReturnType<typeof copyFor>;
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
