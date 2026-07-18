"use client";

import {
  Clipboard,
  Download,
  FileUp,
  Play,
  Square,
  Trash2,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import type {
  EncodingRequest,
  EncodingResponse,
  JosePayload,
} from "@/lib/tools/encoding/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { encodingWorkerExecutor } from "../encoding/worker-executor";
import { formatBytes } from "../encoding/shared";
import { copyText } from "../text/text-tool-shared";

const exampleToken =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJpYXQiOjE3MDAwMDAwMDB9.c2lnbmF0dXJl";

function reportJson(result: Extract<EncodingResponse, { kind: "jose" }>) {
  return JSON.stringify(result, null, 2);
}

function downloadReport(result: Extract<EncodingResponse, { kind: "jose" }>) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(
    new Blob([reportJson(result)], { type: "application/json;charset=utf-8" }),
  );
  anchor.download = "jose-inspection.json";
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

function payloadText(payload: JosePayload, zh: boolean) {
  if (payload.kind === "json") return JSON.stringify(payload.json, null, 2);
  if (payload.kind === "text") return payload.text ?? "";
  if (payload.kind === "binary") return payload.hexPreview ?? "";
  if (payload.kind === "detached")
    return zh ? "载荷已分离" : "Detached payload";
  return zh
    ? `加密内容 · ${payload.byteLength ?? 0} 字节`
    : `Encrypted content · ${payload.byteLength ?? 0} bytes`;
}

export function JoseInspector({
  locale,
  executor = encodingWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<EncodingRequest, EncodingResponse>;
}) {
  const zh = locale === "zh";
  const [source, setSource] = React.useState(exampleToken);
  const [result, setResult] = React.useState<Extract<
    EncodingResponse,
    { kind: "jose" }
  > | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result ? JSON.stringify(result, null, 2) : "");

  React.useEffect(
    () =>
      registerRestore({
        kind: "jose-inspector",
        hasContent: () => Boolean(source || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "jose-inspector" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (typeof state.source === "string") setSource(state.source);
          const restored = state.result as EncodingResponse | undefined;
          setResult(restored?.kind === "jose" ? restored : null);
        },
      }),
    [registerRestore, result, source],
  );

  function resetResult() {
    setResult(null);
    setError(null);
  }

  async function inspect() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    setError(null);
    const startedAt = Date.now();
    const request: EncodingRequest = {
      kind: "jose-inspect",
      text: source,
      referenceTimeSeconds: Math.floor(startedAt / 1000),
    };
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    if (next.value.kind !== "jose") return;
    setResult(next.value);
    await recordSuccess({
      action: "analyze",
      startedAt,
      input: request,
      output: next.value,
      detail: `${next.value.family.toUpperCase()} · ${next.value.serialization}`,
      snapshot: {
        version: 1,
        kind: "jose-inspector",
        state: { source, result: next.value },
      },
    });
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setSource(await file.text());
      resetResult();
    } catch {
      toast.error(zh ? "无法读取该文件" : "Could not read the file");
    }
  }

  function clear() {
    controllerRef.current?.abort();
    setSource("");
    setResult(null);
    setError(null);
    setRunning(false);
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <Button
          size="sm"
          variant="outline"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp />
          {zh ? "选择文件" : "Choose file"}
        </Button>
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept="text/*,.txt,.json,.jwt"
          aria-label={zh ? "选择令牌文件" : "Choose token file"}
          onChange={(event) => void upload(event)}
        />
        <Button
          size="sm"
          disabled={running || !source}
          onClick={() => void inspect()}
        >
          <Play />
          {zh ? "检查" : "Inspect"}
        </Button>
        {running ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              controllerRef.current?.abort();
              setRunning(false);
            }}
          >
            <Square />
            {zh ? "取消" : "Cancel"}
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 />
          {zh ? "清空" : "Clear"}
        </Button>
        <div className="ml-auto flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={!result}
            onClick={() => result && void copyText(reportJson(result), locale)}
          >
            <Clipboard />
            {zh ? "复制报告" : "Copy report"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!result}
            onClick={() => result && downloadReport(result)}
          >
            <Download />
            {zh ? "下载报告" : "Download report"}
          </Button>
        </div>
      </div>
      <p className="border-b px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
        {zh
          ? "仅解码和检查结构：不会验证签名，也不会解密 JWE。不要把解析成功视为令牌可信。"
          : "Decode and structure inspection only: signatures are not verified and JWE is not decrypted. A parsed token is not necessarily trustworthy."}
      </p>
      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <label htmlFor="jose-input" className="mb-2 text-xs font-semibold">
            JWT / JWS / JWE
          </label>
          <Textarea
            id="jose-input"
            aria-label="JWT / JWS / JWE"
            className="min-h-80 flex-1 resize-none font-mono text-sm break-all"
            value={source}
            spellCheck={false}
            onChange={(event) => {
              setSource(event.target.value);
              resetResult();
            }}
          />
        </section>
        <section
          aria-label={zh ? "检查报告" : "Inspection report"}
          className="min-h-96 min-w-0 p-3"
        >
          {!result ? (
            <p className="text-muted-foreground text-sm">
              {zh
                ? "提交令牌后将在此显示结构报告。"
                : "Submit a token to see its structure report."}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={result.validStructure ? "secondary" : "outline"}
                  className={
                    result.validStructure
                      ? undefined
                      : "border-red-500 text-red-600 dark:text-red-400"
                  }
                >
                  {result.validStructure
                    ? zh
                      ? "结构通过"
                      : "Structure passed"
                    : zh
                      ? "结构问题"
                      : "Structure issues"}
                </Badge>
                <Badge variant="outline">{result.family.toUpperCase()}</Badge>
                <Badge variant="outline">{result.serialization}</Badge>
                <span className="text-muted-foreground text-xs">
                  {formatBytes(result.stats.inputBytes)}
                </span>
              </div>

              {result.issues.length > 0 ? (
                <div>
                  <h2 className="mb-2 text-sm font-semibold">
                    {zh ? "检查结果" : "Findings"}
                  </h2>
                  <ul className="space-y-1 text-xs">
                    {result.issues.map((item, index) => (
                      <li
                        key={`${item.code}-${index}`}
                        className={
                          item.severity === "error"
                            ? "text-red-600 dark:text-red-400"
                            : item.severity === "warning"
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-muted-foreground"
                        }
                      >
                        <span className="font-semibold">
                          {item.severity.toUpperCase()}
                        </span>
                        {" · "}
                        {item.message}
                        {item.path ? ` (${item.path})` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div>
                <h2 className="mb-2 text-sm font-semibold">Header</h2>
                <div className="space-y-2">
                  {result.headers.map((header) => (
                    <div
                      key={header.location}
                      className="bg-muted/30 rounded-md border p-2"
                    >
                      <div className="text-muted-foreground mb-1 text-xs">
                        {header.location} ·{" "}
                        {header.protected
                          ? zh
                            ? "受保护"
                            : "protected"
                          : zh
                            ? "未保护"
                            : "unprotected"}
                      </div>
                      <pre className="overflow-x-auto text-xs">
                        {JSON.stringify(header.value, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-2 text-sm font-semibold">
                  {zh ? "载荷" : "Payload"}
                </h2>
                <pre className="bg-muted/30 max-h-80 overflow-auto rounded-md border p-2 text-xs break-all whitespace-pre-wrap">
                  {payloadText(result.payload, zh)}
                </pre>
              </div>

              {result.claims.length > 0 ? (
                <div>
                  <h2 className="mb-2 text-sm font-semibold">JWT Claims</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-muted-foreground">
                        <tr>
                          <th className="px-2 py-1">{zh ? "声明" : "Claim"}</th>
                          <th className="px-2 py-1">{zh ? "值" : "Value"}</th>
                          <th className="px-2 py-1">
                            {zh ? "时间/状态" : "Time/status"}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.claims.map((claim) => (
                          <tr key={claim.name} className="border-t">
                            <td className="px-2 py-1 font-mono">
                              {claim.name}
                            </td>
                            <td className="px-2 py-1 font-mono">
                              {JSON.stringify(claim.value)}
                            </td>
                            <td className="px-2 py-1">
                              {claim.isoTime ?? claim.status ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {result.signatures.length > 0 || result.recipients.length > 0 ? (
                <div>
                  <h2 className="mb-2 text-sm font-semibold">
                    {result.family === "jws"
                      ? zh
                        ? "签名摘要"
                        : "Signature summary"
                      : zh
                        ? "接收者摘要"
                        : "Recipient summary"}
                  </h2>
                  <ul className="space-y-1 text-xs">
                    {result.signatures.map((signature) => (
                      <li key={signature.index}>
                        #{signature.index + 1} · {signature.signatureBytes}{" "}
                        {zh ? "字节" : "bytes"}
                        {signature.empty ? ` · ${zh ? "空签名" : "empty"}` : ""}
                      </li>
                    ))}
                    {result.recipients.map((recipient) => (
                      <li key={recipient.index}>
                        #{recipient.index + 1} · {recipient.encryptedKeyBytes}{" "}
                        {zh ? "字节加密密钥" : "encrypted-key bytes"}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
