"use client";

import {
  Clipboard,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolTextOutput } from "@/components/layout/tool-workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import {
  csrGeneratorCopyFor,
  csrGeneratorErrorCopyFor,
} from "@/lib/i18n/tool-copy/csr-generator";
import {
  csrGeneratorKeyInputByteLimit,
  type CsrGenerationRequest,
  type CsrGenerationResult,
  type CsrGeneratorKeyAlgorithm,
  type CsrGeneratorSanEntry,
  type CsrGeneratorSubject,
} from "@/lib/tools/csr-generator/types";
import type { EcCurve, KeyHash, RsaKeySize } from "@/lib/tools/key-pair/types";
import type { ToolError, ToolExecutor } from "@/lib/tools/types";
import { downloadParts } from "../download-shared";
import { copyText } from "../text/text-tool-shared";
import { csrGeneratorWorkerExecutor } from "./worker-executor";
import { ToolErrorAlert, ToolResultEmpty } from "../tool-feedback-shared";

type Mode = "generate" | "import";

const emptySubject: CsrGeneratorSubject = {
  commonName: "",
  organization: "",
  organizationalUnit: "",
  locality: "",
  stateOrProvince: "",
  country: "",
};

function localizeError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  const errors = csrGeneratorErrorCopyFor(locale);
  if (error.code === "CANCELLED") return errors.cancelled;
  if (error.path === "timeout") return errors.timeout;
  if (error.path === "worker") return errors.worker;
  if (error.code === "LIMIT_EXCEEDED") return errors.limitExceeded;
  if (error.code === "EMPTY_INPUT") return errors.emptyInput;
  if (error.message.includes("Country")) return errors.country;
  if (error.message.includes("Punycode")) return errors.punycode;
  if (error.message.includes("private") || error.path === "privateKey")
    return errors.privateKey;
  return formatLocalizedCopy(errors.fallback, { message: error.message });
}

function wipeResult(result: CsrGenerationResult | null) {
  result?.generatedKey?.privateKeyDer.fill(0);
}

function keyDescription(result: CsrGenerationResult) {
  const key = result.report.publicKey;
  if (key.kind === "rsa") return `RSA ${key.modulusLength ?? "?"}`;
  if (key.kind === "ec") return `EC ${key.namedCurve ?? "?"}`;
  return key.name;
}

