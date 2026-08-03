"use client";

import {
  Clipboard,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileUp,
  Play,
  ShieldCheck,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { WorkspaceCodeEditor as CodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  inspectKubernetesManifest,
  maximumKubernetesInputBytes,
  redactKubernetesInspection,
} from "@/lib/tools/kubernetes/transform";
import type {
  KubernetesInspection,
  RedactedKubernetesInspection,
} from "@/lib/tools/kubernetes/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import type { StrictTextFilePolicy } from "@/lib/tools/text/file-import";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import {
  strictTextFileErrorMessage,
  TextFileOverwriteDialog,
  useStrictTextFileImport,
} from "../text/strict-text-file-import";
import { copyText, downloadText } from "../text/text-tool-shared";

const sample = [
  "apiVersion: apps/v1",
  "kind: Deployment",
  "metadata:",
  "  name: web",
  "spec:",
  "  template:",
  "    spec:",
  "      containers:",
  "        - name: web",
  "          image: nginx:1.27-alpine",
  "          securityContext:",
  "            allowPrivilegeEscalation: false",
  "---",
  "apiVersion: v1",
  "kind: Service",
  "metadata:",
  "  name: web",
  "spec:",
  "  selector:",
  "    app: web",
  "  ports:",
  "    - port: 80",
].join("\n");

const filePolicy = {
  extensions: [".yaml", ".yml"],
  mimeTypes: ["application/yaml", "text/yaml", "text/plain"],
} as const satisfies StrictTextFilePolicy;

