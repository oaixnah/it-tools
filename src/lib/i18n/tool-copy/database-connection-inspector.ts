import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";
import type { ConfigDiagnosticSeverity } from "@/lib/tools/config-diagnostics/types";
import type { ConnectionComponentCategory } from "@/lib/tools/database-connection/types";
import type { DatabaseDialect } from "@/lib/tools/database/types";

export interface DatabaseConnectionInspectorCopy {
  inspect: string;
  sample: string;
  upload: string;
  clear: string;
  dialect: string;
  source: string;
  sourcePlaceholder: string;
  notice: string;
  results: string;
  components: string;
  errors: string;
  warnings: string;
  info: string;
  diagnostics: string;
  noDiagnostics: string;
  empty: string;
  hidden: string;
  notRetained: string;
  reveal: string;
  hide: string;
  sensitive: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  emptyInput: string;
  tooLarge: string;
  invalidText: string;
  invalidInput: string;
  dialectNames: Record<DatabaseDialect, string>;
  categoryNames: Record<ConnectionComponentCategory, string>;
  severityNames: Record<ConfigDiagnosticSeverity, string>;
}

export type DatabaseConnectionInspectorDiagnosticCopy = Record<string, string>;

type DatabaseConnectionInspectorCopyBundle = {
  ui: DatabaseConnectionInspectorCopy;
  diagnostics: DatabaseConnectionInspectorDiagnosticCopy;
};

const zh: DatabaseConnectionInspectorCopyBundle = {
  ui: {
    inspect: "检查",
    sample: "载入示例",
    upload: "导入连接串文件",
    clear: "清空",
    dialect: "数据库方言",
    source: "数据库连接串",
    sourcePlaceholder: "粘贴连接串；所有值默认隐藏且不会上传",
    notice:
      "所有解析均在当前浏览器完成。组件值默认隐藏；复制、下载、历史和工作区输出只包含脱敏结构。工具不会连接数据库或验证凭据。",
    results: "检查结果",
    components: "组件",
    errors: "错误",
    warnings: "警告",
    info: "提示",
    diagnostics: "诊断",
    noDiagnostics: "未发现问题。",
    empty: "选择数据库方言、输入或导入连接串后运行检查。",
    hidden: "已隐藏",
    notRetained: "原始值未保留",
    reveal: "揭示组件值",
    hide: "隐藏组件值",
    sensitive: "敏感",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
    emptyInput: "请输入数据库连接串。",
    tooLarge: "输入不能超过 512 KiB。",
    invalidText: "文件必须是有效的 UTF-8 文本。",
    invalidInput: "数据库连接串输入无效。",
    dialectNames: {
      postgresql: "PostgreSQL",
      mysql: "MySQL",
      mariadb: "MariaDB",
      sqlite: "SQLite",
      sqlserver: "SQL Server",
    },
    categoryNames: {
      endpoint: "端点",
      database: "数据库",
      authentication: "认证",
      option: "选项",
      file: "文件",
    },
    severityNames: {
      error: "错误",
      warning: "警告",
      info: "提示",
    },
  },
  diagnostics: {
    CONNECTION_DUPLICATE_KEY: "连接参数重复出现。",
    CONNECTION_EMBEDDED_PASSWORD: "连接串包含内嵌密码。",
    CONNECTION_IGNORED_CREDENTIALS: "集成安全优先于内嵌的 SQL 用户名和密码。",
    CONNECTION_IGNORED_FRAGMENT: "SQLite 会忽略 URI 片段。",
    CONNECTION_INVALID_FRAGMENT: "连接 URI 不能包含片段。",
    CONNECTION_INVALID_PERCENT_ENCODING: "百分号转义必须包含两个十六进制数字。",
    CONNECTION_INVALID_PORT: "端口必须是 1 到 65535 之间的整数。",
    CONNECTION_INVALID_SYNTAX: "连接串语法无效。",
    CONNECTION_MISSING_ENDPOINT: "首版契约要求一个网络主机。",
    CONNECTION_PERSIST_SECURITY_INFO:
      "配置允许安全敏感的连接信息在连接后继续可用。",
    CONNECTION_TLS_DISABLED: "传输加密被显式关闭或设为可选。",
    CONNECTION_TRUST_BYPASS: "服务器证书信任校验被显式绕过。",
    CONNECTION_UNCLOSED_QUOTE: "引号或花括号值没有正确闭合。",
    CONNECTION_UNKNOWN_OPTION: "该参数结构有效，但未检查其驱动专用语义。",
    CONNECTION_UNSUPPORTED_AUTHORITY:
      "SQLite file URI 的 authority 只能为空或 localhost。",
    CONNECTION_UNSUPPORTED_MULTI_HOST:
      "首版不支持多主机、故障转移或负载均衡连接串。",
    CONNECTION_UNSUPPORTED_STYLE: "连接串样式不属于所选数据库的首版契约。",
  },
};

