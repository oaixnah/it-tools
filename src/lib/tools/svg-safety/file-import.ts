import type { StrictTextFilePolicy } from "../text/file-import";

export const svgTextFilePolicy = {
  extensions: [".svg"],
  mimeTypes: ["image/svg+xml", "text/xml", "application/xml"],
} as const satisfies StrictTextFilePolicy;
