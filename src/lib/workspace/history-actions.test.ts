import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  getHistoryActionLabel,
  historyActionLabels,
  humanizeHistoryAction,
} from "./history-actions";

const featureRoot = join(process.cwd(), "src/features/tools");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (entry.name.includes(".test.")) return [];
    if (!entry.name.endsWith(".ts") && !entry.name.endsWith(".tsx")) return [];
    return [path];
  });
}

function literalActions() {
  const actions = new Set<string>();
  for (const path of sourceFiles(featureRoot)) {
    const source = readFileSync(path, "utf8");
    for (const match of source.matchAll(/action:\s*"([a-z0-9-]+)"/gu)) {
      actions.add(match[1]!);
    }
  }
  return [...actions].sort();
}

describe("history action labels", () => {
  it("labels every literal action recorded by tool features", () => {
    const missing = literalActions().filter(
      (action) => !(action in historyActionLabels),
    );
    expect(missing).toEqual([]);
  });

  it("labels the dynamic action values used by shared settings", () => {
    for (const action of [
      "bandwidth",
      "download-time",
      "storage",
      "sla",
      "length",
      "area",
      "mass",
      "temperature",
      "speed",
      "pressure",
      "energy",
      "data-capacity",
      "percentage-of",
      "what-percentage",
      "percentage-change",
      "simplify",
      "solve",
      "arithmetic-mean",
      "factorial",
      "permutation",
      "combination",
      "hex",
      "rgb",
      "hsl",
      "hsv",
      "cmyk",
      "oklch",
      "monochromatic",
      "analogous",
      "complementary",
      "triadic",
      "range",
      "builder",
      "expression",
      "integer",
      "twos-complement",
      "bitwise",
      "ieee754",
      "verify",
    ]) {
      expect(historyActionLabels[action], action).toBeDefined();
    }
  });

  it("falls back to a readable label for unknown actions", () => {
    expect(humanizeHistoryAction("future-action")).toBe("Future action");
    expect(getHistoryActionLabel("future-action", "en")).toBe("Future action");
    expect(getHistoryActionLabel("future-action", "zh")).toBe("Future action");
    expect(getHistoryActionLabel("format", "zh")).toBe("格式化");
    expect(getHistoryActionLabel("format", "en")).toBe("Format");
  });
});
