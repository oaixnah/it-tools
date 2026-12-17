import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface DockerComposeAnalyzerCopy {
  analyze: string;
  sample: string;
  upload: string;
  clear: string;
  source: string;
  sourcePlaceholder: string;
  notice: string;
  results: string;
  services: string;
  resources: string;
  fields: string;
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
  line: string;
  copyReport: string;
  downloadReport: string;
  downloaded: string;
  emptyInput: string;
  tooLarge: string;
  invalidText: string;
  invalidInput: string;
}

export type DockerComposeAnalyzerDiagnosticCopy = Record<string, string>;

type DockerComposeAnalyzerCopyBundle = {
  ui: DockerComposeAnalyzerCopy;
  diagnostics: DockerComposeAnalyzerDiagnosticCopy;
};

const zh: DockerComposeAnalyzerCopyBundle = {
  ui: {
    analyze: "分析",
    sample: "载入示例",
    upload: "导入 Compose 文件",
    clear: "清空",
    source: "Docker Compose YAML 输入",
    sourcePlaceholder: "粘贴 compose.yaml；内容不会上传",
    notice:
      "静态分析仅在当前浏览器完成，不会运行 Compose、读取引用文件或拉取镜像。所有标量值默认隐藏，复制、下载、历史和工作区输出始终脱敏。",
    results: "分析结果",
    services: "服务",
    resources: "资源",
    fields: "字段",
    errors: "错误",
    warnings: "警告",
    info: "提示",
    diagnostics: "诊断",
    noDiagnostics: "未发现问题。",
    empty: "输入或导入 Compose YAML 后运行分析。",
    hidden: "已隐藏",
    notRetained: "历史未保留原值",
    reveal: "揭示字段值",
    hide: "隐藏字段值",
    sensitive: "疑似敏感",
    line: "行",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
    emptyInput: "请输入 Compose YAML。",
    tooLarge: "输入不能超过 512 KiB。",
    invalidText: "文件必须是有效的 UTF-8 文本。",
    invalidInput: "Compose YAML 输入无效。",
  },
  diagnostics: {
    COMPOSE_VERSION_OBSOLETE: "当前 Compose 规范已不再需要顶层 version 字段。",
    COMPOSE_MISSING_SERVICES: "Compose 文档需要 services 映射。",
    COMPOSE_SERVICES_NOT_MAPPING: "services 必须是映射。",
    COMPOSE_EMPTY_SERVICES: "services 至少需要定义一个服务。",
    COMPOSE_SERVICE_NOT_MAPPING: "每个服务定义都必须是映射。",
    COMPOSE_RESOURCE_SECTION_NOT_MAPPING: "顶层资源区必须是映射。",
    COMPOSE_RESOURCE_NOT_MAPPING: "资源定义必须为空或使用映射。",
    COMPOSE_SERVICE_MISSING_SOURCE:
      "服务未声明 image、build、provider 或 extends 来源。",
    COMPOSE_UNTAGGED_IMAGE: "镜像没有显式标签或摘要。",
    COMPOSE_LATEST_IMAGE: "镜像使用可变的 latest 标签。",
    COMPOSE_UNPINNED_IMAGE: "带标签的镜像未按摘要固定。",
    COMPOSE_DYNAMIC_IMAGE: "镜像引用使用插值，无法静态确认。",
    COMPOSE_PRIVILEGED_SERVICE: "服务请求了特权容器访问。",
    COMPOSE_HOST_NAMESPACE: "服务与主机共享命名空间。",
    COMPOSE_HOST_NETWORK_PORTS: "host 网络模式不能与端口映射同时使用。",
    COMPOSE_DOCKER_SOCKET_MOUNT: "服务挂载了 Docker socket，可能控制容器引擎。",
    COMPOSE_UNKNOWN_DEPENDENCY: "服务引用了未定义的依赖服务。",
    COMPOSE_UNKNOWN_NETWORK: "服务引用了未定义的网络。",
    COMPOSE_UNKNOWN_VOLUME: "服务引用了未定义的命名卷。",
    COMPOSE_UNKNOWN_SECRET: "服务引用了未定义的 Secret。",
    COMPOSE_UNKNOWN_CONFIG: "服务引用了未定义的 Config。",
    COMPOSE_SENSITIVE_ENVIRONMENT: "疑似敏感的环境变量被直接赋值。",
    COMPOSE_NON_STRING_ENVIRONMENT_VALUE:
      "请为环境变量值加引号，确保其保持字符串。",
    COMPOSE_UNQUOTED_PORT: "请为端口映射加引号，避免 YAML 数字转换。",
    COMPOSE_PUBLIC_PORT_BINDING:
      "发布端口未限制为回环地址，可能绑定所有网络接口。",
    COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED:
      "本地静态分析不会解析插值、引用文件或远程上下文。",
  },
};

