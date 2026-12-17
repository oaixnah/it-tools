import { describe, expect, it } from "vitest";

import { isLocale, locales } from "./config";
import { localizedCopy } from "./copy";
import { getDictionary, type Dictionary } from "./dictionaries";
import { languageBadgeCopy, type CoreDictionary } from "./dictionaries/core";
import type { PwaDictionary } from "./dictionaries/pwa";
import type { ToolsDictionary } from "./dictionaries/tools";
import {
  historyActionDictionaries,
  type WorkspaceDictionary,
} from "./dictionaries/workspace";
import type { WorkflowsDictionary } from "./dictionaries/workflows";

type AssertExactKeys<T, K extends PropertyKey> = [Exclude<keyof T, K>] extends [
  never,
]
  ? [Exclude<K, keyof T>] extends [never]
    ? true
    : never
  : never;

type ExpectedDictionaryKeys =
  | "metadata"
  | "navigation"
  | "header"
  | "search"
  | "home"
  | "layout"
  | "pwa"
  | "formats"
  | "jsonFormatter"
  | "yamlFormatter"
  | "xmlFormatter"
  | "tomlFormatter"
  | "iniFormatter"
  | "propertiesFormatter"
  | "csvViewer"
  | "tsvViewer"
  | "dataDiff"
  | "fileBatchWorkbench"
  | "workspace"
  | "history"
  | "workflows";

type ExactKeyAssertions = {
  dictionary: AssertExactKeys<Dictionary, ExpectedDictionaryKeys>;
  core: AssertExactKeys<
    CoreDictionary,
    "metadata" | "navigation" | "header" | "search" | "home" | "layout"
  >;
  layout: AssertExactKeys<Dictionary["layout"], "toolShell" | "notFound">;
  toolShell: AssertExactKeys<
    Dictionary["layout"]["toolShell"],
    "moreActions" | "relatedTools"
  >;
  notFound: AssertExactKeys<
    Dictionary["layout"]["notFound"],
    "title" | "description" | "home"
  >;
  pwaModule: AssertExactKeys<PwaDictionary, "pwa">;
  pwa: AssertExactKeys<
    Dictionary["pwa"],
    | "offline"
    | "offlineDescription"
    | "backOnline"
    | "updateAvailable"
    | "updateAction"
    | "manifest"
    | "offlinePage"
    | "offlineShell"
  >;
  manifest: AssertExactKeys<
    Dictionary["pwa"]["manifest"],
    "name" | "shortName" | "description" | "lang"
  >;
  offlinePage: AssertExactKeys<
    Dictionary["pwa"]["offlinePage"],
    "title" | "description" | "homeLabel"
  >;
  offlineShell: AssertExactKeys<
    Dictionary["pwa"]["offlineShell"],
    "loading" | "unavailable"
  >;
  offlineShellState: AssertExactKeys<
    Dictionary["pwa"]["offlineShell"]["loading"],
    "title" | "description"
  >;
  toolsModule: AssertExactKeys<
    ToolsDictionary,
    | "formats"
    | "jsonFormatter"
    | "yamlFormatter"
    | "xmlFormatter"
    | "tomlFormatter"
    | "iniFormatter"
    | "propertiesFormatter"
    | "csvViewer"
    | "tsvViewer"
    | "dataDiff"
    | "fileBatchWorkbench"
  >;
  fileBatchWorkbench: AssertExactKeys<
    Dictionary["fileBatchWorkbench"],
    | "chooseButton"
    | "replace"
    | "selected"
    | "concurrency"
    | "remove"
    | "cancel"
    | "clear"
    | "progress"
    | "summary"
    | "statuses"
    | "copyManifest"
    | "downloadManifest"
  >;
  fileBatchStatuses: AssertExactKeys<
    Dictionary["fileBatchWorkbench"]["statuses"],
    "queued" | "running" | "succeeded" | "failed" | "cancelled"
  >;
  workspaceModule: AssertExactKeys<
    WorkspaceDictionary,
    "workspace" | "history"
  >;
  workflowsModule: AssertExactKeys<WorkflowsDictionary, "workflows">;
  workflows: AssertExactKeys<Dictionary["workflows"], "run">;
  workflowRun: AssertExactKeys<
    Dictionary["workflows"]["run"],
    | "region"
    | "step"
    | "remaining"
    | "next"
    | "paused"
    | "returnTo"
    | "sendTo"
    | "finish"
    | "finished"
    | "cancel"
    | "generate"
  >;
  languageBadge: AssertExactKeys<typeof languageBadgeCopy, "zh" | "en">;
};

const exactKeyAssertions: ExactKeyAssertions = {
  dictionary: true,
  core: true,
  layout: true,
  toolShell: true,
  notFound: true,
  pwaModule: true,
  pwa: true,
  manifest: true,
  offlinePage: true,
  offlineShell: true,
  offlineShellState: true,
  toolsModule: true,
  fileBatchWorkbench: true,
  fileBatchStatuses: true,
  workspaceModule: true,
  workflowsModule: true,
  workflows: true,
  workflowRun: true,
  languageBadge: true,
};

function collectLeafKeys(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      collectLeafKeys(item, `${prefix}[${index}]`),
    );
  }
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      collectLeafKeys(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [];
}