const diagnosticCopy: Record<string, { zh: string; en: string }> = {
  K8S_MISSING_API_VERSION: {
    zh: "资源需要非空的 apiVersion 字符串。",
    en: "A resource requires a non-empty apiVersion string.",
  },
  K8S_MISSING_KIND: {
    zh: "资源需要非空的 kind 字符串。",
    en: "A resource requires a non-empty kind string.",
  },
  K8S_METADATA_NOT_MAPPING: {
    zh: "资源需要 metadata 映射。",
    en: "A resource requires a metadata mapping.",
  },
  K8S_MISSING_METADATA_NAME: {
    zh: "资源 metadata 需要非空的 name 字符串。",
    en: "Resource metadata requires a non-empty name string.",
  },
  K8S_DUPLICATE_RESOURCE: {
    zh: "清单包含重复的资源身份。",
    en: "The manifest contains a duplicate resource identity.",
  },
  K8S_MISSING_POD_SPEC: {
    zh: "工作负载需要 Pod 规格。",
    en: "The workload requires a Pod specification.",
  },
  K8S_MISSING_CONTAINERS: {
    zh: "Pod 规格至少需要一个容器。",
    en: "The Pod specification requires at least one container.",
  },
  K8S_CONTAINERS_NOT_SEQUENCE: {
    zh: "容器集合必须是序列。",
    en: "Container collections must be sequences.",
  },
  K8S_CONTAINER_NOT_MAPPING: {
    zh: "容器条目必须是映射。",
    en: "Container entries must be mappings.",
  },
  K8S_CONTAINER_MISSING_NAME: {
    zh: "每个容器都需要非空名称。",
    en: "Each container requires a non-empty name.",
  },
  K8S_CONTAINER_MISSING_IMAGE: {
    zh: "每个容器都需要非空镜像引用。",
    en: "Each container requires a non-empty image reference.",
  },
  K8S_DYNAMIC_IMAGE: {
    zh: "镜像包含模板表达式，无法静态确认。",
    en: "The image contains a template expression and cannot be verified statically.",
  },
  K8S_UNTAGGED_IMAGE: {
    zh: "镜像没有显式标签或摘要。",
    en: "The image has no explicit tag or digest.",
  },
  K8S_LATEST_IMAGE: {
    zh: "镜像使用可变的 latest 标签。",
    en: "The image uses the mutable latest tag.",
  },
  K8S_UNPINNED_IMAGE: {
    zh: "带标签的镜像未按摘要固定。",
    en: "The tagged image is not pinned by digest.",
  },
  K8S_PRIVILEGED_CONTAINER: {
    zh: "容器请求了特权访问。",
    en: "The container requests privileged access.",
  },
  K8S_PRIVILEGE_ESCALATION: {
    zh: "容器显式允许提权。",
    en: "The container explicitly allows privilege escalation.",
  },
  K8S_ROOT_USER: {
    zh: "Pod 或容器显式以用户 0 运行。",
    en: "The Pod or container explicitly runs as user 0.",
  },
  K8S_DANGEROUS_CAPABILITY: {
    zh: "容器添加了高影响 Linux capability。",
    en: "The container adds a high-impact Linux capability.",
  },
  K8S_SENSITIVE_ENV_VALUE: {
    zh: "疑似敏感的环境变量被直接赋值。",
    en: "A possibly sensitive environment variable is assigned directly.",
  },
  K8S_HOST_NAMESPACE: {
    zh: "Pod 与主机共享命名空间。",
    en: "The Pod shares a host namespace.",
  },
  K8S_HOST_PATH_VOLUME: {
    zh: "Pod 挂载了主机文件系统路径。",
    en: "The Pod mounts a path from the host filesystem.",
  },
  K8S_SERVICE_SPEC_NOT_MAPPING: {
    zh: "Service 需要 spec 映射。",
    en: "A Service requires a spec mapping.",
  },
  K8S_SERVICE_MISSING_SELECTOR: {
    zh: "Service 没有 selector，需要单独管理端点。",
    en: "The Service has no selector; endpoints must be managed separately.",
  },
  K8S_SERVICE_SELECTOR_NOT_MAPPING: {
    zh: "Service selector 必须是映射。",
    en: "A Service selector must be a mapping.",
  },
  K8S_SERVICE_MISSING_PORTS: {
    zh: "Service 至少需要一个端口。",
    en: "A Service requires at least one port.",
  },
  K8S_SERVICE_PORT_INVALID: {
    zh: "每个 Service 端口都需要数值 port 字段。",
    en: "Each Service port requires a numeric port field.",
  },
  K8S_SERVICE_EXTERNAL_EXPOSURE: {
    zh: "此 Service 类型可能向集群外暴露工作负载。",
    en: "The Service type can expose workloads outside the cluster.",
  },
  K8S_CONFIG_DATA_NOT_MAPPING: {
    zh: "配置数据字段必须是映射。",
    en: "Configuration data fields must be mappings.",
  },
  K8S_SENSITIVE_CONFIG_MAP_KEY: {
    zh: "ConfigMap 包含疑似敏感键，请考虑使用 Secret。",
    en: "The ConfigMap contains a possibly sensitive key; consider a Secret.",
  },
  K8S_EXTERNAL_CONTEXT_UNRESOLVED: {
    zh: "本地静态分析不会解析模板表达式或外部上下文。",
    en: "Template expressions and external context are not resolved locally.",
  },
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    analyze: zh ? "分析" : "Analyze",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入 Kubernetes 文件" : "Upload Kubernetes file",
    clear: zh ? "清空" : "Clear",
    source: zh ? "Kubernetes YAML 输入" : "Kubernetes YAML input",
    sourcePlaceholder: zh
      ? "粘贴 Kubernetes YAML；内容不会上传"
      : "Paste Kubernetes YAML; content is never uploaded",
    notice: zh
      ? "静态分析仅在当前浏览器完成，不会连接集群、执行清单、解析 Helm/Kustomize 或下载 Schema。所有标量值默认隐藏，复制、下载、历史和工作区输出始终脱敏。"
      : "Static analysis stays in this browser and never connects to a cluster, applies manifests, evaluates Helm/Kustomize, or downloads schemas. All scalar values are hidden by default, and copy, download, history, and workspace output are always redacted.",
    results: zh ? "分析结果" : "Analysis results",
    documents: zh ? "文档" : "Documents",
    resources: zh ? "资源" : "Resources",
    workloads: zh ? "工作负载" : "Workloads",
    services: "Services",
    fields: zh ? "字段" : "Fields",
    errors: zh ? "错误" : "Errors",
    warnings: zh ? "警告" : "Warnings",
    info: zh ? "提示" : "Info",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh ? "未发现问题。" : "No diagnostics found.",
    empty: zh
      ? "输入或导入 Kubernetes YAML 后运行分析。"
      : "Enter or upload Kubernetes YAML, then run the analysis.",
    hidden: zh ? "已隐藏" : "hidden",
    notRetained: zh ? "历史未保留原值" : "original value not retained",
    reveal: zh ? "揭示字段值" : "Reveal field value",
    hide: zh ? "隐藏字段值" : "Hide field value",
    sensitive: zh ? "疑似敏感" : "possibly sensitive",
    line: zh ? "行" : "line",
    copyReport: zh ? "复制脱敏报告" : "Copy redacted report",
    downloadReport: zh ? "下载脱敏报告" : "Download redacted report",
    copyFailed: zh ? "复制失败" : "Copy failed",
    downloaded: zh ? "已开始下载" : "Download started",
    emptyInput: zh ? "请输入 Kubernetes YAML。" : "Enter Kubernetes YAML.",
    tooLarge: zh ? "输入不能超过 512 KiB。" : "Input is limited to 512 KiB.",
    invalidText: zh
      ? "文件必须是有效的 UTF-8 文本。"
      : "The file must contain valid UTF-8 text.",
    invalidInput: zh
      ? "Kubernetes YAML 输入无效。"
      : "Invalid Kubernetes YAML input.",
  };
}

