import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface DockerfileAnalyzerCopy {
  analyze: string;
  sample: string;
  upload: string;
  clear: string;
  source: string;
  sourcePlaceholder: string;
  notice: string;
  results: string;
  instructions: string;
  stages: string;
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
  global: string;
  stage: string;
  line: string;
  lines: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  emptyInput: string;
  tooLarge: string;
  invalidText: string;
  invalidInput: string;
}

export type DockerfileAnalyzerDiagnosticCopy = Record<string, string>;

type DockerfileAnalyzerCopyBundle = {
  ui: DockerfileAnalyzerCopy;
  diagnostics: DockerfileAnalyzerDiagnosticCopy;
};

const zh: DockerfileAnalyzerCopyBundle = {
  ui: {
    analyze: "分析",
    sample: "载入示例",
    upload: "导入 Dockerfile",
    clear: "清空",
    source: "Dockerfile 输入",
    sourcePlaceholder: "粘贴 Dockerfile；内容不会上传",
    notice:
      "静态分析仅在当前浏览器完成，不会构建镜像。所有指令参数默认隐藏，复制、下载、历史和工作区输出不包含原始参数。",
    results: "分析结果",
    instructions: "指令",
    stages: "阶段",
    errors: "错误",
    warnings: "警告",
    info: "提示",
    diagnostics: "诊断",
    noDiagnostics: "未发现问题。",
    empty: "输入或导入 Dockerfile 后运行分析。",
    hidden: "已隐藏",
    notRetained: "历史未保留原参数",
    reveal: "揭示指令参数",
    hide: "隐藏指令参数",
    sensitive: "疑似敏感",
    global: "全局",
    stage: "阶段",
    line: "行",
    lines: "行",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
    emptyInput: "请输入 Dockerfile 内容。",
    tooLarge: "输入不能超过 512 KiB。",
    invalidText: "文件必须是有效的 UTF-8 文本。",
    invalidInput: "Dockerfile 输入无效。",
  },
  diagnostics: {
    DOCKERFILE_NO_FROM: "Dockerfile 至少需要一条 FROM 指令。",
    DOCKERFILE_INSTRUCTION_BEFORE_FROM: "首条 FROM 之前只能出现 ARG 指令。",
    DOCKERFILE_EMPTY_ARGUMENT: "Dockerfile 指令需要参数。",
    DOCKERFILE_DANGLING_CONTINUATION: "最后一条指令的续行符后没有下一行。",
    DOCKERFILE_UNTERMINATED_HEREDOC: "here-document 缺少结束分隔符。",
    DOCKERFILE_INVALID_FROM: "FROM 必须包含一个镜像和可选的阶段别名。",
    DOCKERFILE_UNKNOWN_INSTRUCTION: "标准分析器无法识别该指令。",
    DOCKERFILE_DUPLICATE_STAGE_ALIAS: "构建阶段别名被重复声明。",
    DOCKERFILE_DUPLICATE_RUNTIME_INSTRUCTION:
      "该阶段中只有最后一条同类运行时指令会生效。",
    DOCKERFILE_SECRET_IN_ARG_OR_ENV:
      "ARG 或 ENV 可能包含密钥，报告中始终脱敏。",
    DOCKERFILE_UNTAGGED_BASE_IMAGE: "基础镜像没有显式标签或摘要。",
    DOCKERFILE_LATEST_BASE_IMAGE: "基础镜像使用可变的 latest 标签。",
    DOCKERFILE_ROOT_USER: "最终阶段显式选择了 root 用户。",
    DOCKERFILE_REMOTE_ADD: "应审查远程 ADD 来源并验证完整性。",
    DOCKERFILE_APT_UPDATE_SEPARATE:
      "请在同一条 RUN 中组合 apt-get update 与 apt-get install。",
    DOCKERFILE_UNPINNED_BASE_IMAGE: "带标签的基础镜像未按摘要固定。",
    DOCKERFILE_DYNAMIC_BASE_IMAGE: "基础镜像由变量提供，无法静态确认。",
    DOCKERFILE_MISSING_FINAL_USER: "最终阶段未显式选择非 root 用户。",
    DOCKERFILE_ADD_PREFER_COPY: "不需要解压或远程获取时，使用 COPY 更清晰。",
    DOCKERFILE_RELATIVE_WORKDIR: "使用绝对 WORKDIR 可获得可预测的路径解析。",
    DOCKERFILE_SHELL_FORM_RUNTIME: "Exec 形式可提供更可预测的信号与参数处理。",
  },
};

