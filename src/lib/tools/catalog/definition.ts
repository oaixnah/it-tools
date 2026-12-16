import type { ToolCapability, ToolDefinition, ToolSeo } from "../types";

export type ToolDefinitionInput = Omit<ToolDefinition, "seo" | "workspace"> & {
  seo?: Partial<ToolSeo>;
  workspace?: ToolDefinition["workspace"];
};

export function defineTool<const T extends ToolDefinitionInput>(tool: T) {
  const ports = tool.workspace?.ports ?? [
    ...(tool.inputTypes.includes("text")
      ? [
          {
            id: "primary-text",
            direction: "input" as const,
            kind: "text" as const,
            format: tool.formatLabel.en.toLowerCase(),
            label: { zh: "主文本输入", en: "Primary text input" },
            primary: true,
          },
        ]
      : []),
    ...(tool.outputTypes.includes("text")
      ? [
          {
            id: "primary-text-output",
            direction: "output" as const,
            kind: "text" as const,
            format: tool.formatLabel.en.toLowerCase(),
            label: { zh: "主文本输出", en: "Primary text output" },
            primary: true,
          },
        ]
      : []),
  ];
  return {
    ...tool,
    seo: {
      title: tool.seo?.title ?? tool.name,
      description: tool.seo?.description ?? tool.description,
    },
    workspace: { ...tool.workspace, ports },
  } as T & { seo: ToolSeo; workspace: { ports: typeof ports } };
}

export const standardCapabilities = [
  "offline",
  "file-output",
  "progress",
  "cancel",
  "history",
] as const satisfies readonly ToolCapability[];

export const instantTextCapabilities = [
  "offline",
  "file-input",
  "file-output",
  "history",
] as const satisfies readonly ToolCapability[];

export const workerTextCapabilities = [
  "offline",
  "file-input",
  "file-output",
  "progress",
  "cancel",
  "history",
] as const satisfies readonly ToolCapability[];
