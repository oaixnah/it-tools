import type { DdlLogicalType } from "@/lib/tools/database-ddl/types";
import type { DatabaseDialect } from "@/lib/tools/database/types";
import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface SqlDdlGeneratorCopy {
  generate: string;
  sample: string;
  clear: string;
  dialect: string;
  tableName: string;
  columns: string;
  addColumn: string;
  columnName: string;
  logicalType: string;
  precision: string;
  scale: string;
  nullable: string;
  primaryKey: string;
  moveUp: string;
  moveDown: string;
  removeColumn: string;
  output: string;
  copy: string;
  download: string;
  empty: string;
  privacy: string;
  downloaded: string;
  columnLimit: string;
  genericError: string;
  dialectNames: Record<DatabaseDialect, string>;
  typeNames: Record<DdlLogicalType, string>;
}

export interface SqlDdlGeneratorErrorCopy {
  tableNameRequired: string;
  tableNameTooLong: string;
  tableNameInvalid: string;
  columnsRequired: string;
  columnNameRequired: string;
  columnNameTooLong: string;
  columnNameInvalid: string;
  nullablePrimaryKey: string;
  columnParameters: string;
  fallback: string;
}

type SqlDdlGeneratorCopyBundle = {
  ui: SqlDdlGeneratorCopy;
  errors: SqlDdlGeneratorErrorCopy;
};

const dialectLabels: Record<DatabaseDialect, string> = {
  postgresql: "PostgreSQL",
  mysql: "MySQL",
  mariadb: "MariaDB",
  sqlite: "SQLite",
  sqlserver: "SQL Server",
};

const zh: SqlDdlGeneratorCopyBundle = {
  ui: {
    generate: "生成 DDL",
    sample: "载入示例",
    clear: "重置",
    dialect: "数据库方言",
    tableName: "表名",
    columns: "列定义",
    addColumn: "添加列",
    columnName: "列名",
    logicalType: "逻辑类型",
    precision: "精度",
    scale: "小数位",
    nullable: "可空",
    primaryKey: "主键",
    moveUp: "上移列",
    moveDown: "下移列",
    removeColumn: "删除列",
    output: "生成的 SQL DDL",
    copy: "复制 SQL",
    download: "下载 SQL",
    empty: "配置表名和列后生成确定性的 CREATE TABLE 语句。",
    privacy:
      "所有生成都在当前浏览器完成；工具不会执行 SQL、连接数据库或发送表结构。历史仅在你启用后保留于当前会话。",
    downloaded: "已开始下载",
    columnLimit: "每个表最多 {maximum} 列。",
    genericError: "无法生成当前表结构。",
    dialectNames: dialectLabels,
    typeNames: {
      text: "文本",
      integer: "整数",
      decimal: "定点小数",
      boolean: "布尔值",
      date: "日期",
      time: "时间",
      timestamp: "时间戳",
      uuid: "UUID",
      json: "JSON",
      binary: "二进制",
    },
  },
  errors: {
    tableNameRequired: "请输入表名。",
    tableNameTooLong: "表名超过所选方言的长度上限。",
    tableNameInvalid: "表名不能包含控制字符。",
    columnsRequired: "请至少添加一列。",
    columnNameRequired: "请输入列名。",
    columnNameTooLong: "列名超过所选方言的长度上限。",
    columnNameInvalid: "列名无效或与现有列重复。",
    nullablePrimaryKey: "主键列不能设为可空。",
    columnParameters: "请检查该列的类型参数。",
    fallback: "无法生成当前表结构。",
  },
};

const en: SqlDdlGeneratorCopyBundle = {
  ui: {
    generate: "Generate DDL",
    sample: "Load sample",
    clear: "Reset",
    dialect: "Database dialect",
    tableName: "Table name",
    columns: "Column definitions",
    addColumn: "Add column",
    columnName: "Column name",
    logicalType: "Logical type",
    precision: "Precision",
    scale: "Scale",
    nullable: "Nullable",
    primaryKey: "Primary key",
    moveUp: "Move column up",
    moveDown: "Move column down",
    removeColumn: "Remove column",
    output: "Generated SQL DDL",
    copy: "Copy SQL",
    download: "Download SQL",
    empty:
      "Configure a table and its columns to generate a deterministic CREATE TABLE statement.",
    privacy:
      "Generation stays in this browser. The tool never executes SQL, connects to a database, or sends your schema. History remains in this session only when enabled.",
    downloaded: "Download started",
    columnLimit: "A table can contain up to {maximum} columns.",
    genericError: "Unable to generate this schema.",
    dialectNames: dialectLabels,
    typeNames: {
      text: "Text",
      integer: "Integer",
      decimal: "Decimal",
      boolean: "Boolean",
      date: "Date",
      time: "Time",
      timestamp: "Timestamp",
      uuid: "UUID",
      json: "JSON",
      binary: "Binary",
    },
  },
  errors: {
    tableNameRequired: "Enter a table name.",
    tableNameTooLong:
      "The table name exceeds the selected dialect's length limit.",
    tableNameInvalid: "The table name cannot contain control characters.",
    columnsRequired: "Add at least one column.",
    columnNameRequired: "Enter a column name.",
    columnNameTooLong:
      "The column name exceeds the selected dialect's length limit.",
    columnNameInvalid:
      "The column name is invalid or duplicates an existing column.",
    nullablePrimaryKey: "Primary key columns cannot be nullable.",
    columnParameters: "Check the type parameters for this column.",
    fallback: "Unable to generate this schema.",
  },
};

export const sqlDdlGeneratorCopyBundle: LocalizedCopy<SqlDdlGeneratorCopyBundle> =
  {
    zh,
    en,
  };

export function sqlDdlGeneratorCopyFor(locale: Locale): SqlDdlGeneratorCopy {
  return localizedCopy(locale, sqlDdlGeneratorCopyBundle).ui;
}

export function sqlDdlGeneratorErrorCopyFor(
  locale: Locale,
): SqlDdlGeneratorErrorCopy {
  return localizedCopy(locale, sqlDdlGeneratorCopyBundle).errors;
}
