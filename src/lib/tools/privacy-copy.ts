import type { Locale } from "@/lib/i18n/config";

import { toolPrivacyCopyFor } from "@/lib/i18n/ui-copy/tool-privacy";

import type { RegisteredTool } from "./catalog";
import { toolPrivacyVariants } from "./catalog/privacy";

export function getToolPrivacyCopy(tool: RegisteredTool, locale: Locale) {
  const copy = toolPrivacyCopyFor(locale);
  const supportsMemoryFileHandoff = tool.workspace.ports.some(
    (port) => port.kind === "file",
  );
  const workspaceDisabled =
    ("persistence" in tool.workspace &&
      tool.workspace.persistence === "disabled") ||
    Object.hasOwn(toolPrivacyVariants, tool.slug);
  return {
    badge: copy.badge,
    title: copy.title,
    processingLabel: copy.processingLabel,
    processingValue: copy.processingValue,
    sensitivityLabel: copy.sensitivityLabel,
    sensitivityValue: copy.sensitivityValues[tool.sensitivity],
    retentionLabel: copy.retentionLabel,
    retentionValue: copy.retentionValues[tool.privacy.retention],
    workspace: workspaceDisabled
      ? supportsMemoryFileHandoff
        ? copy.workspace.disabledWithFileHandoff
        : copy.workspace.disabledWithoutFileHandoff
      : copy.workspace.enabled,
  };
}
