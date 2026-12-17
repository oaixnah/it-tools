import { describe, expect, it } from "vitest";

import { formatLocalizedCopy, localizedCopy } from "./copy";

describe("localized copy helpers", () => {
  it("selects copy for the requested locale", () => {
    const copies = { zh: "中文", en: "English" } as const;

    expect(localizedCopy("zh", copies)).toBe("中文");
    expect(localizedCopy("en", copies)).toBe("English");
  });

  it("formats numeric and string placeholders", () => {
    expect(
      formatLocalizedCopy("{succeeded} succeeded · {failed} failed", {
        succeeded: 3,
        failed: 0,
      }),
    ).toBe("3 succeeded · 0 failed");
    expect(formatLocalizedCopy("Remove {name}", { name: "a.json" })).toBe(
      "Remove a.json",
    );
  });

  it("replaces repeated placeholders and preserves unknown ones", () => {
    expect(
      formatLocalizedCopy("{count} of {count}, {missing} left", { count: 2 }),
    ).toBe("2 of 2, {missing} left");
  });
});
