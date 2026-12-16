import { describe, expect, it } from "vitest";

import { getTool, getToolPrivacyCopy } from "../registry";

describe("encoding-decoding registry entries", () => {
  it("keeps JOSE inspection session-only because tokens are secret", () => {
    const tool = getTool("jose-inspector")!;
    expect(tool.sensitivity).toBe("secret");
    expect(getToolPrivacyCopy(tool, "en").sensitivityValue).toBe("Secret");
  });
});
