import type { Locale } from "./config";
import { isLocale } from "./config";
import { localizedCopy } from "./copy";
import { coreDictionaries, type CoreDictionary } from "./dictionaries/core";
import { pwaDictionaries, type PwaDictionary } from "./dictionaries/pwa";
import { toolsDictionaries, type ToolsDictionary } from "./dictionaries/tools";
import {
  workspaceDictionaries,
  type WorkspaceDictionary,
} from "./dictionaries/workspace";
import {
  workflowsDictionaries,
  type WorkflowsDictionary,
} from "./dictionaries/workflows";

export type {
  DataDiffDictionary,
  DataFormatterDictionary,
  DelimitedDataDictionary,
  JsonExplorerDictionary,
} from "./dictionaries/tools";

export interface Dictionary
  extends
    CoreDictionary,
    PwaDictionary,
    ToolsDictionary,
    WorkspaceDictionary,
    WorkflowsDictionary {}

const zh: Dictionary = {
  ...localizedCopy("zh", coreDictionaries),
  ...localizedCopy("zh", pwaDictionaries),
  ...localizedCopy("zh", toolsDictionaries),
  ...localizedCopy("zh", workspaceDictionaries),
  ...localizedCopy("zh", workflowsDictionaries),
};

const en: Dictionary = {
  ...localizedCopy("en", coreDictionaries),
  ...localizedCopy("en", pwaDictionaries),
  ...localizedCopy("en", toolsDictionaries),
  ...localizedCopy("en", workspaceDictionaries),
  ...localizedCopy("en", workflowsDictionaries),
};

const dictionaries: Record<Locale, Dictionary> = { zh, en };

export function getDictionary(locale: Locale): Dictionary {
  if (!isLocale(locale)) {
    throw new Error(`Unsupported locale: ${locale}`);
  }

  return localizedCopy(locale, dictionaries);
}
