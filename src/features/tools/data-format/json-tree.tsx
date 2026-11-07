"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import * as React from "react";

import type { JsonExplorerDictionary } from "@/lib/i18n/dictionaries";
import type { JsonValue } from "@/lib/tools/data-format/types";
import { cn } from "@/lib/utils";

const batchSize = 100;
type JsonObject = { [key: string]: JsonValue };

type NodeLabel =
  | { kind: "root"; value: string }
  | { kind: "key"; value: string }
  | { kind: "index"; value: string };

function isContainer(value: JsonValue): value is JsonValue[] | JsonObject {
  return value !== null && typeof value === "object";
}

function entriesOf(value: JsonValue): [string, JsonValue][] {
  if (Array.isArray(value)) {
    return value.map((entry, index) => [String(index), entry]);
  }
  if (isContainer(value)) return Object.entries(value);
  return [];
}

function containerSummary(
  value: JsonValue[] | JsonObject,
  copy: JsonExplorerDictionary,
) {
  if (Array.isArray(value)) return `[${value.length} ${copy.items}]`;
  return `{${Object.keys(value).length} ${copy.keys}}`;
}

function PrimitiveValue({ value }: { value: Exclude<JsonValue, object> }) {
  if (value === null) {
    return <span className="text-muted-foreground italic">null</span>;
  }
  if (typeof value === "string") {
    return (
      <span className="text-emerald-700 dark:text-emerald-400">
        {JSON.stringify(value)}
      </span>
    );
  }
  if (typeof value === "number") {
    return <span className="text-blue-700 dark:text-blue-400">{value}</span>;
  }
  return (
    <span className="text-violet-700 dark:text-violet-400">
      {String(value)}
    </span>
  );
}

function Label({ label }: { label: NodeLabel }) {
  if (label.kind === "root") {
    return <span className="font-semibold">{label.value}</span>;
  }
  if (label.kind === "index") {
    return <span className="text-muted-foreground">[{label.value}]</span>;
  }
  return <span className="text-foreground">{JSON.stringify(label.value)}</span>;
}

function JsonTreeNode({
  copy,
  depth,
  label,
  value,
}: {
  copy: JsonExplorerDictionary;
  depth: number;
  label: NodeLabel;
  value: JsonValue;
}) {
  const container = isContainer(value);
  const [expanded, setExpanded] = React.useState(depth === 0);
  const [visibleCount, setVisibleCount] = React.useState(batchSize);

  React.useEffect(() => {
    setExpanded(depth === 0);
    setVisibleCount(batchSize);
  }, [depth, value]);

  const entries = container ? entriesOf(value) : [];
  const visibleEntries = entries.slice(0, visibleCount);
  const remaining = entries.length - visibleEntries.length;
  const labelText =
    label.kind === "key"
      ? JSON.stringify(label.value)
      : label.kind === "index"
        ? `[${label.value}]`
        : label.value;

  return (
    <li className="min-w-max">
      <div
        className={cn(
          "flex min-h-7 items-center gap-1 rounded-sm px-1 font-mono text-xs",
          "hover:bg-muted/50",
        )}
      >
        {container ? (
          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            aria-expanded={expanded}
            aria-label={`${expanded ? copy.collapse : copy.expand} ${labelText}`}
            className="hover:bg-accent focus-visible:ring-ring flex size-6 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-2"
          >
            {expanded ? (
              <ChevronDown className="size-3.5" />
            ) : (
              <ChevronRight className="size-3.5" />
            )}
          </button>
        ) : (
          <span className="size-6 shrink-0" aria-hidden="true" />
        )}
        <Label label={label} />
        <span className="text-muted-foreground">:</span>
        {container ? (
          <span className="text-muted-foreground">
            {containerSummary(value, copy)}
          </span>
        ) : (
          <PrimitiveValue value={value as Exclude<JsonValue, object>} />
        )}
      </div>

      {container && expanded ? (
        <ul className="border-border ml-4 border-l pl-2">
          {visibleEntries.map(([key, entry]) => (
            <JsonTreeNode
              key={key}
              copy={copy}
              depth={depth + 1}
              label={
                Array.isArray(value)
                  ? { kind: "index", value: key }
                  : { kind: "key", value: key }
              }
              value={entry}
            />
          ))}
          {remaining > 0 ? (
            <li className="py-1 pl-1">
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((current) => current + batchSize)
                }
                className="text-primary hover:bg-accent focus-visible:ring-ring rounded-sm px-2 py-1 text-xs font-medium outline-none focus-visible:ring-2"
              >
                {copy.showMore} ({remaining})
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}

export function JsonTree({
  copy,
  value,
}: {
  copy: JsonExplorerDictionary;
  value: JsonValue;
}) {
  return (
    <div
      className="h-full min-h-[324px] w-full overflow-auto p-2"
      aria-label={copy.treeView}
    >
      <ul>
        <JsonTreeNode
          copy={copy}
          depth={0}
          label={{ kind: "root", value: copy.root }}
          value={value}
        />
      </ul>
    </div>
  );
}
