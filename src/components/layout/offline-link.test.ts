import { describe, expect, it } from "vitest";

import { shouldUseDocumentNavigation } from "./offline-link";

const normalClick = {
  button: 0,
  defaultPrevented: false,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
};

describe("offline navigation", () => {
  it("uses full document navigation only for ordinary offline clicks", () => {
    expect(shouldUseDocumentNavigation(false, normalClick)).toBe(true);
    expect(shouldUseDocumentNavigation(true, normalClick)).toBe(false);
  });

  it("preserves modified, non-primary, and prevented link behavior", () => {
    expect(
      shouldUseDocumentNavigation(false, { ...normalClick, metaKey: true }),
    ).toBe(false);
    expect(
      shouldUseDocumentNavigation(false, { ...normalClick, button: 1 }),
    ).toBe(false);
    expect(
      shouldUseDocumentNavigation(false, {
        ...normalClick,
        defaultPrevented: true,
      }),
    ).toBe(false);
  });
});