const en: DockerComposeAnalyzerCopyBundle = {
  ui: {
    analyze: "Analyze",
    sample: "Load sample",
    upload: "Upload Compose file",
    clear: "Clear",
    source: "Docker Compose YAML input",
    sourcePlaceholder: "Paste compose.yaml; content is never uploaded",
    notice:
      "Static analysis stays in this browser and never runs Compose, reads referenced files, or pulls images. All scalar values are hidden by default, and copy, download, history, and workspace output are always redacted.",
    results: "Analysis results",
    services: "Services",
    resources: "Resources",
    fields: "Fields",
    errors: "Errors",
    warnings: "Warnings",
    info: "Info",
    diagnostics: "Diagnostics",
    noDiagnostics: "No diagnostics found.",
    empty: "Enter or upload Compose YAML, then run the analysis.",
    hidden: "hidden",
    notRetained: "original value not retained",
    reveal: "Reveal field value",
    hide: "Hide field value",
    sensitive: "possibly sensitive",
    line: "line",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
    emptyInput: "Enter Docker Compose YAML.",
    tooLarge: "Input is limited to 512 KiB.",
    invalidText: "The file must contain valid UTF-8 text.",
    invalidInput: "Invalid Compose YAML input.",
  },
  diagnostics: {
    COMPOSE_VERSION_OBSOLETE:
      "The current Compose Specification no longer requires a top-level version field.",
    COMPOSE_MISSING_SERVICES: "A Compose document requires a services mapping.",
    COMPOSE_SERVICES_NOT_MAPPING: "The services field must be a mapping.",
    COMPOSE_EMPTY_SERVICES:
      "The services mapping must define at least one service.",
    COMPOSE_SERVICE_NOT_MAPPING: "Each service definition must be a mapping.",
    COMPOSE_RESOURCE_SECTION_NOT_MAPPING:
      "Top-level resource sections must be mappings.",
    COMPOSE_RESOURCE_NOT_MAPPING:
      "Resource definitions must be empty or mappings.",
    COMPOSE_SERVICE_MISSING_SOURCE:
      "The service has no image, build, provider, or extends source.",
    COMPOSE_UNTAGGED_IMAGE: "The image has no explicit tag or digest.",
    COMPOSE_LATEST_IMAGE: "The image uses the mutable latest tag.",
    COMPOSE_UNPINNED_IMAGE: "The tagged image is not pinned by digest.",
    COMPOSE_DYNAMIC_IMAGE:
      "The image reference uses interpolation and cannot be verified statically.",
    COMPOSE_PRIVILEGED_SERVICE:
      "The service requests privileged container access.",
    COMPOSE_HOST_NAMESPACE: "The service shares a host namespace.",
    COMPOSE_HOST_NETWORK_PORTS:
      "Port mappings cannot be combined with host network mode.",
    COMPOSE_DOCKER_SOCKET_MOUNT:
      "The service mounts a Docker socket and may control the container engine.",
    COMPOSE_UNKNOWN_DEPENDENCY:
      "The service references an undefined dependency.",
    COMPOSE_UNKNOWN_NETWORK: "The service references an undefined network.",
    COMPOSE_UNKNOWN_VOLUME: "The service references an undefined named volume.",
    COMPOSE_UNKNOWN_SECRET: "The service references an undefined secret.",
    COMPOSE_UNKNOWN_CONFIG: "The service references an undefined config.",
    COMPOSE_SENSITIVE_ENVIRONMENT:
      "A possibly sensitive environment variable is assigned directly.",
    COMPOSE_NON_STRING_ENVIRONMENT_VALUE:
      "Quote environment values so they remain strings.",
    COMPOSE_UNQUOTED_PORT:
      "Quote port mappings to avoid YAML numeric coercion.",
    COMPOSE_PUBLIC_PORT_BINDING:
      "The published port has no loopback host IP and may bind on every interface.",
    COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED:
      "Interpolation and referenced files or remote contexts are not resolved by this local static analysis.",
  },
};

export const dockerComposeAnalyzerCopyBundle: LocalizedCopy<DockerComposeAnalyzerCopyBundle> =
  { zh, en };

export function dockerComposeAnalyzerCopyFor(
  locale: Locale,
): DockerComposeAnalyzerCopy {
  return localizedCopy(locale, dockerComposeAnalyzerCopyBundle).ui;
}

export function dockerComposeAnalyzerDiagnosticCopyFor(
  locale: Locale,
): DockerComposeAnalyzerDiagnosticCopy {
  return localizedCopy(locale, dockerComposeAnalyzerCopyBundle).diagnostics;
}
