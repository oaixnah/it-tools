"use client";

import {
  ArrowRight,
  BriefcaseBusiness,
  ChevronDown,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n/config";
import {
  toolCategories,
  type RegisteredTool,
  type ToolSlug,
} from "@/lib/tools/registry";
import type {
  WorkspaceDraft,
  WorkspacePreset,
} from "@/lib/workspace/workspace-data-storage";
import { cn } from "@/lib/utils";
import type { WorkspaceCopy } from "./copy";
import type { RegisteredFileField, ToolWorkspaceAdapter } from "./types";

interface WorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  copy: WorkspaceCopy;
  locale: Locale;
  persistenceEnabled: boolean;
  activeTab: "continue" | "draft" | "preset";
  onActiveTabChange: (tab: "continue" | "draft" | "preset") => void;
  ready: boolean;
  hasPrimaryInput: boolean;
  draftEnabled: boolean;
  persistent: boolean;
  onDraftToggle: () => void;
  draft: WorkspaceDraft | undefined;
  onDeleteDraft: () => void;
  hasPresetAdapter: boolean;
  presetName: string;
  onPresetNameChange: (value: string) => void;
  onSavePreset: () => void;
  presets: WorkspacePreset[];
  adapter: ToolWorkspaceAdapter;
  onRemovePreset: (id: string) => void;
  outputIsFile: boolean;
  hasTransferOutput: boolean;
  primaryFileOutput: RegisteredFileField | undefined;
  targetQuery: string;
  onTargetQueryChange: (value: string) => void;
  filteredTargets: RegisteredTool[];
  recommendedTargets: RegisteredTool[];
  recentTargets: RegisteredTool[];
  compatibleTargets: RegisteredTool[];
  allTargetsOpen: boolean;
  onAllTargetsToggle: () => void;
  onSendTo: (target: ToolSlug) => void;
}

