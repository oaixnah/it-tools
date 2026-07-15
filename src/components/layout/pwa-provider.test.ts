import { describe, expect, it } from "vitest";

import {
  initialPwaState,
  reducePwaState,
  selectPwaStatus,
} from "./pwa-provider";

describe("PWA state", () => {
  it("tracks readiness, network changes, and updates", () => {
    let state = reducePwaState(initialPwaState, { type: "ready" });
    expect(state.offlineReady).toBe(true);
    expect(selectPwaStatus(state)).toBe("ready");

    state = reducePwaState(state, { type: "offline" });
    expect(selectPwaStatus(state)).toBe("offline");

    state = reducePwaState(state, { type: "update-available" });
    expect(selectPwaStatus(state)).toBe("offline");

    state = reducePwaState(state, { type: "online" });
    expect(selectPwaStatus(state)).toBe("update-available");
  });

  it("degrades to unsupported or error without claiming readiness", () => {
    const unsupported = reducePwaState(initialPwaState, {
      type: "unsupported",
    });
    expect(selectPwaStatus(unsupported)).toBe("unsupported");
    expect(unsupported.offlineReady).toBe(false);

    const error = reducePwaState(initialPwaState, { type: "error" });
    expect(selectPwaStatus(error)).toBe("error");
    expect(error.offlineReady).toBe(false);
  });
});
