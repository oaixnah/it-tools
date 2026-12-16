import type { ToolCapability, ToolDefinition } from "../types";
import { aiDevelopmentTools } from "./ai-development";
import { dataConversionTools } from "./data-conversion";
import { databaseDevOpsTools, gitConfigTools } from "./database-devops";
import { dateNumberCalculationTools } from "./date-number-calculation";
import { encodingDecodingTools } from "./encoding-decoding";
import { generatorsCryptographyTools } from "./generators-cryptography";
import { imageDesignRasterTools, imageDesignSvgTools } from "./image-design";
import { networkSecurityTools } from "./network-security";
import { pdfDocumentsFilesTools } from "./pdf-documents-files";
import { qrBarcodeTools } from "./qr-barcode";
import { textCodeTools } from "./text-code";
import { webApiTools } from "./web-api";
import { webmasterSeoTools } from "./webmaster-seo";

export { toolCategories } from "./categories";

export const toolRegistry = [
  ...dataConversionTools,
  ...textCodeTools,
  ...encodingDecodingTools,
  ...generatorsCryptographyTools,
  ...dateNumberCalculationTools,
  ...webApiTools,
  ...networkSecurityTools,
  ...databaseDevOpsTools,
  ...imageDesignSvgTools,
  ...gitConfigTools,
  ...webmasterSeoTools,
  ...qrBarcodeTools,
  ...imageDesignRasterTools,
  ...pdfDocumentsFilesTools,
  ...aiDevelopmentTools,
] as const satisfies readonly ToolDefinition[];

export type ToolSlug = (typeof toolRegistry)[number]["slug"];
export type RegisteredTool = (typeof toolRegistry)[number];

export const offlineToolSlugs: readonly ToolSlug[] = toolRegistry
  .filter((tool) =>
    (tool.capabilities as readonly ToolCapability[]).includes("offline"),
  )
  .map((tool) => tool.slug);
