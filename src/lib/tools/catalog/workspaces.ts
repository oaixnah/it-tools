export const rasterImageWorkspace = {
  persistence: "disabled" as const,
  ports: [
    {
      id: "primary-file",
      direction: "input" as const,
      kind: "file" as const,
      mediaTypes: ["image/png", "image/jpeg", "image/webp"],
      maxBytes: 25 * 1024 * 1024,
      label: { zh: "源图片", en: "Source image" },
      primary: true,
    },
    {
      id: "primary-file-output",
      direction: "output" as const,
      kind: "file" as const,
      mediaTypes: ["image/png", "image/jpeg", "image/webp"],
      maxBytes: 25 * 1024 * 1024,
      label: { zh: "处理后图片", en: "Processed image" },
      primary: true,
    },
  ],
};

const pdfFileInputPort = {
  id: "primary-file",
  direction: "input" as const,
  kind: "file" as const,
  mediaTypes: ["application/pdf"],
  maxBytes: 25 * 1024 * 1024,
  label: { zh: "源 PDF", en: "Source PDF" },
  primary: true,
};

const pdfFileOutputPort = {
  id: "primary-file-output",
  direction: "output" as const,
  kind: "file" as const,
  mediaTypes: ["application/pdf"],
  maxBytes: 100 * 1024 * 1024,
  label: { zh: "处理后 PDF", en: "Processed PDF" },
  primary: true,
};

export const pdfInputWorkspace = {
  persistence: "disabled" as const,
  ports: [pdfFileInputPort],
};

export const pdfTransformWorkspace = {
  persistence: "disabled" as const,
  ports: [pdfFileInputPort, pdfFileOutputPort],
};

const archiveMediaTypes = [
  "application/zip",
  "application/x-tar",
  "application/gzip",
] as const;

const genericFileInspectionInputPort = {
  id: "primary-file",
  direction: "input" as const,
  kind: "file" as const,
  mediaTypes: ["*/*"],
  maxBytes: 100 * 1024 * 1024,
  label: { zh: "待检查文件", en: "File to inspect" },
  primary: true,
};

export const genericFileInspectionWorkspace = {
  persistence: "disabled" as const,
  ports: [genericFileInspectionInputPort],
};

const archiveFileInputPort = {
  id: "primary-file",
  direction: "input" as const,
  kind: "file" as const,
  mediaTypes: archiveMediaTypes,
  maxBytes: 100 * 1024 * 1024,
  label: { zh: "源归档", en: "Source archive" },
  primary: true,
};

export const archiveInspectorWorkspace = {
  persistence: "disabled" as const,
  ports: [archiveFileInputPort],
};

export const archiveCreatorWorkspace = {
  persistence: "disabled" as const,
  ports: [
    {
      id: "primary-file",
      direction: "input" as const,
      kind: "file" as const,
      mediaTypes: ["*/*"],
      maxBytes: 25 * 1024 * 1024,
      label: { zh: "待打包文件", en: "File to package" },
      primary: true,
    },
    {
      id: "primary-file-output",
      direction: "output" as const,
      kind: "file" as const,
      mediaTypes: archiveMediaTypes,
      maxBytes: 100 * 1024 * 1024,
      label: { zh: "创建的归档", en: "Created archive" },
      primary: true,
    },
  ],
};

export const archiveExtractorWorkspace = {
  persistence: "disabled" as const,
  ports: [
    archiveFileInputPort,
    {
      id: "primary-file-output",
      direction: "output" as const,
      kind: "file" as const,
      mediaTypes: ["application/octet-stream"],
      maxBytes: 50 * 1024 * 1024,
      label: { zh: "提取的二进制文件", en: "Extracted binary file" },
      primary: true,
    },
  ],
};