function isRedactedInspection(
  value: unknown,
): value is RedactedKubernetesInspection {
  if (!value || typeof value !== "object") return false;
  const inspection = value as Partial<RedactedKubernetesInspection>;
  return (
    typeof inspection.documentCount === "number" &&
    Array.isArray(inspection.resources) &&
    inspection.resources.every(
      (resource) =>
        resource &&
        typeof resource.document === "number" &&
        typeof resource.line === "number" &&
        typeof resource.containerCount === "number" &&
        ["workload", "service", "config-map", "secret", "other"].includes(
          resource.category,
        ) &&
        !("apiVersion" in resource) &&
        !("kind" in resource) &&
        !("name" in resource) &&
        !("namespace" in resource),
    ) &&
    Array.isArray(inspection.containers) &&
    inspection.containers.every(
      (container) =>
        container &&
        typeof container.document === "number" &&
        typeof container.index === "number" &&
        typeof container.line === "number" &&
        ["container", "init-container", "ephemeral-container"].includes(
          container.role,
        ) &&
        !("resourceKind" in container),
    ) &&
    Array.isArray(inspection.fields) &&
    inspection.fields.every(
      (field) =>
        field &&
        typeof field.path === "string" &&
        typeof field.label === "string" &&
        typeof field.line === "number" &&
        typeof field.column === "number" &&
        typeof field.sensitive === "boolean" &&
        !("value" in field),
    ) &&
    Array.isArray(inspection.diagnostics) &&
    typeof inspection.report === "string" &&
    Boolean(inspection.summary) &&
    typeof inspection.summary?.errors === "number" &&
    typeof inspection.summary?.warnings === "number" &&
    typeof inspection.summary?.info === "number"
  );
}

function localizeExecutionError(
  code: string,
  locale: Locale,
  fallback: string,
) {
  const copy = copyFor(locale);
  if (code === "EMPTY_INPUT") return copy.emptyInput;
  if (code === "LIMIT_EXCEEDED") return copy.tooLarge;
  if (code === "INVALID_INPUT") return copy.invalidInput;
  return fallback;
}

type InspectionView = KubernetesInspection | RedactedKubernetesInspection;

