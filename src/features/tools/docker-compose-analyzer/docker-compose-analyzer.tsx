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
  inspectDockerCompose,
  maximumDockerComposeInputBytes,
  redactDockerComposeInspection,
} from "@/lib/tools/docker-compose/transform";
import type {
  DockerComposeInspection,
  RedactedDockerComposeInspection,
} from "@/lib/tools/docker-compose/types";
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
  "services:",
  "  web:",
  "    image: nginx:1.27-alpine",
  "    ports:",
  '      - "127.0.0.1:8080:80"',
  "    depends_on:",
  "      - api",
  "    networks:",
  "      - frontend",
  "  api:",
  "    image: node:24-alpine",
  "    environment:",
  "      NODE_ENV: production",
  "    volumes:",
  "      - app-data:/srv/data",
  "    networks:",
  "      - frontend",
  "networks:",
  "  frontend:",
  "volumes:",
  "  app-data:",
].join("\n");

const filePolicy = {
  extensions: [".yaml", ".yml"],
  mimeTypes: ["application/yaml", "text/yaml", "text/plain"],
} as const satisfies StrictTextFilePolicy;

const diagnosticCopy: Record<string, { zh: string; en: string }> = {
  COMPOSE_VERSION_OBSOLETE: {
    zh: "当前 Compose 规范已不再需要顶层 version 字段。",
    en: "The current Compose Specification no longer requires a top-level version field.",
  },
  COMPOSE_MISSING_SERVICES: {
    zh: "Compose 文档需要 services 映射。",
    en: "A Compose document requires a services mapping.",
  },
  COMPOSE_SERVICES_NOT_MAPPING: {
    zh: "services 必须是映射。",
    en: "The services field must be a mapping.",
  },
  COMPOSE_EMPTY_SERVICES: {
    zh: "services 至少需要定义一个服务。",
    en: "The services mapping must define at least one service.",
  },
  COMPOSE_SERVICE_NOT_MAPPING: {
    zh: "每个服务定义都必须是映射。",
    en: "Each service definition must be a mapping.",
  },
  COMPOSE_RESOURCE_SECTION_NOT_MAPPING: {
    zh: "顶层资源区必须是映射。",
    en: "Top-level resource sections must be mappings.",
  },
  COMPOSE_RESOURCE_NOT_MAPPING: {
    zh: "资源定义必须为空或使用映射。",
    en: "Resource definitions must be empty or mappings.",
  },
  COMPOSE_SERVICE_MISSING_SOURCE: {
    zh: "服务未声明 image、build、provider 或 extends 来源。",
    en: "The service has no image, build, provider, or extends source.",
  },
  COMPOSE_UNTAGGED_IMAGE: {
    zh: "镜像没有显式标签或摘要。",
    en: "The image has no explicit tag or digest.",
  },
  COMPOSE_LATEST_IMAGE: {
    zh: "镜像使用可变的 latest 标签。",
    en: "The image uses the mutable latest tag.",
  },
  COMPOSE_UNPINNED_IMAGE: {
    zh: "带标签的镜像未按摘要固定。",
    en: "The tagged image is not pinned by digest.",
  },
  COMPOSE_DYNAMIC_IMAGE: {
    zh: "镜像引用使用插值，无法静态确认。",
    en: "The image reference uses interpolation and cannot be verified statically.",
  },
  COMPOSE_PRIVILEGED_SERVICE: {
    zh: "服务请求了特权容器访问。",
    en: "The service requests privileged container access.",
  },
  COMPOSE_HOST_NAMESPACE: {
    zh: "服务与主机共享命名空间。",
    en: "The service shares a host namespace.",
  },
  COMPOSE_HOST_NETWORK_PORTS: {
    zh: "host 网络模式不能与端口映射同时使用。",
    en: "Port mappings cannot be combined with host network mode.",
  },
  COMPOSE_DOCKER_SOCKET_MOUNT: {
    zh: "服务挂载了 Docker socket，可能控制容器引擎。",
    en: "The service mounts a Docker socket and may control the container engine.",
  },
  COMPOSE_UNKNOWN_DEPENDENCY: {
    zh: "服务引用了未定义的依赖服务。",
    en: "The service references an undefined dependency.",
  },
  COMPOSE_UNKNOWN_NETWORK: {
    zh: "服务引用了未定义的网络。",
    en: "The service references an undefined network.",
  },
  COMPOSE_UNKNOWN_VOLUME: {
    zh: "服务引用了未定义的命名卷。",
    en: "The service references an undefined named volume.",
  },
  COMPOSE_UNKNOWN_SECRET: {
    zh: "服务引用了未定义的 Secret。",
    en: "The service references an undefined secret.",
  },
  COMPOSE_UNKNOWN_CONFIG: {
    zh: "服务引用了未定义的 Config。",
    en: "The service references an undefined config.",
  },
  COMPOSE_SENSITIVE_ENVIRONMENT: {
    zh: "疑似敏感的环境变量被直接赋值。",
    en: "A possibly sensitive environment variable is assigned directly.",
  },
  COMPOSE_NON_STRING_ENVIRONMENT_VALUE: {
    zh: "请为环境变量值加引号，确保其保持字符串。",
    en: "Quote environment values so they remain strings.",
  },
  COMPOSE_UNQUOTED_PORT: {
    zh: "请为端口映射加引号，避免 YAML 数字转换。",
    en: "Quote port mappings to avoid YAML numeric coercion.",
  },
  COMPOSE_PUBLIC_PORT_BINDING: {
    zh: "发布端口未限制为回环地址，可能绑定所有网络接口。",
    en: "The published port has no loopback host IP and may bind on every interface.",
  },
  COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED: {
    zh: "本地静态分析不会解析插值、引用文件或远程上下文。",
    en: "Interpolation and referenced files or remote contexts are not resolved by this local static analysis.",
  },
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    analyze: zh ? "分析" : "Analyze",
    sample: zh ? "载入示例" : "Load sample",
    upload: zh ? "导入 Compose 文件" : "Upload Compose file",
    clear: zh ? "清空" : "Clear",
    source: zh ? "Docker Compose YAML 输入" : "Docker Compose YAML input",
    sourcePlaceholder: zh
      ? "粘贴 compose.yaml；内容不会上传"
      : "Paste compose.yaml; content is never uploaded",
    notice: zh
      ? "静态分析仅在当前浏览器完成，不会运行 Compose、读取引用文件或拉取镜像。所有标量值默认隐藏，复制、下载、历史和工作区输出始终脱敏。"
      : "Static analysis stays in this browser and never runs Compose, reads referenced files, or pulls images. All scalar values are hidden by default, and copy, download, history, and workspace output are always redacted.",
    results: zh ? "分析结果" : "Analysis results",
    services: zh ? "服务" : "Services",
    resources: zh ? "资源" : "Resources",
    fields: zh ? "字段" : "Fields",
    errors: zh ? "错误" : "Errors",
    warnings: zh ? "警告" : "Warnings",
    info: zh ? "提示" : "Info",
    diagnostics: zh ? "诊断" : "Diagnostics",
    noDiagnostics: zh ? "未发现问题。" : "No diagnostics found.",
    empty: zh
      ? "输入或导入 Compose YAML 后运行分析。"
      : "Enter or upload Compose YAML, then run the analysis.",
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
    emptyInput: zh ? "请输入 Compose YAML。" : "Enter Docker Compose YAML.",
    tooLarge: zh ? "输入不能超过 512 KiB。" : "Input is limited to 512 KiB.",
    invalidText: zh
      ? "文件必须是有效的 UTF-8 文本。"
      : "The file must contain valid UTF-8 text.",
    invalidInput: zh
      ? "Compose YAML 输入无效。"
      : "Invalid Compose YAML input.",
  };
}

