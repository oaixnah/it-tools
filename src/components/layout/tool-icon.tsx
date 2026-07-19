import {
  ArchiveRestore,
  BadgeCheck,
  Binary,
  Braces,
  CaseSensitive,
  ChartColumn,
  Code2,
  CodeXml,
  Columns3,
  Dice5,
  FileCode2,
  FileCog,
  FileDiff,
  FileJson2,
  FileKey2,
  Fingerprint,
  FlaskConical,
  GitCompareArrows,
  GitMerge,
  Globe2,
  KeyRound,
  KeySquare,
  ListFilter,
  Link2,
  Mail,
  NotebookPen,
  PackageSearch,
  Regex,
  ScanText,
  ScanSearch,
  Settings2,
  ShieldCheck,
  Table2,
  TextCursorInput,
  TextQuote,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";

import type { ToolIconName } from "@/lib/tools/types";

const iconComponents: Record<ToolIconName, LucideIcon> = {
  braces: Braces,
  "git-compare-arrows": GitCompareArrows,
  "file-code": FileCode2,
  "code-xml": CodeXml,
  "file-cog": FileCog,
  settings: Settings2,
  "file-key": FileKey2,
  table: Table2,
  columns: Columns3,
  "file-json": FileJson2,
  flask: FlaskConical,
  code: Code2,
  "case-sensitive": CaseSensitive,
  "list-filter": ListFilter,
  "chart-column": ChartColumn,
  regex: Regex,
  "file-diff": FileDiff,
  "git-merge": GitMerge,
  "wand-sparkles": WandSparkles,
  "notebook-pen": NotebookPen,
  "text-cursor-input": TextCursorInput,
  "scan-text": ScanText,
  binary: Binary,
  mail: Mail,
  link: Link2,
  "text-quote": TextQuote,
  "globe-2": Globe2,
  "scan-search": ScanSearch,
  "package-search": PackageSearch,
  "archive-restore": ArchiveRestore,
  "dice-5": Dice5,
  fingerprint: Fingerprint,
  "key-round": KeyRound,
  "shield-check": ShieldCheck,
  "key-square": KeySquare,
  "badge-check": BadgeCheck,
};

export function ToolIcon({
  icon,
  className,
}: {
  icon: ToolIconName;
  className?: string;
}) {
  const Icon = iconComponents[icon];
  return (
    <Icon className={className} data-tool-icon={icon} aria-hidden="true" />
  );
}
