import { describe, expect, it } from "vitest";

import { isLocale, locales } from "./config";
import { getDictionary } from "./dictionaries";

describe("i18n dictionaries", () => {
  it.each(locales)("provides complete core copy for %s", (locale) => {
    const dictionary = getDictionary(locale);

    expect(dictionary.metadata.title).not.toBe("");
    expect(dictionary.home.toolCountLabel).not.toBe("");
    expect(dictionary.navigation.collapseSidebar).not.toBe("");
    expect(dictionary.navigation.expandSidebar).not.toBe("");
    expect(dictionary.pwa.offline).not.toBe("");
    expect(dictionary.pwa.updateAction).not.toBe("");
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
    expect(Object.keys(dictionary.formats)).toHaveLength(8);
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
