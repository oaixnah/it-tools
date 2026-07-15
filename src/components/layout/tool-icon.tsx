import {
  Braces,
  Code2,
  CodeXml,
  Columns3,
  FileCode2,
  FileCog,
  FileJson2,
  FileKey2,
  FlaskConical,
  GitCompareArrows,
  Settings2,
  Table2,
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
