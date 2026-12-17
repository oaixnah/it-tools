import type { DatabaseDialect } from "@/lib/tools/database/types";
import type {
  DataToSqlInputFormat,
  DataToSqlTextMode,
} from "@/lib/tools/data-to-sql/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface DataToSqlCopy {
  generate: string;
  sample: string;
  upload: string;
  reset: string;
  dialect: string;
  format: string;
  tableName: string;
  hasHeader: string;
  textMode: string;
  rowsPerStatement: string;
  source: string;
  output: string;
  copy: string;
  download: string;
  empty: string;
  privacy: string;
  downloaded: string;
  invalidFile: string;
  generating: string;
  formats: Record<DataToSqlInputFormat, string>;
  modes: Record<DataToSqlTextMode, string>;
  dialects: Record<DatabaseDialect, string>;
}

export interface DataToSqlErrorCopy {
  tableName: string;
  rowsPerStatement: string;
  columns: string;
  emptyInput: string;
  limitExceeded: string;
  fallback: string;
}

type DataToSqlCopyBundle = {
  ui: DataToSqlCopy;
  errors: DataToSqlErrorCopy;
};

const dialectLabels: Record<DatabaseDialect, string> = {
  postgresql: "PostgreSQL",
  mysql: "MySQL",
  mariadb: "MariaDB",
  sqlite: "SQLite",
  sqlserver: "SQL Server",
};

const formatLabels: Record<DataToSqlInputFormat, string> = {
  csv: "CSV",
  tsv: "TSV",
  json: "JSON",
};

const zh: DataToSqlCopyBundle = {
  ui: {
    generate: "生成 SQL",
    sample: "载入示例",
    upload: "导入数据文件",
    reset: "重置",
    dialect: "数据库方言",
    format: "输入格式",
    tableName: "表名",
    hasHeader: "首行为列名",
    textMode: "文本值模式",
    rowsPerStatement: "每条 INSERT 行数",
    source: "CSV、TSV 或 JSON 数据",
    output: "生成的 SQL INSERT",
    copy: "复制 SQL",
    download: "下载 SQL",
    empty: "输入结构化数据以生成确定性的批量 INSERT 语句。",
    privacy:
      "数据只在当前浏览器中处理；工具不会连接数据库、执行 SQL 或发送输入。启用的历史仅保留在当前会话。",
    downloaded: "已开始下载",
    invalidFile: "文件必须是有效且不超过 1 MiB 的 UTF-8 文本。",
    generating: "正在生成…",
    formats: formatLabels,
    modes: {
      preserve: "全部保留为文本",
      strict: "严格识别 null、布尔和数字",
    },
    dialects: dialectLabels,
  },
  errors: {
    tableName: "请输入有效的表名。",
    rowsPerStatement: "每条 INSERT 的行数必须为 1–{maximum} 的整数。",
    columns: "列名无效或存在重复。",
    emptyInput: "请输入至少一行结构化数据。",
    limitExceeded: "输入或输出超过资源上限。",
    fallback: "无法解析或生成当前数据。",
  },
};

const en: DataToSqlCopyBundle = {
  ui: {
    generate: "Generate SQL",
    sample: "Load sample",
    upload: "Upload data file",
    reset: "Reset",
    dialect: "Database dialect",
    format: "Input format",
    tableName: "Table name",
    hasHeader: "First row contains column names",
    textMode: "Text value mode",
    rowsPerStatement: "Rows per INSERT",
    source: "CSV, TSV, or JSON data",
    output: "Generated SQL INSERT",
    copy: "Copy SQL",
    download: "Download SQL",
    empty:
      "Enter structured data to generate deterministic batched INSERT statements.",
    privacy:
      "Data stays in this browser. The tool never connects to a database, executes SQL, or sends input. Enabled history remains in this session only.",
    downloaded: "Download started",
    invalidFile: "The file must be valid UTF-8 text no larger than 1 MiB.",
    generating: "Generating…",
    formats: formatLabels,
    modes: {
      preserve: "Preserve all as text",
      strict: "Strict null, boolean, and number recognition",
    },
    dialects: dialectLabels,
  },
  errors: {
    tableName: "Enter a valid table name.",
    rowsPerStatement: "Rows per INSERT must be an integer from 1 to {maximum}.",
    columns: "Column names are invalid or duplicated.",
    emptyInput: "Enter at least one row of structured data.",
    limitExceeded: "Input or output exceeds the resource limit.",
    fallback: "Unable to parse or generate this data.",
  },
};

export const dataToSqlCopyBundle: LocalizedCopy<DataToSqlCopyBundle> = {
  zh,
  en,
};

export function dataToSqlCopyFor(locale: Locale): DataToSqlCopy {
  return localizedCopy(locale, dataToSqlCopyBundle).ui;
}

export function dataToSqlErrorCopyFor(locale: Locale): DataToSqlErrorCopy {
  return localizedCopy(locale, dataToSqlCopyBundle).errors;
}
