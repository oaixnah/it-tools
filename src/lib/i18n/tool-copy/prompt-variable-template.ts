import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface PromptVariableTemplateCopy {
  render: string;
  clear: string;
  template: string;
  templatePlaceholder: string;
  variables: string;
  addVariable: string;
  removeVariable: string;
  variableName: string;
  variableValue: string;
  namePlaceholder: string;
  valuePlaceholder: string;
  syntax: string;
  limits: string;
  privacy: string;
  result: string;
  empty: string;
  used: string;
  occurrences: string;
  bytes: string;
  unused: string;
  emptyValues: string;
  copyResult: string;
  downloadResult: string;
  reportNotice: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
}

export interface PromptVariableTemplateErrorCopy {
  emptyInput: string;
  templateLimit: string;
  renderedLimit: string;
  referenceLimit: string;
  variableLimit: string;
  templateSyntax: string;
  duplicateName: string;
  invalidName: string;
  missingValue: string;
  fallback: string;
}

type PromptVariableTemplateCopyBundle = {
  ui: PromptVariableTemplateCopy;
  errors: PromptVariableTemplateErrorCopy;
};

const zh: PromptVariableTemplateCopyBundle = {
  ui: {
    render: "渲染 Prompt",
    clear: "清空",
    template: "Prompt 模板",
    templatePlaceholder: "使用 {{variable}} 插入变量…",
    variables: "变量值",
    addVariable: "添加变量",
    removeVariable: "删除变量",
    variableName: "变量名",
    variableValue: "变量值",
    namePlaceholder: "例如 language",
    valuePlaceholder: "原样插入的值",
    syntax:
      "变量名区分大小写，格式为 {{name}}；仅允许 ASCII 字母、数字和下划线，不能以数字开头，最长 64 字符。使用 \\{{ 输出字面量 {{。",
    limits:
      "模板和变量数据分别最多 1 MiB UTF-8、256 个变量、4,096 次引用；空值有效，插入时不转义或转换。",
    privacy:
      "模板、变量值与渲染结果仅保留在当前页面内存中，不上传、不进入历史或工作区。",
    result: "渲染结果",
    empty: "渲染后在此显示 Prompt。",
    used: "已用变量",
    occurrences: "引用次数",
    bytes: "结果字节",
    unused: "未使用变量",
    emptyValues: "空值",
    copyResult: "复制结果",
    downloadResult: "下载结果",
    reportNotice:
      "脱敏 JSON 报告只含计数和语法契约，不含模板、变量名、变量值或渲染结果。",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
  },
  errors: {
    emptyInput: "请输入 Prompt 模板。",
    templateLimit: "Prompt 模板不能超过 1 MiB UTF-8。",
    renderedLimit: "渲染结果不能超过 1 MiB UTF-8。",
    referenceLimit: "模板中的变量引用不能超过 4,096 次。",
    variableLimit: "变量数据不能超过 1 MiB UTF-8，且最多定义 256 个变量。",
    templateSyntax: "模板变量语法无效；请检查分隔符、变量名和空白。",
    duplicateName: "同一个变量名不能重复定义。",
    invalidName:
      "变量名无效；仅允许 ASCII 字母、数字和下划线，且不能以数字开头。",
    missingValue: "模板中有变量缺少对应值。",
    fallback: "模板或变量值包含不支持的二进制内容。",
  },
};

const en: PromptVariableTemplateCopyBundle = {
  ui: {
    render: "Render prompt",
    clear: "Clear",
    template: "Prompt template",
    templatePlaceholder: "Use {{variable}} to insert a variable…",
    variables: "Variable values",
    addVariable: "Add variable",
    removeVariable: "Remove variable",
    variableName: "Variable name",
    variableValue: "Variable value",
    namePlaceholder: "For example, language",
    valuePlaceholder: "Value inserted verbatim",
    syntax:
      "Names are case-sensitive and use {{name}}; only ASCII letters, digits, and underscores are allowed, names cannot start with a digit, and the limit is 64 characters. Use \\{{ for a literal {{.",
    limits:
      "Template and variable data are each limited to 1 MiB UTF-8, 256 variables, and 4,096 references. Empty values are valid and insertion is verbatim.",
    privacy:
      "The template, variable values, and rendered result stay only in this page's memory: no upload, history, or workspace persistence.",
    result: "Rendered prompt",
    empty: "Render to preview the prompt here.",
    used: "Variables used",
    occurrences: "References",
    bytes: "Output bytes",
    unused: "Unused variables",
    emptyValues: "Empty values",
    copyResult: "Copy result",
    downloadResult: "Download result",
    reportNotice:
      "The redacted JSON report contains only counts and the syntax contract—never the template, names, values, or rendered prompt.",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
  },
  errors: {
    emptyInput: "Enter a prompt template.",
    templateLimit: "The prompt template cannot exceed 1 MiB of UTF-8.",
    renderedLimit: "The rendered result cannot exceed 1 MiB of UTF-8.",
    referenceLimit: "Variable references in the template cannot exceed 4,096.",
    variableLimit:
      "Variable data cannot exceed 1 MiB of UTF-8, and at most 256 variables can be defined.",
    templateSyntax:
      "Invalid template variable syntax; check delimiters, variable names, and whitespace.",
    duplicateName: "The same variable name cannot be defined more than once.",
    invalidName:
      "Invalid variable name; only ASCII letters, digits, and underscores are allowed, and names cannot start with a digit.",
    missingValue: "A variable in the template is missing a value.",
    fallback:
      "The template or variable values contain unsupported binary content.",
  },
};

export const promptVariableTemplateCopyBundle: LocalizedCopy<PromptVariableTemplateCopyBundle> =
  {
    zh,
    en,
  };

export function promptVariableTemplateCopyFor(
  locale: Locale,
): PromptVariableTemplateCopy {
  return localizedCopy(locale, promptVariableTemplateCopyBundle).ui;
}

export function promptVariableTemplateErrorCopyFor(
  locale: Locale,
): PromptVariableTemplateErrorCopy {
  return localizedCopy(locale, promptVariableTemplateCopyBundle).errors;
}