export function WorkspaceDialog({
  open,
  onOpenChange,
  copy,
  locale,
  persistenceEnabled,
  activeTab,
  onActiveTabChange,
  ready,
  hasPrimaryInput,
  draftEnabled,
  persistent,
  onDraftToggle,
  draft,
  onDeleteDraft,
  hasPresetAdapter,
  presetName,
  onPresetNameChange,
  onSavePreset,
  presets,
  adapter,
  onRemovePreset,
  outputIsFile,
  hasTransferOutput,
  primaryFileOutput,
  targetQuery,
  onTargetQueryChange,
  filteredTargets,
  recommendedTargets,
  recentTargets,
  compatibleTargets,
  allTargetsOpen,
  onAllTargetsToggle,
  onSendTo,
}: WorkspaceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        closeLabel={copy.close}
        className="max-h-[min(42rem,90svh)] overflow-y-auto p-5 sm:max-w-xl"
      >
        <DialogTitle className="flex items-center gap-2">
          <BriefcaseBusiness className="size-4" />
          {copy.title}
        </DialogTitle>
        <DialogDescription>
          {persistenceEnabled ? copy.description : copy.transferDescription}
        </DialogDescription>

        <div
          className="mt-4 grid grid-cols-3 rounded-md border p-1"
          role="tablist"
          aria-label={copy.title}
        >
          <Button
            role="tab"
            aria-selected={activeTab === "continue"}
            variant={activeTab === "continue" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => onActiveTabChange("continue")}
          >
            {copy.continueTab}
          </Button>
          {persistenceEnabled ? (
            <>
              <Button
                role="tab"
                aria-selected={activeTab === "draft"}
                variant={activeTab === "draft" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => onActiveTabChange("draft")}
              >
                {copy.draftTab}
              </Button>
              <Button
                role="tab"
                aria-selected={activeTab === "preset"}
                variant={activeTab === "preset" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => onActiveTabChange("preset")}
              >
                {copy.presetTab}
              </Button>
            </>
          ) : null}
        </div>

        {persistenceEnabled && activeTab === "draft" ? (
          <section className="mt-3 rounded-md border p-3" role="tabpanel">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium">{copy.draft}</h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  {draftEnabled ? copy.draftOn : copy.draftOff} ·{" "}
                  {persistent ? copy.local : copy.session}
                </p>
              </div>
              <Button
                size="sm"
                variant={draftEnabled ? "outline" : "default"}
                disabled={!ready || !hasPrimaryInput}
                onClick={onDraftToggle}
              >
                {draftEnabled ? copy.disableDraft : copy.enableDraft}
              </Button>
            </div>
            {draft ? (
              <Button
                className="mt-3"
                size="sm"
                variant="ghost"
                onClick={onDeleteDraft}
              >
                <Trash2 />
                {copy.deleteDraft}
              </Button>
            ) : null}
          </section>
        ) : null}

        {persistenceEnabled && activeTab === "preset" ? (
          <section className="mt-3 rounded-md border p-3" role="tabpanel">
            <h3 className="text-sm font-medium">{copy.preset}</h3>
            {hasPresetAdapter ? (
              <>
                <div className="mt-3 flex gap-2">
                  <Input
                    value={presetName}
                    maxLength={60}
                    placeholder={copy.presetName}
                    onChange={(event) => onPresetNameChange(event.target.value)}
                  />
                  <Button
                    size="sm"
                    disabled={!presetName.trim()}
                    onClick={onSavePreset}
                  >
                    <Save />
                    {copy.savePreset}
                  </Button>
                </div>
                <ul className="mt-3 space-y-2">
                  {presets.map((preset) => (
                    <li
                      key={preset.id}
                      className="bg-muted/40 flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs"
                    >
                      <span className="truncate">{preset.name}</span>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (!adapter.applyPreset(preset))
                              toast.error(copy.incompatible);
                          }}
                        >
                          {copy.applyPreset}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7"
                          aria-label={copy.removePreset}
                          onClick={() => onRemovePreset(preset.id)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-muted-foreground mt-2 text-xs">
                {copy.noPreset}
              </p>
            )}
          </section>
        ) : null}

        {activeTab === "continue" ? (
          <section className="mt-3 rounded-md border p-3" role="tabpanel">
            <h3 className="text-sm font-medium">
              {outputIsFile ? copy.sendFile : copy.send}
            </h3>
            {!hasTransferOutput ? (
              <p className="text-muted-foreground mt-2 text-xs">
                {copy.noOutput}
              </p>
            ) : null}
            {primaryFileOutput?.value ? (
              <div className="bg-muted/40 mt-3 rounded-md border px-3 py-2">
                <p className="text-muted-foreground text-[10px] font-semibold tracking-wide uppercase">
                  {copy.fileSummary}
                </p>
                <p className="mt-1 truncate font-mono text-xs">
                  {primaryFileOutput.value.fileName}
                </p>
                <p className="text-muted-foreground mt-1 text-[11px]">
                  {primaryFileOutput.value.mediaType} ·{" "}
                  {primaryFileOutput.value.blob.size.toLocaleString(
                    locale === "zh" ? "zh-CN" : "en",
                  )}{" "}
                  bytes · {copy.fileMemory}
                </p>
              </div>
            ) : null}
            <div className="relative mt-3">
              <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-3.5" />
              <Input
                value={targetQuery}
                onChange={(event) => onTargetQueryChange(event.target.value)}
                placeholder={copy.searchTarget}
                aria-label={copy.searchTarget}
                className="pl-8"
              />
            </div>

            {targetQuery.trim() ? (
              filteredTargets.length > 0 ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {filteredTargets.map((target) => (
                    <Button
                      key={target.slug}
                      variant="outline"
                      size="sm"
                      disabled={!hasTransferOutput}
                      className="justify-between"
                      onClick={() => onSendTo(target.slug)}
                    >
                      <span className="truncate">{target.name[locale]}</span>
                      <ArrowRight />
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground mt-3 text-xs">
                  {copy.noTargets}
                </p>
              )
            ) : (
              <>
                {recommendedTargets.length > 0 ? (
                  <div className="mt-3">
                    <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-wide uppercase">
                      {copy.recommended}
                    </h4>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {recommendedTargets.map((target) => (
                        <Button
                          key={target.slug}
                          variant="outline"
                          size="sm"
                          disabled={!hasTransferOutput}
                          className="justify-between"
                          onClick={() => onSendTo(target.slug)}
                        >
                          <span className="truncate">
                            {target.name[locale]}
                          </span>
                          <ArrowRight />
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {recentTargets.length > 0 ? (
                  <div className="mt-4">
                    <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-wide uppercase">
                      {copy.recent}
                    </h4>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {recentTargets.map((target) => (
                        <Button
                          key={target.slug}
                          variant="outline"
                          size="sm"
                          disabled={!hasTransferOutput}
                          className="justify-between"
                          onClick={() => onSendTo(target.slug)}
                        >
                          <span className="truncate">
                            {target.name[locale]}
                          </span>
                          <ArrowRight />
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 rounded-md border">
                  <button
                    type="button"
                    className="hover:bg-accent/50 flex w-full items-center gap-2 px-2.5 py-2 text-left text-xs font-medium"
                    aria-expanded={allTargetsOpen}
                    onClick={onAllTargetsToggle}
                  >
                    <ChevronDown
                      className={cn(
                        "size-3.5 -rotate-90 transition-transform",
                        allTargetsOpen && "rotate-0",
                      )}
                    />
                    <span className="flex-1">{copy.allTargets}</span>
                    <span className="text-muted-foreground font-mono text-[10px]">
                      {compatibleTargets.length}
                    </span>
                  </button>
                  {allTargetsOpen ? (
                    <div className="space-y-4 border-t p-2.5">
                      {Object.entries(toolCategories).map(
                        ([category, definition]) => {
                          const targets = compatibleTargets.filter(
                            (candidate) => candidate.category === category,
                          );
                          if (targets.length === 0) return null;
                          return (
                            <div key={category}>
                              <h4 className="text-muted-foreground mb-2 text-[10px] font-semibold tracking-wide uppercase">
                                {definition.name[locale]}
                              </h4>
                              <div className="grid gap-2 sm:grid-cols-2">
                                {targets.map((target) => (
                                  <Button
                                    key={target.slug}
                                    variant="outline"
                                    size="sm"
                                    disabled={!hasTransferOutput}
                                    className="justify-between"
                                    onClick={() => onSendTo(target.slug)}
                                  >
                                    <span className="truncate">
                                      {target.name[locale]}
                                    </span>
                                    <ArrowRight />
                                  </Button>
                                ))}
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  ) : null}
                </div>
              </>
            )}
          </section>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
