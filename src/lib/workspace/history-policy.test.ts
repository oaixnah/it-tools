import { describe, expect, it } from "vitest";

import { canPersistHistory, getHistoryPolicy } from "./history-policy";

describe("history sensitivity policy", () => {
  it("allows opt-in persistence for normal tools", () => {
    expect(getHistoryPolicy("normal")).toEqual({
      persistence: "persistent",
      requiresConfirmation: false,
    });
    expect(canPersistHistory("normal")).toBe(true);
  });

  it("requires confirmation for personal tools", () => {
    expect(getHistoryPolicy("personal")).toEqual({
      persistence: "persistent",
      requiresConfirmation: true,
    });
    expect(canPersistHistory("personal")).toBe(true);
  });

  it("keeps secret history in the current session", () => {
    expect(getHistoryPolicy("secret")).toEqual({
      persistence: "session",
      requiresConfirmation: true,
    });
    expect(canPersistHistory("secret")).toBe(false);
  });
});
