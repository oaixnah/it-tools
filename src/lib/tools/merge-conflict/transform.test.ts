import { describe, expect, it } from "vitest";
import {
  executeMergeConflict,
  parseMergeConflicts,
  resolveMergeConflicts,
} from "./transform";

const ordinary = [
  "before\n",
  "<<<<<<< HEAD\n",
  "current\n",
  "=======\n",
  "incoming\n",
  ">>>>>>> feature\n",
  "after\n",
].join("");

describe("merge conflict transform", () => {
  it("parses labeled Git conflicts and preserves surrounding text", () => {
    const result = parseMergeConflicts(ordinary);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.conflicts).toEqual([
      expect.objectContaining({
        id: "conflict-1-2",
        startLine: 2,
        endLine: 6,
        markerLength: 7,
        currentLabel: "HEAD",
        incomingLabel: "feature",
        current: "current\n",
        incoming: "incoming\n",
      }),
    ]);
    expect(result.value.segments[0]).toEqual({
      kind: "text",
      text: "before\n",
    });
  });

  it("supports diff3, multiple conflicts, custom marker sizes, and CRLF", () => {
    const source = [
      "<<<<<<<< current\r\n",
      "ours\r\n",
      "|||||||| base\r\n",
      "ancestor\r\n",
      "========\r\n",
      "theirs\r\n",
      ">>>>>>>> incoming\r\n",
      ordinary,
    ].join("");
    const result = parseMergeConflicts(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.conflicts).toHaveLength(2);
    expect(result.value.conflicts[0]).toMatchObject({
      markerLength: 8,
      baseLabel: "base",
      base: "ancestor\r\n",
      current: "ours\r\n",
      incoming: "theirs\r\n",
    });
  });

  it("preserves CR input and resolves every supported strategy exactly", () => {
    const parsed = parseMergeConflicts(
      "<<<<<<< a\rc\r||||||| b\rb\r=======\ri\r>>>>>>> z\r",
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const conflict = parsed.value.conflicts[0]!;
    const expected = {
      current: "c\r",
      base: "b\r",
      incoming: "i\r",
      "both-current-first": "c\ri\r",
      "both-incoming-first": "i\rc\r",
      delete: "",
      custom: "custom\r",
    } as const;
    for (const [kind, text] of Object.entries(expected)) {
      const result = resolveMergeConflicts(parsed.value, {
        [conflict.id]: {
          kind: kind as keyof typeof expected,
          ...(kind === "custom" ? { text } : {}),
        },
      });
      expect(result.ok && result.value).toBe(text);
    }
  });

  it("treats clean text as valid and rejects empty or binary input", () => {
    const clean = executeMergeConflict({ operation: "parse", text: "clean\n" });
    expect(clean.ok && clean.value.conflictCount).toBe(0);
    const empty = executeMergeConflict({ operation: "parse", text: "" });
    expect(!empty.ok && empty.error.code).toBe("EMPTY_INPUT");
    const binary = executeMergeConflict({ operation: "parse", text: "x\0" });
    expect(!binary.ok && binary.error.code).toBe("INVALID_INPUT");
  });

  it("rejects malformed, nested, mismatched, and unresolved markers", () => {
    for (const source of [
      "<<<<<< HEAD\nvalue\n=======\nother\n>>>>>>> branch\n",
      "<<<<<<< HEAD\n<<<<<<< nested\n=======\nother\n>>>>>>> branch\n",
      "<<<<<<< HEAD\nvalue\n========\nother\n>>>>>>> branch\n",
      "<<<<<<< HEAD\nvalue\n>>>>>>> branch\n",
      "<<<<<<< HEAD\nvalue\n=======\nother\n",
    ]) {
      const result = parseMergeConflicts(source);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.location?.line).toBeGreaterThan(0);
    }
  });

  it("requires every choice and rejects markers reintroduced by custom text", () => {
    const parsed = parseMergeConflicts(ordinary);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const missing = resolveMergeConflicts(parsed.value, {});
    expect(!missing.ok && missing.error.code).toBe("INVALID_INPUT");
    const id = parsed.value.conflicts[0]!.id;
    const unresolved = resolveMergeConflicts(parsed.value, {
      [id]: { kind: "custom", text: ordinary },
    });
    expect(!unresolved.ok && unresolved.error.location?.line).toBeDefined();
  });

  it("enforces the shared 5 MiB input and resolved-output limits", () => {
    const large = parseMergeConflicts("x".repeat(5 * 1024 * 1024 + 1));
    expect(!large.ok && large.error.code).toBe("LIMIT_EXCEEDED");
    const parsed = parseMergeConflicts(ordinary);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const resolved = resolveMergeConflicts(parsed.value, {
      [parsed.value.conflicts[0]!.id]: {
        kind: "custom",
        text: "x".repeat(5 * 1024 * 1024 + 1),
      },
    });
    expect(!resolved.ok && resolved.error.code).toBe("LIMIT_EXCEEDED");
  });
});
