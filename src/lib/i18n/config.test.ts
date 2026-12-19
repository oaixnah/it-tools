import { describe, expect, it } from "vitest";

import { localeRoutePaths, locales } from "./config";

describe("i18n config", () => {
  it("keeps exact locale route paths in locale order", () => {
    expect(localeRoutePaths).toEqual({ zh: "/zh", en: "/en" });
    expect(Object.keys(localeRoutePaths)).toEqual([...locales]);
  });
});
