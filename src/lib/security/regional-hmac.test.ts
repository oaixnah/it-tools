import { describe, expect, it } from "vitest";

import {
  hmacKeyringValues,
  readRegionalHmacKeyring,
  uniqueHmacCandidates,
} from "./regional-hmac";

describe("regional HMAC keyrings", () => {
  it("requires a distinct strong current and optional previous secret", () => {
    const current = "c".repeat(32);
    const previous = "p".repeat(32);
    expect(
      readRegionalHmacKeyring(
        {
          NODE_ENV: "test",
          CURRENT: current,
          PREVIOUS: previous,
        } as NodeJS.ProcessEnv,
        "CURRENT",
        "PREVIOUS",
      ),
    ).toEqual({ current, previous });
    expect(
      readRegionalHmacKeyring(
        { NODE_ENV: "test", CURRENT: current } as NodeJS.ProcessEnv,
        "CURRENT",
        "PREVIOUS",
      ),
    ).toEqual({ current, previous: null });
    expect(
      readRegionalHmacKeyring(
        {
          NODE_ENV: "test",
          CURRENT: current,
          PREVIOUS: current,
        } as NodeJS.ProcessEnv,
        "CURRENT",
        "PREVIOUS",
      ),
    ).toBeNull();
    expect(
      readRegionalHmacKeyring(
        {
          NODE_ENV: "test",
          CURRENT: current,
          PREVIOUS: "short",
        } as NodeJS.ProcessEnv,
        "CURRENT",
        "PREVIOUS",
      ),
    ).toBeNull();
  });

  it("keeps current first and removes duplicate derived candidates", () => {
    const keyring = { current: "current", previous: "previous" };
    expect(hmacKeyringValues(keyring)).toEqual(["current", "previous"]);
    expect(uniqueHmacCandidates(keyring, () => "same")).toEqual(["same"]);
  });
});
