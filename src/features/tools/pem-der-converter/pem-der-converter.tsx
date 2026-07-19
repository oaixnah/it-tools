"use client";

import {
  Clipboard,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceTextarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type {
  PkiArtifactType,
  PkiFormatRequest,
  PkiFormatResult,
} from "@/lib/tools/pki-format/types";
import { pkiFormatInputByteLimit } from "@/lib/tools/pki-format/types";
import { getToolHref } from "@/lib/tools/registry";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";
import { pemDerWorkerExecutor } from "./worker-executor";

type ConvertedResult = Extract<PkiFormatResult, { status: "converted" }>;

const artifactNames: Record<PkiArtifactType, { zh: string; en: string }> = {
  "x509-certificate": { zh: "X.509 证书", en: "X.509 certificate" },
  "pkcs10-csr": { zh: "PKCS#10 CSR", en: "PKCS#10 CSR" },
  "spki-public-key": { zh: "SPKI 公钥", en: "SPKI public key" },
  "pkcs8-private-key": { zh: "PKCS#8 私钥", en: "PKCS#8 private key" },
};

const roleNames = {
  signature: { zh: "签名算法", en: "Signature algorithm" },
  "public-key": { zh: "公钥算法", en: "Public-key algorithm" },
  "private-key": { zh: "私钥算法", en: "Private-key algorithm" },
} as const;

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    chooseFile: zh ? "选择 PEM 或 DER 文件" : "Choose PEM or DER file",
    convert: zh ? "识别并转换" : "Inspect and convert",
    confirm: zh ? "确认对象类型" : "Confirm object type",
    cancel: zh ? "取消" : "Cancel",
    clear: zh ? "清空" : "Clear",
    input: zh ? "PEM 对象" : "PEM object",
    placeholder: zh
      ? "粘贴单个 CERTIFICATE、CERTIFICATE REQUEST、PUBLIC KEY 或 PRIVATE KEY PEM 块"
      : "Paste one CERTIFICATE, CERTIFICATE REQUEST, PUBLIC KEY, or PRIVATE KEY PEM block",
    selectedFile: zh ? "已选择文件" : "Selected file",
    removeFile: zh ? "移除所选文件" : "Remove selected file",
    privacy: zh
      ? "内容仅在浏览器本地处理。私钥不会进入历史、预设或工具传递；草稿默认关闭，开启后也仅保留在当前会话。"
      : "Content is processed only in this browser. Private keys never enter history, presets, or tool handoff; drafts are off by default and remain session-only when enabled.",
    offline: zh
      ? "PKI 解析组件首次在线使用后可离线运行。"
      : "The PKI parser works offline after its first online use.",
    ambiguity: zh
      ? "该 DER 结构匹配多个对象类型，请确认后继续。"
      : "This DER structure matches more than one object type. Confirm the type to continue.",
    objectType: zh ? "对象类型" : "Object type",
    sourceFormat: zh ? "来源格式" : "Source format",
    pemLabel: zh ? "规范化标签" : "Normalized label",
    size: zh ? "DER 大小" : "DER size",
    algorithms: zh ? "算法标识" : "Algorithm identifiers",
    fingerprint: zh ? "DER SHA-256" : "DER SHA-256",
    result: zh ? "封装摘要" : "Envelope summary",
    pemOutput: zh ? "规范化 PEM" : "Normalized PEM",
    privateHidden: zh
      ? "私钥 PEM 默认隐藏。只有明确显示、复制或下载时才会暴露。"
      : "Private-key PEM is hidden by default and exposed only by an explicit show, copy, or download action.",
    showPrivate: zh ? "显示私钥 PEM" : "Show private-key PEM",
    hidePrivate: zh ? "隐藏私钥 PEM" : "Hide private-key PEM",
    copyPem: zh ? "复制 PEM" : "Copy PEM",
    copyJson: zh ? "复制 JSON 摘要" : "Copy JSON summary",
    copyFingerprint: zh ? "复制 SHA-256" : "Copy SHA-256",
    downloadPem: zh ? "下载 PEM" : "Download PEM",
    downloadDer: zh ? "下载 DER" : "Download DER",
    downloadJson: zh ? "下载 JSON" : "Download JSON",
    deepInspect: zh ? "打开深度检查工具" : "Open detailed inspector",
    noEvaluation: zh
      ? "此工具不评估信任链、签名有效性、密钥强度或用途。"
      : "This tool does not evaluate trust chains, signature validity, key strength, or intended use.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  if (error.code === "CANCELLED") return "转换已取消。";
  if (error.path === "timeout") return "转换超过 10 秒安全时限。";
  if (error.path === "worker") return "PKI 解析组件不可用，请先联网使用一次。";
  if (error.code === "LIMIT_EXCEEDED") return "输入不能超过 1 MiB。";
  if (error.code === "EMPTY_INPUT") return "请输入一个 PEM 对象或选择文件。";
  if (error.message.includes("Encrypted private"))
    return "首版不支持加密私钥。";
  if (error.message.includes("PKCS#1") || error.message.includes("SEC1")) {
    return "首版不支持 PKCS#1 或 SEC1 旧式密钥。";
  }
  if (error.message.includes("single PEM")) return "首版只支持单个 PEM 块。";
  if (error.path === "artifactHint") return "所选类型与 DER 结构不匹配。";
  return "无法识别该对象，请检查 PEM/DER 类型和编码。";
}