export function CsrGenerator({
  locale,
  executor = csrGeneratorWorkerExecutor,
}: {
  locale: Locale;
  executor?: ToolExecutor<CsrGenerationRequest, CsrGenerationResult>;
}) {
  const copy = csrGeneratorCopyFor(locale);
  const errors = csrGeneratorErrorCopyFor(locale);
  const [mode, setMode] = React.useState<Mode>("generate");
  const [keyAlgorithm, setKeyAlgorithm] =
    React.useState<CsrGeneratorKeyAlgorithm>("ecdsa");
  const [hash, setHash] = React.useState<KeyHash>("SHA-256");
  const [rsaKeySize, setRsaKeySize] = React.useState<RsaKeySize>(3072);
  const [curve, setCurve] = React.useState<EcCurve>("P-256");
  const [subject, setSubject] =
    React.useState<CsrGeneratorSubject>(emptySubject);
  const [sans, setSans] = React.useState<CsrGeneratorSanEntry[]>([
    { type: "dns", value: "" },
  ]);
  const [privateSource, setPrivateSource] = React.useState("");
  const [file, setFile] = React.useState<{
    name: string;
    bytes: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const [result, setResult] = React.useState<CsrGenerationResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [running, setRunning] = React.useState(false);
  const [privateVisible, setPrivateVisible] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const resultRef = React.useRef<CsrGenerationResult | null>(null);
  const fileBytesRef = React.useRef<Uint8Array<ArrayBuffer> | null>(null);

  useToolTextOutput(result?.csrPem ?? "");

  React.useEffect(() => {
    resultRef.current = result;
  }, [result]);
  React.useEffect(() => {
    fileBytesRef.current = file?.bytes ?? null;
  }, [file]);
  React.useEffect(
    () => () => {
      controllerRef.current?.abort();
      wipeResult(resultRef.current);
      fileBytesRef.current?.fill(0);
    },
    [],
  );

  function discardResult() {
    wipeResult(resultRef.current);
    resultRef.current = null;
    setResult(null);
    setError(null);
    setPrivateVisible(false);
  }

  function updateSubject(field: keyof CsrGeneratorSubject, value: string) {
    setSubject((current) => ({ ...current, [field]: value }));
    discardResult();
  }

  function clearFile() {
    fileBytesRef.current?.fill(0);
    fileBytesRef.current = null;
    setFile(null);
  }

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    if (selected.size > csrGeneratorKeyInputByteLimit) {
      toast.error(errors.fileTooLarge);
      return;
    }
    try {
      const bytes = new Uint8Array(await selected.arrayBuffer());
      clearFile();
      setFile({ name: selected.name, bytes });
      setPrivateSource("");
      discardResult();
    } catch {
      toast.error(errors.fileReadFailed);
    }
  }

  async function run() {
    controllerRef.current?.abort();
    discardResult();
    const controller = new AbortController();
    controllerRef.current = controller;
    setRunning(true);
    const common = {
      keyAlgorithm,
      hash,
      curve,
      subject,
      subjectAlternativeNames: sans.filter((entry) => entry.value.trim()),
    };
    const request: CsrGenerationRequest =
      mode === "generate"
        ? { ...common, mode, rsaKeySize }
        : {
            ...common,
            mode,
            source: file
              ? { kind: "file", bytes: file.bytes, fileName: file.name }
              : { kind: "text", text: privateSource },
          };
    const next = await executor.execute(request, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setRunning(false);
    if (!next.ok) {
      if (next.error.code !== "CANCELLED") {
        setError(localizeError(next.error, locale));
      }
      return;
    }
    resultRef.current = next.value;
    setResult(next.value);
  }

  function clear() {
    controllerRef.current?.abort();
    setRunning(false);
    discardResult();
    clearFile();
    setPrivateSource("");
    setSubject(emptySubject);
    setSans([{ type: "dns", value: "" }]);
  }

  const subjectInputs: Array<{
    field: keyof CsrGeneratorSubject;
    label: string;
    placeholder?: string;
    maxLength: number;
  }> = [
    { field: "commonName", label: copy.commonName, maxLength: 256 },
    { field: "organization", label: copy.organization, maxLength: 256 },
    {
      field: "organizationalUnit",
      label: copy.organizationalUnit,
      maxLength: 256,
    },
    { field: "locality", label: copy.locality, maxLength: 256 },
    { field: "stateOrProvince", label: copy.state, maxLength: 256 },
    {
      field: "country",
      label: copy.country,
      placeholder: copy.countryPlaceholder,
      maxLength: 2,
    },
  ];

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap items-center gap-2 border-b p-3">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.mode}</span>
          <Select
            value={mode}
            onValueChange={(value) => {
              setMode(value as Mode);
              clearFile();
              setPrivateSource("");
              discardResult();
            }}
          >
            <SelectTrigger aria-label={copy.mode} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="generate">{copy.generateMode}</SelectItem>
              <SelectItem value="import">{copy.importMode}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.algorithm}</span>
          <Select
            value={keyAlgorithm}
            onValueChange={(value) => {
              setKeyAlgorithm(value as CsrGeneratorKeyAlgorithm);
              discardResult();
            }}
          >
            <SelectTrigger aria-label={copy.algorithm} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ecdsa">ECDSA</SelectItem>
              <SelectItem value="rsa">RSA PKCS#1 v1.5</SelectItem>
            </SelectContent>
          </Select>
        </label>
        {keyAlgorithm === "rsa" ? (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.rsaSize}</span>
            <Select
              value={String(rsaKeySize)}
              onValueChange={(value) => {
                setRsaKeySize(Number(value) as RsaKeySize);
                discardResult();
              }}
            >
              <SelectTrigger aria-label={copy.rsaSize} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[2048, 3072, 4096].map((bits) => (
                  <SelectItem key={bits} value={String(bits)}>
                    {bits}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : (
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span>{copy.curve}</span>
            <Select
              value={curve}
              onValueChange={(value) => {
                setCurve(value as EcCurve);
                discardResult();
              }}
            >
              <SelectTrigger aria-label={copy.curve} controlSize="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["P-256", "P-384", "P-521"] as const).map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        )}
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.hash}</span>
          <Select
            value={hash}
            onValueChange={(value) => {
              setHash(value as KeyHash);
              discardResult();
            }}
          >
            <SelectTrigger aria-label={copy.hash} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["SHA-256", "SHA-384", "SHA-512"] as const).map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <Button size="sm" disabled={running} onClick={() => void run()}>
          <ShieldCheck /> {copy.generate}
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
            <Square /> {copy.cancel}
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={clear}>
          <Trash2 /> {copy.clear}
        </Button>
      </div>

      <div className="grid flex-1 gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5 border-b p-4 lg:border-r lg:border-b-0">
          {mode === "import" ? (
            <section className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => fileRef.current?.click()}
                >
                  <FileUp /> {copy.chooseFile}
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  className="sr-only"
                  accept=".jwk,.json,.pem,.key,.der,application/json,text/plain,application/octet-stream"
                  aria-label={copy.chooseFile}
                  onChange={(event) => void chooseFile(event)}
                />
                {file ? (
                  <Badge variant="secondary">
                    {copy.selectedFile}: {file.name}
                    <button
                      type="button"
                      className="ml-1 rounded p-0.5"
                      aria-label={copy.removeFile}
                      onClick={() => {
                        clearFile();
                        discardResult();
                      }}
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ) : null}
              </div>
              {!file ? (
                <label className="block space-y-1 text-sm">
                  <span className="font-medium">{copy.privateInput}</span>
                  <Textarea
                    aria-label={copy.privateInput}
                    className="min-h-40 font-mono text-xs"
                    value={privateSource}
                    placeholder={copy.privatePlaceholder}
                    spellCheck={false}
                    onChange={(event) => {
                      setPrivateSource(event.target.value);
                      discardResult();
                    }}
                  />
                </label>
              ) : null}
            </section>
          ) : null}

          <section className="space-y-3">
            <h2 className="font-semibold">{copy.subject}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {subjectInputs.map(({ field, label, placeholder, maxLength }) => (
                <label key={field} className="block space-y-1 text-sm">
                  <span>{label}</span>
                  <Input
                    aria-label={label}
                    value={subject[field]}
                    placeholder={placeholder}
                    maxLength={maxLength}
                    onChange={(event) =>
                      updateSubject(field, event.target.value)
                    }
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{copy.san}</h2>
              <Button
                size="sm"
                variant="outline"
                disabled={sans.length >= 100}
                onClick={() =>
                  setSans((current) => [...current, { type: "dns", value: "" }])
                }
              >
                <Plus /> {copy.addSan}
              </Button>
            </div>
            <div className="space-y-2">
              {sans.map((entry, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Select
                    value={entry.type}
                    onValueChange={(value) => {
                      setSans((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? {
                                ...item,
                                type: value as CsrGeneratorSanEntry["type"],
                              }
                            : item,
                        ),
                      );
                      discardResult();
                    }}
                  >
                    <SelectTrigger
                      aria-label={`${copy.sanType} ${index + 1}`}
                      className="w-28"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dns">{copy.dns}</SelectItem>
                      <SelectItem value="ip">{copy.ip}</SelectItem>
                      <SelectItem value="email">{copy.email}</SelectItem>
                      <SelectItem value="url">{copy.url}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    aria-label={`${copy.sanValue} ${index + 1}`}
                    className="min-w-0 flex-1"
                    value={entry.value}
                    onChange={(event) => {
                      const value = event.target.value;
                      setSans((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, value } : item,
                        ),
                      );
                      discardResult();
                    }}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`${copy.removeSan} ${index + 1}`}
                    onClick={() => {
                      setSans((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      );
                      discardResult();
                    }}
                  >
                    <X />
                  </Button>
                </div>
              ))}
            </div>
          </section>

          <div className="bg-muted/40 space-y-1 rounded-lg border p-3 text-xs">
            <p className="flex gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" /> {copy.privacy}
            </p>
            <p>{copy.offline}</p>
          </div>
          {error ? (
            <ToolErrorAlert variant="bare">{error}</ToolErrorAlert>
          ) : null}
        </div>

        <div className="space-y-4 p-4">
          {result ? (
            <>
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">{copy.result}</h2>
                  <Badge variant="secondary">
                    <ShieldCheck className="size-3" /> {keyDescription(result)}
                  </Badge>
                </div>
                <Textarea
                  aria-label="CSR PEM"
                  className="min-h-48 font-mono text-xs"
                  value={result.csrPem}
                  readOnly
                  spellCheck={false}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText(result.csrPem, locale)}
                  >
                    <Clipboard /> {copy.copyCsr}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadParts(
                        [result.csrPem],
                        "application/pkcs10",
                        "request.csr.pem",
                      )
                    }
                  >
                    <Download /> {copy.downloadCsrPem}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadParts(
                        [result.csrDer],
                        "application/pkcs10",
                        "request.csr.der",
                      )
                    }
                  >
                    <Download /> {copy.downloadCsrDer}
                  </Button>
                </div>
              </section>

              <section className="grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">
                    {copy.signature}
                  </span>
                  <p>
                    {result.report.signature.name}
                    {result.report.signature.hash
                      ? ` · ${result.report.signature.hash}`
                      : ""}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {copy.publicKey}
                  </span>
                  <p>{keyDescription(result)}</p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground">
                    {copy.subjectResult}
                  </span>
                  <p className="break-all">
                    {result.report.subject.displayName || "—"}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground">
                    {copy.csrFingerprint}
                  </span>
                  <p className="font-mono text-xs break-all">
                    {result.report.fingerprints.csrSha256}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground">
                    {copy.spkiFingerprint}
                  </span>
                  <p className="font-mono text-xs break-all">
                    {result.report.fingerprints.spkiSha256}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground">
                    {copy.requestedSans}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {result.report.requestedExtensions.subjectAlternativeNames
                      .length ? (
                      result.report.requestedExtensions.subjectAlternativeNames.map(
                        (item) => (
                          <Badge
                            key={`${item.type}:${item.value}`}
                            variant="outline"
                          >
                            {item.type.toUpperCase()}: {item.value}
                          </Badge>
                        ),
                      )
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                </div>
              </section>

              {result.generatedKey ? (
                <section className="space-y-3 rounded-lg border p-3">
                  <h2 className="font-semibold">{copy.generatedKey}</h2>
                  <p className="text-destructive flex gap-2 text-sm">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                    {copy.privateWarning}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPrivateVisible((current) => !current)}
                  >
                    {privateVisible ? <EyeOff /> : <Eye />}
                    {privateVisible ? copy.hidePrivate : copy.revealPrivate}
                  </Button>
                  {privateVisible ? (
                    <div className="space-y-2">
                      <Textarea
                        aria-label="Private key PKCS#8 PEM"
                        className="min-h-40 font-mono text-xs"
                        value={result.generatedKey.privateKeyPem}
                        readOnly
                        spellCheck={false}
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void copyText(
                              result.generatedKey!.privateKeyPem,
                              locale,
                            )
                          }
                        >
                          <Clipboard /> {copy.copyPrivate}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadParts(
                              [result.generatedKey!.privateKeyPem],
                              "application/pkcs8",
                              "private-key.pkcs8.pem",
                            )
                          }
                        >
                          <Download /> {copy.downloadPrivatePem}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadParts(
                              [result.generatedKey!.privateKeyDer],
                              "application/pkcs8",
                              "private-key.pkcs8.der",
                            )
                          }
                        >
                          <Download /> {copy.downloadPrivateDer}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadParts(
                          [result.generatedKey!.publicKeyPem],
                          "application/x-pem-file",
                          "public-key.spki.pem",
                        )
                      }
                    >
                      <Download /> {copy.downloadPublicPem}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadParts(
                          [result.generatedKey!.publicKeyDer],
                          "application/octet-stream",
                          "public-key.spki.der",
                        )
                      }
                    >
                      <Download /> {copy.downloadPublicDer}
                    </Button>
                  </div>
                </section>
              ) : null}

              <p className="bg-muted/40 rounded-lg border p-3 text-xs">
                {copy.caNotice}
              </p>
            </>
          ) : (
            <ToolResultEmpty className="min-h-72">
              <ShieldCheck className="size-8" />
              <p>{copy.generate}</p>
            </ToolResultEmpty>
          )}
        </div>
      </div>
    </div>
  );
}
