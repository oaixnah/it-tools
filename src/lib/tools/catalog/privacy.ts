import type { ToolSlug } from "./index";

export type ToolPrivacyVariant = "memory-only-workspace";

export const toolPrivacyVariants = {
  "key-pair-workbench": "memory-only-workspace",
  "csr-generator": "memory-only-workspace",
  "self-signed-certificate-generator": "memory-only-workspace",
} as const satisfies Partial<Record<ToolSlug, ToolPrivacyVariant>>;