function fileStem(type: PkiArtifactType) {
  if (type === "x509-certificate") return "certificate";
  if (type === "pkcs10-csr") return "request";
  if (type === "spki-public-key") return "public-key";
  return "private-key";
}

function downloadBytes(bytes: Uint8Array<ArrayBuffer>, fileName: string) {
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/octet-stream" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function inspectorHref(type: PkiArtifactType, locale: Locale) {
  if (type === "x509-certificate") {
    return getToolHref(locale, "certificate-inspector");
  }
  if (type === "pkcs10-csr") return getToolHref(locale, "csr-inspector");
  if (type === "spki-public-key") {
    return getToolHref(locale, "key-pair-workbench");
  }
  return null;
}

export function PemDerConverter({
  locale,
  executor = pemDerWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<PkiFormatRequest, PkiFormatResult>;
}) {
  const copy = copyFor(locale);
  const [source, setSource] = React.useState("");
  const [file, setFile] = React.useState<{
    name: string;
    bytes: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const [result, setResult] = React.useState<ConvertedResult | null>(null);
  const [candidates, setCandidates] = React.useState<PkiArtifactType[]>([]);
  const [artifactHint, setArtifactHint] = React.useState<PkiArtifactType | "">(
    "",
  );
  const [privateVisible, setPrivateVisible] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);

  useToolTextOutput(
    result && !result.report.privateMaterial ? result.normalizedPem : "",
  );

  React.useEffect(() => () => controllerRef.current?.abort(), []);

  function resetOutput() {
    setResult(null);
    setCandidates([]);
    setArtifactHint("");
    setPrivateVisible(false);
    setError(null);
  }

  async function run(hint?: PkiArtifactType) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    setPrivateVisible(false);
    const request: PkiFormatRequest = {
      source: file
        ? { kind: "file", bytes: file.bytes, fileName: file.name }
        : { kind: "text", text: source },
      ...(hint ? { artifactHint: hint } : {}),
    };
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setCandidates([]);
      if (next.error.code !== "CANCELLED") {
        setError(localizedError(next.error, locale));
      }
      return;
    }
    if (next.value.status === "ambiguous") {
      setResult(null);
      setCandidates(next.value.candidates);
      setArtifactHint(next.value.candidates[0] ?? "");
      return;
    }
    setCandidates([]);
    setArtifactHint("");
    setResult(next.value);
  }

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (selected.size > pkiFormatInputByteLimit) {
      toast.error(
        locale === "zh"
          ? "文件不能超过 1 MiB。"
          : "Files are limited to 1 MiB.",
      );
      return;
    }
    try {
      setFile({
        name: selected.name,
        bytes: new Uint8Array(await selected.arrayBuffer()),
      });
      setSource("");
      resetOutput();
    } catch {
      toast.error(
        locale === "zh" ? "无法读取该文件。" : "Could not read the file.",
      );
    }
  }

  function clear() {
    controllerRef.current?.abort();
    setRunning(false);
    setSource("");
    setFile(null);
    resetOutput();
  }

  function cancel() {
    controllerRef.current?.abort();
    setRunning(false);
  }

  const deepLink = result
    ? inspectorHref(result.report.artifactType, locale)
    : null;
  const stem = result ? fileStem(result.report.artifactType) : "pki-object";

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          aria-label={copy.chooseFile}
          onChange={chooseFile}
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp aria-hidden="true" />
          {copy.chooseFile}
        </Button>
        <Button size="sm" disabled={running} onClick={() => void run()}>
          <Play aria-hidden="true" />
          {copy.convert}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!running}
          onClick={cancel}
        >
          <Square aria-hidden="true" />
          {copy.cancel}
        </Button>
        <Button variant="ghost" size="sm" onClick={clear}>
          <Trash2 aria-hidden="true" />
          {copy.clear}
        </Button>
      </div>

      <div className="grid flex-1 gap-0 lg:grid-cols-2">
        <section className="flex min-h-[24rem] flex-col gap-3 border-b p-4 lg:border-r lg:border-b-0">
          {file ? (
            <div className="bg-muted/30 flex items-center justify-between rounded-md border p-3">
              <div>
                <div className="text-muted-foreground text-xs">
                  {copy.selectedFile}
                </div>
                <div className="font-medium">{file.name}</div>
                <div className="text-muted-foreground text-xs">
                  {file.bytes.byteLength.toLocaleString()} B
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={copy.removeFile}
                onClick={() => {
                  setFile(null);
                  resetOutput();
                }}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <WorkspaceTextarea
              aria-label={copy.input}
              className="min-h-80 flex-1 font-mono text-xs"
              value={source}
              placeholder={copy.placeholder}
              spellCheck={false}
              onChange={(event) => {
                setSource(event.target.value);
                resetOutput();
              }}
            />
          )}
          <p className="text-muted-foreground text-xs">{copy.privacy}</p>
          <p className="text-muted-foreground text-xs">{copy.offline}</p>
        </section>

        <section className="flex min-h-[24rem] flex-col gap-4 p-4">
          {error ? (
            <div
              role="alert"
              className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border p-3 text-sm"
            >
              {error}
            </div>
          ) : null}

          {candidates.length ? (
            <div className="space-y-3 rounded-md border p-4">
              <p className="text-sm">{copy.ambiguity}</p>
              <Select
                value={artifactHint}
                onValueChange={(value) =>
                  setArtifactHint(value as PkiArtifactType)
                }
              >
                <SelectTrigger aria-label={copy.objectType}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((candidate) => (
                    <SelectItem key={candidate} value={candidate}>
                      {artifactNames[candidate][locale]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                disabled={!artifactHint || running}
                onClick={() => artifactHint && void run(artifactHint)}
              >
                {copy.confirm}
              </Button>
            </div>
          ) : null}

          {result ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{copy.result}</h2>
                <Badge
                  variant={
                    result.report.privateMaterial ? "outline" : "secondary"
                  }
                  className={
                    result.report.privateMaterial
                      ? "border-amber-500/40 text-amber-700 dark:text-amber-300"
                      : undefined
                  }
                >
                  {artifactNames[result.report.artifactType][locale]}
                </Badge>
              </div>
              <dl className="grid gap-3 rounded-md border p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">{copy.sourceFormat}</dt>
                  <dd className="font-medium uppercase">
                    {result.report.sourceFormat}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{copy.pemLabel}</dt>
                  <dd className="font-mono text-xs">
                    {result.report.pemLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{copy.size}</dt>
                  <dd>{result.report.byteLength.toLocaleString()} B</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">{copy.algorithms}</dt>
                  {result.report.algorithms.map((algorithm) => (
                    <dd
                      key={`${algorithm.role}:${algorithm.oid}`}
                      className="font-mono text-xs"
                    >
                      {roleNames[algorithm.role][locale]}: {algorithm.oid}
                    </dd>
                  ))}
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">{copy.fingerprint}</dt>
                  <dd className="font-mono text-xs break-all">
                    {result.report.sha256}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(result.reportJson, locale)}
                >
                  <Clipboard aria-hidden="true" />
                  {copy.copyJson}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(result.report.sha256, locale)}
                >
                  <Clipboard aria-hidden="true" />
                  {copy.copyFingerprint}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadText(
                      result.reportJson,
                      `${stem}.json`,
                      "application/json;charset=utf-8",
                    )
                  }
                >
                  <Download aria-hidden="true" />
                  {copy.downloadJson}
                </Button>
                {deepLink ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href={deepLink}>{copy.deepInspect}</Link>
                  </Button>
                ) : null}
              </div>

              {result.report.privateMaterial && !privateVisible ? (
                <div className="space-y-3 rounded-md border border-amber-500/30 bg-amber-500/5 p-4">
                  <p className="text-sm">{copy.privateHidden}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPrivateVisible(true)}
                  >
                    <Eye aria-hidden="true" />
                    {copy.showPrivate}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">{copy.pemOutput}</h3>
                    {result.report.privateMaterial ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPrivateVisible(false)}
                      >
                        <EyeOff aria-hidden="true" />
                        {copy.hidePrivate}
                      </Button>
                    ) : null}
                  </div>
                  <Textarea
                    aria-label={copy.pemOutput}
                    className="min-h-44 font-mono text-xs"
                    readOnly
                    value={result.normalizedPem}
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyText(result.normalizedPem, locale)}
                >
                  <Clipboard aria-hidden="true" />
                  {copy.copyPem}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadText(result.normalizedPem, `${stem}.pem`)
                  }
                >
                  <Download aria-hidden="true" />
                  {copy.downloadPem}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadBytes(result.der, `${stem}.der`)}
                >
                  <Download aria-hidden="true" />
                  {copy.downloadDer}
                </Button>
              </div>
              <p className="text-muted-foreground text-xs">
                {copy.noEvaluation}
              </p>
            </>
          ) : !candidates.length && !error ? (
            <div className="text-muted-foreground m-auto max-w-sm text-center text-sm">
              {copy.placeholder}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