function isRedactedInspection(
  value: unknown,
): value is RedactedDockerComposeInspection {
  if (!value || typeof value !== "object") return false;
  const inspection = value as Partial<RedactedDockerComposeInspection>;
  return (
    Array.isArray(inspection.services) &&
    inspection.services.every(
      (service) =>
        service &&
        typeof service.name === "string" &&
        typeof service.line === "number" &&
        typeof service.fieldCount === "number" &&
        typeof service.dependencyCount === "number" &&
        typeof service.networkCount === "number" &&
        typeof service.volumeCount === "number" &&
        typeof service.portCount === "number",
    ) &&
    Array.isArray(inspection.resources) &&
    inspection.resources.every(
      (resource) =>
        resource &&
        typeof resource.name === "string" &&
        typeof resource.line === "number" &&
        ["network", "volume", "secret", "config"].includes(resource.kind),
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

type InspectionView = DockerComposeInspection | RedactedDockerComposeInspection;

export function DockerComposeAnalyzer({ locale }: { locale: Locale }) {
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
    maximumBytes: maximumDockerComposeInputBytes,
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
        kind: "docker-compose-analyzer",
        hasContent: () => Boolean(source || inspection),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "docker-compose-analyzer" ||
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
    const result = inspectDockerCompose(source);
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
    const redacted = redactDockerComposeInspection(result.value);
    if (sourceWasImported) return;
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: {
        bytes: new TextEncoder().encode(source).byteLength,
      },
      output: {
        services: redacted.services.length,
        resources: redacted.resources.length,
        fields: redacted.fields.length,
        summary: redacted.summary,
        report: redacted.report,
      },
      detail: `${redacted.services.length} services · ${redacted.resources.length} resources · ${redacted.summary.errors} errors · ${redacted.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "docker-compose-analyzer",
        state: redacted,
      },
    });
  }

  function clear() {
    setSource("");
    setSourceWasImported(false);
    fileImport.clearFileError();
    resetResult();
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
    downloadText(inspection.report, "docker-compose-analysis.txt");
    toast.success(copy.downloaded);
  }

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
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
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
            id="docker-compose-analyzer-source-label"
            className="text-xs font-semibold"
          >
            {copy.source}
          </h2>
          <CodeEditor
            ariaLabelledBy="docker-compose-analyzer-source-label"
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
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                {[
                  [copy.services, inspection.services.length],
                  [copy.resources, inspection.resources.length],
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
                <h3 className="mb-2 text-xs font-semibold">{copy.services}</h3>
                <div className="flex flex-wrap gap-2">
                  {inspection.services.map((service) => (
                    <span
                      key={service.name}
                      className="rounded-md border px-2 py-1 text-xs"
                    >
                      <code>{service.name}</code>{" "}
                      <span className="text-muted-foreground">
                        {copy.line} {service.line}
                      </span>
                    </span>
                  ))}
                </div>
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
                                  field as DockerComposeInspection["fields"][number]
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