describe("i18n dictionaries", () => {
  it("keeps every dictionary and bundle key complete at compile time", () => {
    expect(
      Object.values(exactKeyAssertions).every((value) => value === true),
    ).toBe(true);
  });

  it.each(locales)("provides complete core copy for %s", (locale) => {
    const dictionary = getDictionary(locale);

    expect(dictionary.metadata.title).not.toBe("");
    expect(dictionary.home.toolCountLabel).not.toBe("");
    expect(dictionary.navigation.collapseSidebar).not.toBe("");
    expect(dictionary.navigation.expandSidebar).not.toBe("");
    expect(dictionary.pwa.offline).not.toBe("");
    expect(dictionary.pwa.updateAction).not.toBe("");
    expect(dictionary.pwa.manifest.name).not.toBe("");
    expect(dictionary.pwa.manifest.shortName).not.toBe("");
    expect(dictionary.pwa.manifest.description).not.toBe("");
    expect(dictionary.pwa.manifest.lang).not.toBe("");
    expect(dictionary.pwa.offlinePage.title).not.toBe("");
    expect(dictionary.pwa.offlinePage.description).not.toBe("");
    expect(dictionary.pwa.offlinePage.homeLabel).not.toBe("");
    expect(dictionary.pwa.offlineShell.loading.title).not.toBe("");
    expect(dictionary.pwa.offlineShell.loading.description).not.toBe("");
    expect(dictionary.pwa.offlineShell.unavailable.title).not.toBe("");
    expect(dictionary.pwa.offlineShell.unavailable.description).not.toBe("");
    expect(dictionary.layout.toolShell.moreActions).not.toBe("");
    expect(dictionary.layout.toolShell.relatedTools).not.toBe("");
    expect(dictionary.layout.notFound.title).not.toBe("");
    expect(dictionary.layout.notFound.description).not.toBe("");
    expect(dictionary.layout.notFound.home).not.toBe("");
    expect(dictionary.jsonFormatter.format).not.toBe("");
    expect(dictionary.jsonFormatter.example).not.toBe("");
    expect(dictionary.jsonFormatter.queryLabel).not.toBe("");
    expect(dictionary.jsonFormatter.treeView).not.toBe("");
    expect(dictionary.yamlFormatter.validate).not.toBe("");
    expect(dictionary.xmlFormatter.convert).not.toBe("");
    expect(dictionary.tomlFormatter.inputPlaceholder).not.toBe("");
    expect(dictionary.iniFormatter.validate).not.toBe("");
    expect(dictionary.propertiesFormatter.inputPlaceholder).not.toBe("");
    expect(dictionary.propertiesFormatter.example).not.toBe("");
    expect(dictionary.csvViewer.preview).not.toBe("");
    expect(dictionary.csvViewer.characters).not.toBe("");
    expect(dictionary.tsvViewer.exportFormat).not.toBe("");
    expect(dictionary.dataDiff.normalizationNotice).not.toBe("");
    expect(dictionary.dataDiff.invalidPatchError).not.toBe("");
    expect(dictionary.fileBatchWorkbench.chooseButton).not.toBe("");
    expect(dictionary.fileBatchWorkbench.selected).toContain("{count}");
    expect(dictionary.fileBatchWorkbench.selected).toContain("{bytes}");
    expect(dictionary.fileBatchWorkbench.concurrency).toContain("{count}");
    expect(dictionary.fileBatchWorkbench.remove).toContain("{name}");
    expect(dictionary.fileBatchWorkbench.summary).toContain("{succeeded}");
    expect(dictionary.fileBatchWorkbench.summary).toContain("{failed}");
    expect(dictionary.fileBatchWorkbench.summary).toContain("{cancelled}");
    expect(dictionary.fileBatchWorkbench.copyManifest).not.toBe("");
    expect(dictionary.fileBatchWorkbench.downloadManifest).not.toBe("");
    for (const [status, label] of Object.entries(
      dictionary.fileBatchWorkbench.statuses,
    )) {
      expect(label, status).not.toBe("");
    }
    expect(dictionary.workspace.title).not.toBe("");
    expect(dictionary.history.title).not.toBe("");
    expect(dictionary.workflows.run.region).not.toBe("");
    expect(dictionary.workflows.run.step).toContain("{current}");
    expect(dictionary.workflows.run.step).toContain("{total}");
    expect(dictionary.workflows.run.remaining).toContain("{count}");
    expect(dictionary.workflows.run.returnTo).toContain("{name}");
    expect(dictionary.workflows.run.sendTo).toContain("{name}");
    expect(Object.keys(dictionary.formats)).toHaveLength(8);
  });

  it("provides the same complete dictionary key tree for every locale", () => {
    const expected = collectLeafKeys(getDictionary("zh")).sort();

    expect(expected.length).toBeGreaterThan(0);
    for (const locale of locales) {
      expect(collectLeafKeys(getDictionary(locale)).sort()).toEqual(expected);
    }
  });

  it("keeps language badge copy keyed by target locale", () => {
    expect(localizedCopy("zh", languageBadgeCopy)).toBe("中");
    expect(localizedCopy("en", languageBadgeCopy)).toBe("EN");
  });

  it("keeps history action labels aligned across locales", () => {
    const zh = historyActionDictionaries.zh;
    const en = historyActionDictionaries.en;

    expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort());
    for (const locale of locales) {
      for (const [action, label] of Object.entries(
        historyActionDictionaries[locale],
      )) {
        expect(label.trim(), `${locale}:${action}`).not.toBe("");
      }
    }
    expect(zh.format).toBe("格式化");
    expect(en.format).toBe("Format");
  });

  it("recognizes only supported locales", () => {
    expect(isLocale("zh")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });

  it("rejects unsupported dictionary keys", () => {
    expect(() => getDictionary("fr" as "en")).toThrow("Unsupported locale");
  });
});
