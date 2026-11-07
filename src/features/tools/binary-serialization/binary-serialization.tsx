"use client";

import {
  Clipboard,
  Download,
  FilePlus2,
  FileUp,
  Play,
  Square,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { compactCheckboxLabelClasses } from "@/components/ui/control-size";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  WorkspaceCodeEditor as CodeEditor,
  WorkspaceTextarea as Textarea,
} from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  serializationBytesFromSnapshot,
  serializationBytesToSnapshot,
} from "@/lib/tools/serialization/transform";
import type {
  BinaryTextEncoding,
  ProtoSchemaFile,
  SerializationFormat,
  SerializationOperation,
  SerializationRequest,
  SerializationResponse,
} from "@/lib/tools/serialization/types";
import type { ToolExecutor } from "@/lib/tools/types";
import { getCodeLanguage } from "../data-format/editor-language";
import { getEditorHistoryControls } from "../editor-history";
import { formatBytes } from "../encoding/shared";
import { copyText } from "../text/text-tool-shared";
import { serializationWorkerExecutor } from "./worker-executor";

const defaultSchema = `syntax = "proto3";

package demo;

message Item {
  int64 id = 1;
  string name = 2;
  bytes data = 3;
  repeated string tags = 4;
}`;

const defaultJson = `{
  "id": "9007199254740993",
  "name": "local tool",
  "data": "AQID",
  "tags": ["protobuf", "offline"]
}`;

const formats: SerializationFormat[] = ["protobuf", "messagepack", "cbor"];

function serializeResult(result: SerializationResponse | null) {
  return result
    ? {
        ...result,
        bytes: undefined,
        snapshotBytes: serializationBytesToSnapshot(result.bytes),
      }
    : null;
}

function restoreResult(value: unknown): SerializationResponse | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.snapshotBytes !== "string") return null;
  if (candidate.kind !== "conversion" && candidate.kind !== "protobuf-wire")
    return null;
  return {
    ...candidate,
    bytes: serializationBytesFromSnapshot(candidate.snapshotBytes),
  } as unknown as SerializationResponse;
}