const en: DockerfileAnalyzerCopyBundle = {
  ui: {
    analyze: "Analyze",
    sample: "Load sample",
    upload: "Upload Dockerfile",
    clear: "Clear",
    source: "Dockerfile input",
    sourcePlaceholder: "Paste a Dockerfile; content is never uploaded",
    notice:
      "Static analysis stays in this browser and never builds an image. All instruction arguments are hidden by default, and copy, download, history, and workspace output contain no original arguments.",
    results: "Analysis results",
    instructions: "Instructions",
    stages: "Stages",
    errors: "Errors",
    warnings: "Warnings",
    info: "Info",
    diagnostics: "Diagnostics",
    noDiagnostics: "No diagnostics found.",
    empty: "Enter or upload a Dockerfile, then run the analysis.",
    hidden: "hidden",
    notRetained: "original argument not retained",
    reveal: "Reveal instruction argument",
    hide: "Hide instruction argument",
    sensitive: "possibly sensitive",
    global: "global",
    stage: "stage",
    line: "line",
    lines: "lines",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
    emptyInput: "Enter Dockerfile content.",
    tooLarge: "Input is limited to 512 KiB.",
    invalidText: "The file must contain valid UTF-8 text.",
    invalidInput: "Invalid Dockerfile input.",
  },
  diagnostics: {
    DOCKERFILE_NO_FROM: "A Dockerfile requires at least one FROM instruction.",
    DOCKERFILE_INSTRUCTION_BEFORE_FROM:
      "Only ARG may appear before the first FROM instruction.",
    DOCKERFILE_EMPTY_ARGUMENT: "Dockerfile instructions require an argument.",
    DOCKERFILE_DANGLING_CONTINUATION:
      "The final instruction has a continuation without another line.",
    DOCKERFILE_UNTERMINATED_HEREDOC:
      "A here-document is missing its closing delimiter.",
    DOCKERFILE_INVALID_FROM:
      "FROM must contain one image and an optional stage alias.",
    DOCKERFILE_UNKNOWN_INSTRUCTION:
      "The instruction is not recognized by the standard analyzer.",
    DOCKERFILE_DUPLICATE_STAGE_ALIAS:
      "A build stage alias is declared more than once.",
    DOCKERFILE_DUPLICATE_RUNTIME_INSTRUCTION:
      "Only the final instruction of this type takes effect in the stage.",
    DOCKERFILE_SECRET_IN_ARG_OR_ENV:
      "ARG or ENV may contain a secret and is always redacted from reports.",
    DOCKERFILE_UNTAGGED_BASE_IMAGE:
      "The base image has no explicit tag or digest.",
    DOCKERFILE_LATEST_BASE_IMAGE: "The base image uses the mutable latest tag.",
    DOCKERFILE_ROOT_USER: "The final stage explicitly selects the root user.",
    DOCKERFILE_REMOTE_ADD:
      "Remote ADD sources should be reviewed and integrity-checked.",
    DOCKERFILE_APT_UPDATE_SEPARATE:
      "Combine apt-get update and apt-get install in the same RUN instruction.",
    DOCKERFILE_UNPINNED_BASE_IMAGE:
      "The tagged base image is not pinned by digest.",
    DOCKERFILE_DYNAMIC_BASE_IMAGE:
      "The base image is dynamic and cannot be verified statically.",
    DOCKERFILE_MISSING_FINAL_USER:
      "The final stage does not explicitly select a non-root user.",
    DOCKERFILE_ADD_PREFER_COPY:
      "COPY is clearer when archive extraction or remote fetching is not needed.",
    DOCKERFILE_RELATIVE_WORKDIR:
      "Use an absolute WORKDIR for predictable path resolution.",
    DOCKERFILE_SHELL_FORM_RUNTIME:
      "Exec form provides more predictable signal and argument handling.",
  },
};

export const dockerfileAnalyzerCopyBundle: LocalizedCopy<DockerfileAnalyzerCopyBundle> =
  { zh, en };

export function dockerfileAnalyzerCopyFor(
  locale: Locale,
): DockerfileAnalyzerCopy {
  return localizedCopy(locale, dockerfileAnalyzerCopyBundle).ui;
}

export function dockerfileAnalyzerDiagnosticCopyFor(
  locale: Locale,
): DockerfileAnalyzerDiagnosticCopy {
  return localizedCopy(locale, dockerfileAnalyzerCopyBundle).diagnostics;
}
