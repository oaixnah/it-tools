import type { Locale } from "../config";
import { localizedCopy, type LocalizedCopy } from "../copy";

export interface KubernetesManifestAnalyzerCopy {
  analyze: string;
  sample: string;
  upload: string;
  clear: string;
  source: string;
  sourcePlaceholder: string;
  notice: string;
  results: string;
  documents: string;
  resources: string;
  workloads: string;
  services: string;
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

export type KubernetesManifestAnalyzerDiagnosticCopy = Record<string, string>;

type KubernetesManifestAnalyzerCopyBundle = {
  ui: KubernetesManifestAnalyzerCopy;
  diagnostics: KubernetesManifestAnalyzerDiagnosticCopy;
};

const zh: KubernetesManifestAnalyzerCopyBundle = {
  ui: {
    analyze: "分析",
    sample: "载入示例",
    upload: "导入 Kubernetes 文件",
    clear: "清空",
    source: "Kubernetes YAML 输入",
    sourcePlaceholder: "粘贴 Kubernetes YAML；内容不会上传",
    notice:
      "静态分析仅在当前浏览器完成，不会连接集群、执行清单、解析 Helm/Kustomize 或下载 Schema。所有标量值默认隐藏，复制、下载、历史和工作区输出始终脱敏。",
    results: "分析结果",
    documents: "文档",
    resources: "资源",
    workloads: "工作负载",
    services: "Services",
    fields: "字段",
    errors: "错误",
    warnings: "警告",
    info: "提示",
    diagnostics: "诊断",
    noDiagnostics: "未发现问题。",
    empty: "输入或导入 Kubernetes YAML 后运行分析。",
    hidden: "已隐藏",
    notRetained: "历史未保留原值",
    reveal: "揭示字段值",
    hide: "隐藏字段值",
    sensitive: "疑似敏感",
    line: "行",
    copyReport: "复制脱敏报告",
    downloadReport: "下载脱敏报告",
    downloaded: "已开始下载",
    emptyInput: "请输入 Kubernetes YAML。",
    tooLarge: "输入不能超过 512 KiB。",
    invalidText: "文件必须是有效的 UTF-8 文本。",
    invalidInput: "Kubernetes YAML 输入无效。",
  },
  diagnostics: {
    K8S_MISSING_API_VERSION: "资源需要非空的 apiVersion 字符串。",
    K8S_MISSING_KIND: "资源需要非空的 kind 字符串。",
    K8S_METADATA_NOT_MAPPING: "资源需要 metadata 映射。",
    K8S_MISSING_METADATA_NAME: "资源 metadata 需要非空的 name 字符串。",
    K8S_DUPLICATE_RESOURCE: "清单包含重复的资源身份。",
    K8S_MISSING_POD_SPEC: "工作负载需要 Pod 规格。",
    K8S_MISSING_CONTAINERS: "Pod 规格至少需要一个容器。",
    K8S_CONTAINERS_NOT_SEQUENCE: "容器集合必须是序列。",
    K8S_CONTAINER_NOT_MAPPING: "容器条目必须是映射。",
    K8S_CONTAINER_MISSING_NAME: "每个容器都需要非空名称。",
    K8S_CONTAINER_MISSING_IMAGE: "每个容器都需要非空镜像引用。",
    K8S_DYNAMIC_IMAGE: "镜像包含模板表达式，无法静态确认。",
    K8S_UNTAGGED_IMAGE: "镜像没有显式标签或摘要。",
    K8S_LATEST_IMAGE: "镜像使用可变的 latest 标签。",
    K8S_UNPINNED_IMAGE: "带标签的镜像未按摘要固定。",
    K8S_PRIVILEGED_CONTAINER: "容器请求了特权访问。",
    K8S_PRIVILEGE_ESCALATION: "容器显式允许提权。",
    K8S_ROOT_USER: "Pod 或容器显式以用户 0 运行。",
    K8S_DANGEROUS_CAPABILITY: "容器添加了高影响 Linux capability。",
    K8S_SENSITIVE_ENV_VALUE: "疑似敏感的环境变量被直接赋值。",
    K8S_HOST_NAMESPACE: "Pod 与主机共享命名空间。",
    K8S_HOST_PATH_VOLUME: "Pod 挂载了主机文件系统路径。",
    K8S_SERVICE_SPEC_NOT_MAPPING: "Service 需要 spec 映射。",
    K8S_SERVICE_MISSING_SELECTOR: "Service 没有 selector，需要单独管理端点。",
    K8S_SERVICE_SELECTOR_NOT_MAPPING: "Service selector 必须是映射。",
    K8S_SERVICE_MISSING_PORTS: "Service 至少需要一个端口。",
    K8S_SERVICE_PORT_INVALID: "每个 Service 端口都需要数值 port 字段。",
    K8S_SERVICE_EXTERNAL_EXPOSURE: "此 Service 类型可能向集群外暴露工作负载。",
    K8S_CONFIG_DATA_NOT_MAPPING: "配置数据字段必须是映射。",
    K8S_SENSITIVE_CONFIG_MAP_KEY:
      "ConfigMap 包含疑似敏感键，请考虑使用 Secret。",
    K8S_EXTERNAL_CONTEXT_UNRESOLVED:
      "本地静态分析不会解析模板表达式或外部上下文。",
  },
};

const en: KubernetesManifestAnalyzerCopyBundle = {
  ui: {
    analyze: "Analyze",
    sample: "Load sample",
    upload: "Upload Kubernetes file",
    clear: "Clear",
    source: "Kubernetes YAML input",
    sourcePlaceholder: "Paste Kubernetes YAML; content is never uploaded",
    notice:
      "Static analysis stays in this browser and never connects to a cluster, applies manifests, evaluates Helm/Kustomize, or downloads schemas. All scalar values are hidden by default, and copy, download, history, and workspace output are always redacted.",
    results: "Analysis results",
    documents: "Documents",
    resources: "Resources",
    workloads: "Workloads",
    services: "Services",
    fields: "Fields",
    errors: "Errors",
    warnings: "Warnings",
    info: "Info",
    diagnostics: "Diagnostics",
    noDiagnostics: "No diagnostics found.",
    empty: "Enter or upload Kubernetes YAML, then run the analysis.",
    hidden: "hidden",
    notRetained: "original value not retained",
    reveal: "Reveal field value",
    hide: "Hide field value",
    sensitive: "possibly sensitive",
    line: "line",
    copyReport: "Copy redacted report",
    downloadReport: "Download redacted report",
    downloaded: "Download started",
    emptyInput: "Enter Kubernetes YAML.",
    tooLarge: "Input is limited to 512 KiB.",
    invalidText: "The file must contain valid UTF-8 text.",
    invalidInput: "Invalid Kubernetes YAML input.",
  },
  diagnostics: {
    K8S_MISSING_API_VERSION:
      "A resource requires a non-empty apiVersion string.",
    K8S_MISSING_KIND: "A resource requires a non-empty kind string.",
    K8S_METADATA_NOT_MAPPING: "A resource requires a metadata mapping.",
    K8S_MISSING_METADATA_NAME:
      "Resource metadata requires a non-empty name string.",
    K8S_DUPLICATE_RESOURCE:
      "The manifest contains a duplicate resource identity.",
    K8S_MISSING_POD_SPEC: "The workload requires a Pod specification.",
    K8S_MISSING_CONTAINERS:
      "The Pod specification requires at least one container.",
    K8S_CONTAINERS_NOT_SEQUENCE: "Container collections must be sequences.",
    K8S_CONTAINER_NOT_MAPPING: "Container entries must be mappings.",
    K8S_CONTAINER_MISSING_NAME: "Each container requires a non-empty name.",
    K8S_CONTAINER_MISSING_IMAGE:
      "Each container requires a non-empty image reference.",
    K8S_DYNAMIC_IMAGE:
      "The image contains a template expression and cannot be verified statically.",
    K8S_UNTAGGED_IMAGE: "The image has no explicit tag or digest.",
    K8S_LATEST_IMAGE: "The image uses the mutable latest tag.",
    K8S_UNPINNED_IMAGE: "The tagged image is not pinned by digest.",
    K8S_PRIVILEGED_CONTAINER: "The container requests privileged access.",
    K8S_PRIVILEGE_ESCALATION:
      "The container explicitly allows privilege escalation.",
    K8S_ROOT_USER: "The Pod or container explicitly runs as user 0.",
    K8S_DANGEROUS_CAPABILITY:
      "The container adds a high-impact Linux capability.",
    K8S_SENSITIVE_ENV_VALUE:
      "A possibly sensitive environment variable is assigned directly.",
    K8S_HOST_NAMESPACE: "The Pod shares a host namespace.",
    K8S_HOST_PATH_VOLUME: "The Pod mounts a path from the host filesystem.",
    K8S_SERVICE_SPEC_NOT_MAPPING: "A Service requires a spec mapping.",
    K8S_SERVICE_MISSING_SELECTOR:
      "The Service has no selector; endpoints must be managed separately.",
    K8S_SERVICE_SELECTOR_NOT_MAPPING: "A Service selector must be a mapping.",
    K8S_SERVICE_MISSING_PORTS: "A Service requires at least one port.",
    K8S_SERVICE_PORT_INVALID:
      "Each Service port requires a numeric port field.",
    K8S_SERVICE_EXTERNAL_EXPOSURE:
      "The Service type can expose workloads outside the cluster.",
    K8S_CONFIG_DATA_NOT_MAPPING: "Configuration data fields must be mappings.",
    K8S_SENSITIVE_CONFIG_MAP_KEY:
      "The ConfigMap contains a possibly sensitive key; consider a Secret.",
    K8S_EXTERNAL_CONTEXT_UNRESOLVED:
      "Template expressions and external context are not resolved locally.",
  },
};

export const kubernetesManifestAnalyzerCopyBundle: LocalizedCopy<KubernetesManifestAnalyzerCopyBundle> =
  { zh, en };

export function kubernetesManifestAnalyzerCopyFor(
  locale: Locale,
): KubernetesManifestAnalyzerCopy {
  return localizedCopy(locale, kubernetesManifestAnalyzerCopyBundle).ui;
}

export function kubernetesManifestAnalyzerDiagnosticCopyFor(
  locale: Locale,
): KubernetesManifestAnalyzerDiagnosticCopy {
  return localizedCopy(locale, kubernetesManifestAnalyzerCopyBundle)
    .diagnostics;
}