function messageTypeSuggestions(schemas: ProtoSchemaFile[]) {
  const names = new Set<string>();
  for (const schema of schemas) {
    const packageName = schema.source.match(/\bpackage\s+([\w.]+)\s*;/)?.[1];
    for (const match of schema.source.matchAll(
      /\bmessage\s+([A-Za-z_]\w*)\s*\{/g,
    )) {
      names.add(packageName ? `${packageName}.${match[1]}` : match[1]);
    }
  }
  return [...names];
}

function resultReport(result: SerializationResponse) {
  if (result.kind === "protobuf-wire") {
    return JSON.stringify(
      { format: result.format, nodes: result.nodes, warnings: result.warnings },
      null,
      2,
    );
  }
  return result.json;
}

function download(result: SerializationResponse) {
  const report = resultReport(result);
  const encodeBinary =
    result.kind === "conversion" && result.operation === "encode";
  const blob = new Blob(
    encodeBinary ? [new Uint8Array(result.bytes)] : [report],
    { type: encodeBinary ? result.mimeType : "application/json;charset=utf-8" },
  );
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(blob);
  anchor.download =
    result.kind === "conversion"
      ? result.fileName
      : "protobuf-wire-inspection.json";
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

export function BinarySerialization({
  locale,
  executor = serializationWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<SerializationRequest, SerializationResponse>;
}) {
  const zh = locale === "zh";
  const [format, setFormat] = React.useState<SerializationFormat>("protobuf");
  const [operation, setOperation] =
    React.useState<SerializationOperation>("encode");
  const [encoding, setEncoding] = React.useState<BinaryTextEncoding>("hex");
  const [json, setJson] = React.useState(defaultJson);
  const [binaryText, setBinaryText] = React.useState("");
  const [fileBytes, setFileBytes] = React.useState<Uint8Array | null>(null);
  const [fileName, setFileName] = React.useState("");
  const [schemas, setSchemas] = React.useState<ProtoSchemaFile[]>([
    { path: "item.proto", source: defaultSchema },
  ]);
  const [rootPath, setRootPath] = React.useState("item.proto");
  const [messageType, setMessageType] = React.useState("demo.Item");
  const [delimited, setDelimited] = React.useState(false);
  const [result, setResult] = React.useState<SerializationResponse | null>(
    null,
  );
  const [outputMode, setOutputMode] = React.useState<"json" | "hex" | "base64">(
    "json",
  );
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const binaryFileRef = React.useRef<HTMLInputElement>(null);
  const schemaFileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  const suggestions = React.useMemo(
    () => messageTypeSuggestions(schemas),
    [schemas],
  );

  useToolPresetAdapter({
    kind: "binary-serialization",
    version: 1,
    capture: () => ({ format, operation, encoding, delimited, outputMode }),
    apply: (value) => {
      if (!value || typeof value !== "object") return false;
      const next = value as Record<string, unknown>;
      if (
        !formats.includes(next.format as SerializationFormat) ||
        !["encode", "decode", "inspect-wire"].includes(
          String(next.operation),
        ) ||
        !["hex", "base64", "file"].includes(String(next.encoding)) ||
        !["json", "hex", "base64"].includes(String(next.outputMode))
      )
        return false;
      setFormat(next.format as SerializationFormat);
      setOperation(next.operation as SerializationOperation);
      setEncoding(next.encoding as BinaryTextEncoding);
      setOutputMode(next.outputMode as typeof outputMode);
      if (typeof next.delimited === "boolean") setDelimited(next.delimited);
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "binary-serialization",
        hasContent: () => Boolean(json || binaryText || fileBytes || result),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "binary-serialization" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (formats.includes(state.format as SerializationFormat))
            setFormat(state.format as SerializationFormat);
          if (
            ["encode", "decode", "inspect-wire"].includes(
              String(state.operation),
            )
          )
            setOperation(state.operation as SerializationOperation);
          if (["hex", "base64", "file"].includes(String(state.encoding)))
            setEncoding(state.encoding as BinaryTextEncoding);
          if (typeof state.json === "string") setJson(state.json);
          if (typeof state.binaryText === "string")
            setBinaryText(state.binaryText);
          if (typeof state.fileName === "string") setFileName(state.fileName);
          setFileBytes(
            typeof state.fileBytes === "string"
              ? serializationBytesFromSnapshot(state.fileBytes)
              : null,
          );
          if (Array.isArray(state.schemas))
            setSchemas(state.schemas as ProtoSchemaFile[]);
          if (typeof state.rootPath === "string") setRootPath(state.rootPath);
          if (typeof state.messageType === "string")
            setMessageType(state.messageType);
          if (typeof state.delimited === "boolean")
            setDelimited(state.delimited);
          setResult(restoreResult(state.result));
        },
      }),
    [binaryText, fileBytes, json, registerRestore, result],
  );

  function resetResult() {
    setResult(null);
    setError(null);
  }

  async function run() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const protobuf =
      format === "protobuf" && operation !== "inspect-wire"
        ? { schemas, rootPath, messageType, delimited }
        : undefined;
    const request: SerializationRequest =
      operation === "encode"
        ? { format, operation, json, protobuf }
        : operation === "inspect-wire"
          ? {
              format: "protobuf",
              operation,
              encoding,
              binaryText: encoding === "file" ? undefined : binaryText,
              bytes:
                encoding === "file" && fileBytes
                  ? new Uint8Array(fileBytes)
                  : undefined,
              sourceName: fileName || undefined,
            }
          : {
              format,
              operation,
              encoding,
              binaryText: encoding === "file" ? undefined : binaryText,
              bytes:
                encoding === "file" && fileBytes
                  ? new Uint8Array(fileBytes)
                  : undefined,
              sourceName: fileName || undefined,
              protobuf,
            };
    const startedAt = Date.now();
    setRunning(true);
    setError(null);
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      setResult(null);
      setError(next.error.message);
      return;
    }
    setResult(next.value);
    setOutputMode(
      next.value.kind === "conversion" && next.value.operation === "decode"
        ? "json"
        : operation === "inspect-wire"
          ? "json"
          : "hex",
    );
    await recordSuccess({
      action: operation === "inspect-wire" ? "analyze" : operation,
      startedAt,
      input: {
        ...request,
        bytes:
          request.operation !== "encode" && request.bytes
            ? `[${request.bytes.byteLength} bytes]`
            : undefined,
      },
      output: {
        kind: next.value.kind,
        format: next.value.format,
        stats: next.value.stats,
      },
      detail: `${format.toUpperCase()} · ${formatBytes(next.value.stats.inputBytes)}`,
      snapshot: {
        version: 1,
        kind: "binary-serialization",
        state: {
          format,
          operation,
          encoding,
          json,
          binaryText,
          fileName,
          fileBytes: fileBytes
            ? serializationBytesToSnapshot(fileBytes)
            : undefined,
          schemas,
          rootPath,
          messageType,
          delimited,
          result: serializeResult(next.value),
        },
      },
    });
  }

  async function uploadBinary(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setFileBytes(new Uint8Array(await file.arrayBuffer()));
      setFileName(file.name);
      setEncoding("file");
      resetResult();
    } catch {
      toast.error(zh ? "无法读取该文件" : "Could not read the file");
    }
  }

  async function uploadSchemas(event: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (!files.length) return;
    try {
      const uploaded = await Promise.all(
        files.map(async (file) => ({
          path: file.name,
          source: await file.text(),
        })),
      );
      setSchemas(uploaded);
      setRootPath(uploaded[0].path);
      const suggested = messageTypeSuggestions(uploaded)[0];
      if (suggested) setMessageType(suggested);
      resetResult();
    } catch {
      toast.error(
        zh ? "无法读取 Protobuf schema" : "Could not read Protobuf schemas",
      );
    }
  }

  function clear() {
    controllerRef.current?.abort();
    setJson("");
    setBinaryText("");
    setFileBytes(null);
    setFileName("");
    setResult(null);
    setError(null);
    setRunning(false);
  }

  const canRun =
    !running &&
    (operation === "encode"
      ? Boolean(json.trim())
      : encoding === "file"
        ? Boolean(fileBytes)
        : Boolean(binaryText.trim())) &&
    (format !== "protobuf" ||
      operation === "inspect-wire" ||
      Boolean(schemas.length && rootPath && messageType));
  const output = !result
    ? ""
    : outputMode === "hex"
      ? result.hex
      : outputMode === "base64"
        ? result.base64
        : resultReport(result);

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-card flex flex-wrap items-center gap-2 border-b p-2">
        {formats.map((item) => (
          <Button
            key={item}
            size="sm"
            variant={format === item ? "secondary" : "outline"}
            aria-pressed={format === item}
            onClick={() => {
              setFormat(item);
              if (item !== "protobuf" && operation === "inspect-wire")
                setOperation("decode");
              resetResult();
            }}
          >
            {item === "protobuf"
              ? "Protobuf"
              : item === "messagepack"
                ? "MessagePack"
                : "CBOR"}
          </Button>
        ))}
      </div>

      <div className="bg-muted/20 flex flex-wrap items-center gap-3 border-b p-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <span>{zh ? "操作" : "Operation"}</span>
          <Select
            value={operation}
            onValueChange={(value) => {
              setOperation(value as SerializationOperation);
              resetResult();
            }}
          >
            <SelectTrigger
              aria-label={zh ? "操作" : "Operation"}
              controlSize="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="encode">JSON → Binary</SelectItem>
              <SelectItem value="decode">Binary → JSON</SelectItem>
              {format === "protobuf" ? (
                <SelectItem value="inspect-wire">Wire Inspect</SelectItem>
              ) : null}
            </SelectContent>
          </Select>
        </label>
        {operation !== "encode" ? (
          <label className="inline-flex items-center gap-2">
            <span>{zh ? "二进制输入" : "Binary input"}</span>
            <Select
              value={encoding}
              onValueChange={(value) => {
                setEncoding(value as BinaryTextEncoding);
                resetResult();
              }}
            >
              <SelectTrigger
                aria-label={zh ? "二进制输入" : "Binary input"}
                controlSize="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hex">Hex</SelectItem>
                <SelectItem value="base64">Base64</SelectItem>
                <SelectItem value="file">{zh ? "文件" : "File"}</SelectItem>
              </SelectContent>
            </Select>
          </label>
        ) : null}
        {format === "protobuf" && operation !== "inspect-wire" ? (
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={zh ? "长度前缀消息" : "Length-delimited message"}
              checked={delimited}
              onCheckedChange={(value) => {
                setDelimited(value === true);
                resetResult();
              }}
            />
            {zh ? "长度前缀" : "Length-delimited"}
          </label>
        ) : null}
        <Button size="sm" disabled={!canRun} onClick={() => void run()}>
          <Play />
          {operation === "encode"
            ? zh
              ? "编码"
              : "Encode"
            : operation === "decode"
              ? zh
                ? "解码"
                : "Decode"
              : zh
                ? "检查"
                : "Inspect"}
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
            <Square /> {zh ? "取消" : "Cancel"}
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 /> {zh ? "清空" : "Clear"}
        </Button>
      </div>

      {format === "protobuf" && operation !== "inspect-wire" ? (
        <section
          aria-label={zh ? "Protobuf Schema" : "Protobuf schema"}
          className="space-y-3 border-b p-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => schemaFileRef.current?.click()}
            >
              <FilePlus2 /> {zh ? "选择 .proto 文件" : "Choose .proto files"}
            </Button>
            <input
              ref={schemaFileRef}
              className="sr-only"
              type="file"
              accept=".proto,text/plain"
              multiple
              aria-label={
                zh
                  ? "选择 Protobuf schema 文件"
                  : "Choose Protobuf schema files"
              }
              onChange={(event) => void uploadSchemas(event)}
            />
            <label className="flex min-w-52 items-center gap-2 text-xs">
              <span className="shrink-0">{zh ? "主文件" : "Root file"}</span>
              <Select
                value={rootPath}
                onValueChange={(value) => setRootPath(value)}
              >
                <SelectTrigger
                  aria-label={zh ? "主 Schema 文件" : "Root schema file"}
                  controlSize="sm"
                  className="min-w-40"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {schemas.map((schema, index) => (
                    <SelectItem
                      key={`${schema.path}-${index}`}
                      value={schema.path}
                    >
                      {schema.path}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="flex min-w-64 flex-1 items-center gap-2 text-xs">
              <span className="shrink-0">
                {zh ? "消息类型" : "Message type"}
              </span>
              <Input
                aria-label={zh ? "Protobuf 消息类型" : "Protobuf message type"}
                list="protobuf-message-types"
                controlSize="sm"
                value={messageType}
                onChange={(event) => setMessageType(event.target.value)}
              />
              <datalist id="protobuf-message-types">
                {suggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {schemas.map((schema, index) => (
              <div key={index} className="overflow-hidden rounded-md border">
                <div className="bg-muted/30 flex items-center gap-2 border-b p-2">
                  <Input
                    aria-label={`${zh ? "虚拟路径" : "Virtual path"} ${index + 1}`}
                    controlSize="sm"
                    value={schema.path}
                    onChange={(event) => {
                      const oldPath = schema.path;
                      const path = event.target.value;
                      setSchemas((items) =>
                        items.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, path } : item,
                        ),
                      );
                      if (rootPath === oldPath) setRootPath(path);
                    }}
                  />
                  {schemas.length > 1 ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={zh ? "移除 Schema" : "Remove schema"}
                      onClick={() =>
                        setSchemas((items) =>
                          items.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    >
                      <X />
                    </Button>
                  ) : null}
                </div>
                <span
                  id={`protobuf-schema-source-label-${index}`}
                  className="sr-only"
                >
                  {`${zh ? "Schema 内容" : "Schema source"} ${index + 1}`}
                </span>
                <CodeEditor
                  ariaLabelledBy={`protobuf-schema-source-label-${index}`}
                  className="min-h-44"
                  value={schema.source}
                  language={getCodeLanguage("plain-text")}
                  languageName="plain-text"
                  historyControls={getEditorHistoryControls(locale)}
                  onChange={(value) =>
                    setSchemas((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, source: value } : item,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">
            {zh
              ? "import 仅从上方虚拟路径或内置 google/protobuf 类型解析，不会访问网络。"
              : "Imports resolve only from the virtual paths above or bundled google/protobuf types; no network access is used."}
          </p>
        </section>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">
              {operation === "encode"
                ? zh
                  ? "扩展 JSON 输入"
                  : "Extended JSON input"
                : encoding === "file"
                  ? zh
                    ? "二进制文件"
                    : "Binary file"
                  : `${encoding.toUpperCase()} ${zh ? "输入" : "input"}`}
            </h2>
            <span id="serialization-editor-label" className="sr-only">
              {operation === "encode"
                ? zh
                  ? "扩展 JSON 输入"
                  : "Extended JSON input"
                : `${encoding.toUpperCase()} ${zh ? "输入" : "input"}`}
            </span>
            {operation !== "encode" ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => binaryFileRef.current?.click()}
                >
                  <FileUp /> {zh ? "选择二进制文件" : "Choose binary file"}
                </Button>
                <input
                  ref={binaryFileRef}
                  className="sr-only"
                  type="file"
                  aria-label={
                    zh ? "选择二进制输入文件" : "Choose binary input file"
                  }
                  onChange={(event) => void uploadBinary(event)}
                />
              </>
            ) : null}
          </div>
          {operation === "encode" ? (
            <CodeEditor
              key="serialization-json"
              ariaLabelledBy="serialization-editor-label"
              className="min-h-80 flex-1"
              value={json}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(value) => {
                setJson(value);
                resetResult();
              }}
            />
          ) : encoding === "file" ? (
            <div className="bg-muted/20 flex min-h-80 flex-1 items-center justify-center rounded-md border p-6 text-center text-sm">
              {fileBytes
                ? `${fileName} · ${formatBytes(fileBytes.byteLength)}`
                : zh
                  ? "请选择本地二进制文件"
                  : "Choose a local binary file"}
            </div>
          ) : (
            <CodeEditor
              key="serialization-binary"
              ariaLabelledBy="serialization-editor-label"
              className="min-h-80 flex-1"
              value={binaryText}
              language={getCodeLanguage("plain-text")}
              languageName="plain-text"
              historyControls={getEditorHistoryControls(locale)}
              onChange={(value) => {
                setBinaryText(value);
                resetResult();
              }}
            />
          )}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-xs font-semibold">
              {zh ? "输出" : "Output"}
            </h2>
            {(["json", "hex", "base64"] as const).map((mode) => (
              <Button
                key={mode}
                size="sm"
                variant={outputMode === mode ? "secondary" : "ghost"}
                aria-pressed={outputMode === mode}
                onClick={() => setOutputMode(mode)}
              >
                {mode === "json"
                  ? result?.kind === "protobuf-wire"
                    ? zh
                      ? "报告"
                      : "Report"
                    : "JSON"
                  : mode === "hex"
                    ? "Hex"
                    : "Base64"}
              </Button>
            ))}
            <Button
              size="icon"
              variant="ghost"
              aria-label={zh ? "复制输出" : "Copy output"}
              disabled={!result}
              onClick={() => result && void copyText(output, locale)}
            >
              <Clipboard />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={zh ? "下载输出" : "Download output"}
              disabled={!result}
              onClick={() => result && download(result)}
            >
              <Download />
            </Button>
          </div>
          {result ? (
            <div className="mb-2 flex flex-wrap gap-2 text-xs">
              <Badge variant="outline">{result.format.toUpperCase()}</Badge>
              <Badge variant="outline">
                {formatBytes(result.stats.inputBytes)} →{" "}
                {formatBytes(result.stats.outputBytes)}
              </Badge>
              {result.warnings.map((warning) => (
                <span
                  key={warning}
                  className="text-amber-700 dark:text-amber-300"
                >
                  {warning}
                </span>
              ))}
            </div>
          ) : null}
          <Textarea
            aria-label={zh ? "序列化输出" : "Serialization output"}
            className="min-h-80 flex-1 resize-none font-mono text-sm break-all"
            value={output}
            readOnly
            placeholder={
              zh ? "运行后在此显示结果" : "Run the tool to see output"
            }
          />
        </section>
      </div>
    </div>
  );
}
