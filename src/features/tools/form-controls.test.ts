import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function toolComponents(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return toolComponents(path);
    if (!entry.name.endsWith(".tsx") || entry.name.includes(".test."))
      return [];
    return [path];
  });
}

function hasLabelLayoutClass(label: string, source: string) {
  if (/className="[^"]*\b(?:inline-flex|flex|grid|block)\b/.test(label))
    return true;
  if (!label.includes("className={fieldClass()}")) return false;
  return /function fieldClass\(\)\s*\{\s*return "[^"]*\b(?:inline-flex|flex|grid|block)\b[^"]*";\s*\}/u.test(
    source,
  );
}

describe("tool form controls", () => {
  it("uses shared controls for visible form inputs and pressed toggles", () => {
    for (const path of toolComponents(import.meta.dirname)) {
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toMatch(/<select\b/);
      expect(source, path).not.toMatch(/<textarea\b/);

      for (const input of source.match(/<input\b[\s\S]*?\/>/g) ?? []) {
        expect(input, path).toMatch(/type="file"/);
      }

      for (const button of source.match(/<button\b[\s\S]*?>/g) ?? []) {
        expect(button, path).not.toContain("aria-pressed=");
      }

      for (const checkbox of source.match(/<Checkbox\b[\s\S]*?\/>/g) ?? []) {
        expect(checkbox, path).toContain("aria-label=");
        expect(checkbox, path).toContain("onCheckedChange=");
      }

      for (const trigger of source.match(/<SelectTrigger\b[\s\S]*?>/g) ?? []) {
        expect(trigger, path).not.toMatch(/className="[^"]*\b(?:h-|ml-)/);
      }

      for (const input of source.match(/<Input\b[\s\S]*?\/>/g) ?? []) {
        expect(input, path).not.toMatch(/className="[^"]*\bh-(?:7|8|9|10)\b/);
        if (input.includes('type="number"')) {
          expect(input, path).toContain('controlSize="sm"');
        }
      }

      for (const label of source.match(/<label\b[\s\S]*?<\/label>/g) ?? []) {
        if (/<(?:Select|Input)\b/.test(label)) {
          expect(hasLabelLayoutClass(label, source), path).toBe(true);
        }
        if (/<Checkbox\b/.test(label)) {
          expect(label, path).toContain("compactCheckboxLabelClasses");
        }
      }
    }
  });
});
