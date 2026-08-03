export interface CodeEditorHistorySourceContract {
  sourceFile: string;
  toolSlugs: readonly string[];
  editableEditors: number;
  readOnlyEditors: number;
  conditionalEditors: number;
  editableFields: readonly string[];
  excludedFields: readonly string[];
}

export const codeEditorHistorySourceContracts = [
  {
    sourceFile: "src/features/tools/code-formatter/code-formatter.tsx",
    toolSlugs: ["code-formatter"],
    editableEditors: 1,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: ["code input"],
    excludedFields: ["processed output"],
  },
  {
    sourceFile: "src/features/tools/data-diff/data-diff-tool.tsx",
    toolSlugs: ["data-diff"],
    editableEditors: 0,
    readOnlyEditors: 1,
    conditionalEditors: 1,
    editableFields: ["left, right, base, and patch panels when editable"],
    excludedFields: ["generated patch and apply result"],
  },
  {
    sourceFile: "src/features/tools/data-format/data-formatter.tsx",
    toolSlugs: [
      "json-formatter",
      "yaml-formatter",
      "xml-formatter",
      "toml-formatter",
      "ini-formatter",
      "properties-formatter",
    ],
    editableEditors: 1,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: ["format input"],
    excludedFields: ["formatted output"],
  },
  {
    sourceFile:
      "src/features/tools/data-structure-generator/data-structure-generator.tsx",
    toolSlugs: ["data-structure-generator"],
    editableEditors: 1,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: ["source data"],
    excludedFields: ["generated model"],
  },
  {
    sourceFile: "src/features/tools/data-to-sql/data-to-sql.tsx",
    toolSlugs: ["data-to-sql"],
    editableEditors: 1,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: ["CSV, TSV, or JSON data"],
    excludedFields: ["generated SQL INSERT"],
  },
  {
    sourceFile:
      "src/features/tools/delimited-data/advanced-table-workbench.tsx",
    toolSlugs: ["csv-viewer", "tsv-viewer"],
    editableEditors: 1,
    readOnlyEditors: 0,
    conditionalEditors: 0,
    editableFields: ["primary data"],
    excludedFields: ["XLSX file-only mode and secondary merge source"],
  },
  {
    sourceFile: "src/features/tools/delimited-data/delimited-data-tool.tsx",
    toolSlugs: ["csv-viewer", "tsv-viewer"],
    editableEditors: 1,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: ["delimited data input"],
    excludedFields: ["converted text output and table preview"],
  },
  {
    sourceFile: "src/features/tools/json-ld-workbench/json-ld-workbench.tsx",
    toolSlugs: ["json-ld-workbench"],
    editableEditors: 1,
    readOnlyEditors: 0,
    conditionalEditors: 0,
    editableFields: ["JSON-LD source"],
    excludedFields: ["analysis cards and structured generator fields"],
  },
  {
    sourceFile: "src/features/tools/json-schema-mock/json-schema-mock-tool.tsx",
    toolSlugs: ["json-schema-mock"],
    editableEditors: 2,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: ["JSON Schema", "JSON data or example"],
    excludedFields: ["generated result"],
  },
  {
    sourceFile: "src/features/tools/markdown-workbench/markdown-workbench.tsx",
    toolSlugs: ["markdown-workbench"],
    editableEditors: 3,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: ["Markdown source", "HTML source", "converted Markdown"],
    excludedFields: ["safe generated HTML"],
  },
  {
    sourceFile:
      "src/features/tools/merge-conflict-resolver/merge-conflict-resolver.tsx",
    toolSlugs: ["merge-conflict-resolver"],
    editableEditors: 1,
    readOnlyEditors: 0,
    conditionalEditors: 0,
    editableFields: ["conflicted source"],
    excludedFields: ["resolved result and per-conflict custom snippets"],
  },
  {
    sourceFile:
      "src/features/tools/query-transform-lab/query-transform-lab.tsx",
    toolSlugs: ["query-transform-lab"],
    editableEditors: 2,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: ["source data", "query expression"],
    excludedFields: ["query result"],
  },
  {
    sourceFile: "src/features/tools/regex-tester/regex-tester.tsx",
    toolSlugs: ["regex-tester"],
    editableEditors: 1,
    readOnlyEditors: 0,
    conditionalEditors: 0,
    editableFields: ["test text"],
    excludedFields: ["replacement preview"],
  },
  {
    sourceFile:
      "src/features/tools/robots-txt-workbench/robots-txt-workbench.tsx",
    toolSlugs: ["robots-txt-workbench"],
    editableEditors: 1,
    readOnlyEditors: 0,
    conditionalEditors: 0,
    editableFields: ["robots.txt source"],
    excludedFields: ["analysis cards and structured generator fields"],
  },
  {
    sourceFile: "src/features/tools/sitemap-workbench/sitemap-workbench.tsx",
    toolSlugs: ["sitemap-workbench"],
    editableEditors: 1,
    readOnlyEditors: 0,
    conditionalEditors: 0,
    editableFields: ["Sitemap XML source"],
    excludedFields: ["analysis cards and structured generator fields"],
  },
  {
    sourceFile: "src/features/tools/sql-ddl-generator/sql-ddl-generator.tsx",
    toolSlugs: ["sql-ddl-generator"],
    editableEditors: 0,
    readOnlyEditors: 1,
    conditionalEditors: 0,
    editableFields: [],
    excludedFields: ["generated SQL DDL"],
  },
  {
    sourceFile: "src/features/tools/text/text-tool-shared.tsx",
    toolSlugs: ["text-case-converter", "line-processor", "text-statistics"],
    editableEditors: 1,
    readOnlyEditors: 0,
    conditionalEditors: 0,
    editableFields: ["shared main input"],
    excludedFields: ["shared read-only output textarea"],
  },
  {
    sourceFile: "src/features/tools/text-diff/text-diff-tool.tsx",
    toolSlugs: ["text-diff"],
    editableEditors: 1,
    readOnlyEditors: 0,
    conditionalEditors: 0,
    editableFields: ["original text", "changed text"],
    excludedFields: ["rendered diff result"],
  },
] as const satisfies readonly CodeEditorHistorySourceContract[];

export const nextNativeTextareaHistoryCandidates = [
  {
    sourceFile: "src/features/tools/text-escape/text-escape.tsx",
    toolSlugs: ["text-escape"],
    fields: ["input"],
  },
  {
    sourceFile: "src/features/tools/text-generator/text-generator.tsx",
    toolSlugs: ["text-generator"],
    fields: ["source text"],
  },
  {
    sourceFile: "src/features/tools/url-encoder/url-encoder.tsx",
    toolSlugs: ["url-encoder"],
    fields: ["source text"],
  },
  {
    sourceFile: "src/features/tools/punycode-converter/punycode-converter.tsx",
    toolSlugs: ["punycode-converter"],
    fields: ["domain or label"],
  },
] as const;