const en: DatabaseConnectionInspectorCopyBundle = {
  ui: {
    inspect: "Inspect",
    sample: "Load sample",
    upload: "Upload connection string file",
    clear: "Clear",
    dialect: "Database dialect",
    source: "Database connection string",
    sourcePlaceholder:
      "Paste a connection string; all values stay hidden and are never uploaded",
    notice:
      "Parsing stays in this browser. Component values are hidden by default; copy, download, history, and workspace output contain only redacted structure. The tool never connects to a database or validates credentials.",
    results: "Inspection results",
    components: "Components",
    errors: "Errors",
    warnings: "Warnings",
    info: "Info",
    diagnostics: "Diagnostics",
    noDiagnostics: "No diagnostics found.",
    empty:
      "Choose a database dialect, enter or upload a connection string, then run the inspection.",
    hidden: "hidden",
    notRetained: "original value not retained",
    reveal: "Reveal component value",
    hide: "Hide component value",
    sensitive: "sensitive",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
    emptyInput: "Enter a database connection string.",
    tooLarge: "Input is limited to 512 KiB.",
    invalidText: "The file must contain valid UTF-8 text.",
    invalidInput: "Invalid database connection input.",
    dialectNames: {
      postgresql: "PostgreSQL",
      mysql: "MySQL",
      mariadb: "MariaDB",
      sqlite: "SQLite",
      sqlserver: "SQL Server",
    },
    categoryNames: {
      endpoint: "endpoint",
      database: "database",
      authentication: "authentication",
      option: "option",
      file: "file",
    },
    severityNames: {
      error: "error",
      warning: "warning",
      info: "info",
    },
  },
  diagnostics: {
    CONNECTION_DUPLICATE_KEY:
      "A connection parameter is specified more than once.",
    CONNECTION_EMBEDDED_PASSWORD:
      "The connection string contains an embedded password.",
    CONNECTION_IGNORED_CREDENTIALS:
      "Integrated security takes precedence over embedded SQL credentials.",
    CONNECTION_IGNORED_FRAGMENT: "SQLite ignores URI fragments.",
    CONNECTION_INVALID_FRAGMENT: "Connection URIs cannot contain a fragment.",
    CONNECTION_INVALID_PERCENT_ENCODING:
      "Percent escapes must contain exactly two hexadecimal digits.",
    CONNECTION_INVALID_PORT: "A port must be an integer from 1 through 65535.",
    CONNECTION_INVALID_SYNTAX: "The connection string syntax is invalid.",
    CONNECTION_MISSING_ENDPOINT:
      "The version 1 contract requires one network host.",
    CONNECTION_PERSIST_SECURITY_INFO:
      "Security-sensitive connection information is configured to remain available.",
    CONNECTION_TLS_DISABLED:
      "Transport encryption is explicitly disabled or optional.",
    CONNECTION_TRUST_BYPASS:
      "Server certificate trust validation is explicitly bypassed.",
    CONNECTION_UNCLOSED_QUOTE:
      "A quoted or braced value is not closed correctly.",
    CONNECTION_UNKNOWN_OPTION:
      "The option is structurally valid, but its driver-specific semantics were not evaluated.",
    CONNECTION_UNSUPPORTED_AUTHORITY:
      "SQLite file URI authority must be empty or localhost.",
    CONNECTION_UNSUPPORTED_MULTI_HOST:
      "Multi-host, failover, and load-balanced connection strings are outside version 1.",
    CONNECTION_UNSUPPORTED_STYLE:
      "The connection string style is outside the selected database's version 1 contract.",
  },
};

export const databaseConnectionInspectorCopyBundle: LocalizedCopy<DatabaseConnectionInspectorCopyBundle> =
  {
    zh,
    en,
  };

export function databaseConnectionInspectorCopyFor(
  locale: Locale,
): DatabaseConnectionInspectorCopy {
  return localizedCopy(locale, databaseConnectionInspectorCopyBundle).ui;
}

export function databaseConnectionInspectorDiagnosticCopyFor(
  locale: Locale,
): DatabaseConnectionInspectorDiagnosticCopy {
  return localizedCopy(locale, databaseConnectionInspectorCopyBundle)
    .diagnostics;
}
