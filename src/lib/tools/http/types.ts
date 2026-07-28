import type { ToolWarning } from "@/lib/tools/types";

export interface HttpField {
  name: string;
  lowerName: string;
  value: string;
  line: number;
}

export interface HttpFieldSection {
  startLine: string | null;
  fields: HttpField[];
  warnings: ToolWarning[];
}