export function KubernetesManifestAnalyzer({ locale }: { locale: Locale }) {
  const copy = copyFor(locale);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [source, setSource] = React.useState("");
  const [inspection, setInspection] = React.useState<InspectionView | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [sourceWasImported, setSourceWasImported] = React.useState(false);
  const [revealed, setRevealed] = React.useState<Set<number>>(new Set());
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(inspection?.report ?? "");

  const resetResult = React.useCallback(() => {
    setInspection(null);
    setError(null);
    setRevealed(new Set());
  }, []);
  const fileImport = useStrictTextFileImport({
    locale,
    value: source,
    targetLabel: copy.source,
    policy: filePolicy,
    maximumBytes: maximumKubernetesInputBytes,
    errorMessage: (fileError) =>
      fileError === "FILE_TOO_LARGE"
        ? copy.tooLarge
        : fileError === "INVALID_UTF8" || fileError === "READ_FAILED"
          ? copy.invalidText
          : strictTextFileErrorMessage(fileError, locale),
    onImport: (value) => {
      setSource(value);
      setSourceWasImported(true);
      resetResult();
    },
  });

  function updateSource(next: string) {
    setSource(next);
    setSourceWasImported(false);
    fileImport.clearFileError();
    resetResult();
  }

  React.useEffect(
    () =>
      registerRestore({
        kind: "kubernetes-manifest-analyzer",
        hasContent: () => Boolean(source || inspection),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "kubernetes-manifest-analyzer" ||
            !isRedactedInspection(snapshot.state)
          ) {
            return;
          }
          setSource("");
          setSourceWasImported(false);
          setInspection(snapshot.state);
          setError(null);
          setRevealed(new Set());
        },
      }),
    [inspection, registerRestore, source],
  );

  function run() {
    const startedAt = Date.now();
    const result = inspectKubernetesManifest(source);
    if (!result.ok) {
      setInspection(null);
      setError(
        localizeExecutionError(result.error.code, locale, result.error.message),
      );
      setRevealed(new Set());
      return;
    }
    setInspection(result.value);
    setError(null);
    setRevealed(new Set());
    const redacted = redactKubernetesInspection(result.value);
    const workloadCount = redacted.resources.filter(
      (resource) => resource.category === "workload",
    ).length;
    if (sourceWasImported) return;
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: { bytes: new TextEncoder().encode(source).byteLength },
      output: {
        documents: redacted.documentCount,
        resources: redacted.resources.length,
        containers: redacted.containers.length,
        fields: redacted.fields.length,
        summary: redacted.summary,
        report: redacted.report,
      },
      detail: `${redacted.documentCount} documents · ${workloadCount} workloads · ${redacted.summary.errors} errors · ${redacted.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "kubernetes-manifest-analyzer",
        state: redacted,
      },
    });
  }

  async function copyReport() {
    if (!inspection) return;
    try {
      await copyText(inspection.report, locale);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  function downloadReport() {
    if (!inspection) return;
    downloadText(inspection.report, "kubernetes-manifest-analysis.txt");
    toast.success(copy.downloaded);
  }

  const workloadCount =
    inspection?.resources.filter((resource) => resource.category === "workload")
      .length ?? 0;
  const serviceCount =
    inspection?.resources.filter((resource) => resource.category === "service")
      .length ?? 0;

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={run}>
          <Play />
          {copy.analyze}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateSource(sample)}
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp />
          {copy.upload}
        </Button>
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept={fileImport.accept}
          aria-label={copy.upload}
          onChange={(event) => void fileImport.upload(event)}
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setSource("");
            setSourceWasImported(false);
            fileImport.clearFileError();
            resetResult();
          }}
        >
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.notice}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 flex-col gap-3 p-3">
          <h2
            id="kubernetes-analyzer-source-label"
            className="text-xs font-semibold"
          >
            {copy.source}
          </h2>
          <CodeEditor
            ariaLabelledBy="kubernetes-analyzer-source-label"
            value={source}
            placeholder={copy.sourcePlaceholder}
            language={getCodeLanguage("plain-text")}
            languageName="plain-text"
            className="min-h-80 flex-1 text-xs"
            historyControls={getEditorHistoryControls(locale)}
            workspacePersistenceDisabled={sourceWasImported}
            onChange={updateSource}
          />
          {fileImport.fileError ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {fileImport.fileError}
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-xs"
            >
              {error}
            </p>
          ) : null}
        </section>

        <section className="flex min-h-96 flex-col gap-4 p-3">
          <h2 className="text-xs font-semibold">{copy.results}</h2>
          {inspection ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  [copy.documents, inspection.documentCount],
                  [copy.resources, inspection.resources.length],
                  [copy.workloads, workloadCount],
                  [copy.services, serviceCount],
                  [copy.fields, inspection.fields.length],
                  [copy.errors, inspection.summary.errors],
                  [copy.warnings, inspection.summary.warnings],
                  [copy.info, inspection.summary.info],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border p-2">
                    <p className="text-muted-foreground text-[11px]">{label}</p>
                    <p className="mt-1 text-lg font-semibold">{value}</p>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold">{copy.fields}</h3>
                <ol className="max-h-96 divide-y overflow-auto rounded-md border">
                  {inspection.fields.map((field, index) => {
                    const hasValue = "value" in field;
                    const visible = hasValue && revealed.has(index);
                    return (
                      <li
                        key={`${field.path}-${field.line}-${index}`}
                        className="flex items-center gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="break-all">{field.path}</code>
                            <span className="text-muted-foreground">
                              {copy.line} {field.line}:{field.column}
                            </span>
                            {field.sensitive ? (
                              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
                                {copy.sensitive}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 font-mono text-[11px] break-all whitespace-pre-wrap">
                            {visible
                              ? (
                                  field as KubernetesInspection["fields"][number]
                                ).value
                              : `[${hasValue ? copy.hidden : copy.notRetained}]`}
                          </p>
                        </div>
                        {hasValue ? (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={visible ? copy.hide : copy.reveal}
                            onClick={() =>
                              setRevealed((current) => {
                                const next = new Set(current);
                                if (next.has(index)) next.delete(index);
                                else next.add(index);
                                return next;
                              })
                            }
                          >
                            {visible ? <EyeOff /> : <Eye />}
                          </Button>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold">
                  {copy.diagnostics}
                </h3>
                {inspection.diagnostics.length ? (
                  <ol className="space-y-1">
                    {inspection.diagnostics.map((item, index) => (
                      <li
                        key={`${item.code}-${item.location?.line ?? 0}-${index}`}
                        className="rounded-md border px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold uppercase">
                            {item.severity}
                          </span>
                          <code>{item.code}</code>
                          {item.location ? (
                            <span className="text-muted-foreground">
                              {copy.line} {item.location.line}:
                              {item.location.column}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1">
                          {diagnosticCopy[item.code]?.[locale] ?? item.message}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {copy.noDiagnostics}
                  </p>
                )}
              </div>

              <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copyReport()}
                >
                  <Clipboard />
                  {copy.copyReport}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={downloadReport}
                >
                  <Download />
                  {copy.downloadReport}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
      <TextFileOverwriteDialog {...fileImport.overwriteDialogProps} />
    </div>
  );
}
