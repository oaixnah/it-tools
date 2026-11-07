"use client";

import { Clipboard, Download, RefreshCw, ShieldCheck } from "lucide-react";
import * as React from "react";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import { useToolPresetAdapter } from "@/components/layout/tool-workspace-provider";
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
import { WorkspaceTextarea as Textarea } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  calculatePassphraseEntropy,
  generateSecureValues,
  passphraseMaximumWordCount,
  passphraseMinimumWordCount,
  passphraseRecommendedWordCount,
} from "@/lib/tools/secure-generator/transform";
import type {
  PassphraseSeparator,
  SecureCharacterOptions,
  SecureGeneratorDependencies,
  SecureGeneratorKind,
  SecureGeneratorRequest,
  SecureGeneratorResult,
} from "@/lib/tools/secure-generator/types";
import type { ToolError } from "@/lib/tools/types";
import { copyText, downloadText } from "../text/text-tool-shared";

const kinds: SecureGeneratorKind[] = [
  "uuid-v4",
  "uuid-v7",
  "ulid",
  "nanoid",
  "random-string",
  "password",
  "passphrase",
  "token",
  "api-secret",
  "csp-nonce",
];

const defaultCharacters: SecureCharacterOptions = {
  lowercase: true,
  uppercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
};

function copyFor(locale: Locale) {
  const zh = locale === "zh";
  return {
    modes: {
      "uuid-v4": "UUID v4",
      "uuid-v7": "UUID v7",
      ulid: "ULID",
      nanoid: "NanoID",
      "random-string": zh ? "随机字符串" : "Random string",
      password: zh ? "密码" : "Password",
      passphrase: zh ? "助记口令" : "Passphrase",
      token: "Token",
      "api-secret": "API Secret",
      "csp-nonce": "CSP Nonce",
    } satisfies Record<SecureGeneratorKind, string>,
    mode: zh ? "类型" : "Type",
    count: zh ? "数量" : "Count",
    length: zh ? "长度" : "Length",
    bytes: zh ? "字节数" : "Bytes",
    words: zh ? "单词数" : "Words",
    encoding: zh ? "编码" : "Encoding",
    separator: zh ? "分隔符" : "Separator",
    separators: {
      space: zh ? "空格" : "Space",
      hyphen: zh ? "连字符" : "Hyphen",
      underscore: zh ? "下划线" : "Underscore",
      period: zh ? "句点" : "Period",
    } satisfies Record<PassphraseSeparator, string>,
    lowercase: zh ? "小写字母" : "Lowercase",
    uppercase: zh ? "大写字母" : "Uppercase",
    numbers: zh ? "数字" : "Numbers",
    symbols: zh ? "符号" : "Symbols",
    ambiguous: zh ? "排除易混淆字符" : "Exclude ambiguous characters",
    generate: zh ? "安全生成" : "Generate securely",
    output: zh ? "生成结果" : "Generated values",
    empty: zh
      ? "选择参数后安全生成结果。"
      : "Choose settings and generate secure values.",
    copy: zh ? "复制全部" : "Copy all",
    download: zh ? "下载" : "Download",
    localNotice: zh
      ? "仅使用浏览器 Web Crypto；不会上传或回退到不安全随机数。"
      : "Uses browser Web Crypto only; values are never uploaded or generated with an insecure fallback.",
    entropy: (bits: number) =>
      zh
        ? `理论熵约 ${bits.toFixed(1)} bit`
        : `About ${bits.toFixed(1)} bits of entropy`,
    lowWordCount: zh
      ? "少于 6 个词低于 EFF 推荐配置。"
      : "Fewer than 6 words is below the EFF recommendation.",
  };
}

function localizedError(error: ToolError, locale: Locale) {
  if (locale === "en") return error.message;
  switch (error.path) {
    case "count":
      return "数量必须是 1 到 100 之间的整数。";
    case "length":
      return "长度超出当前生成类型允许的范围。";
    case "byteLength":
      return "Token 字节数必须是 16 到 128 之间的整数。";
    case "wordCount":
      return `单词数必须是 ${passphraseMinimumWordCount} 到 ${passphraseMaximumWordCount} 之间的整数。`;
    case "separator":
      return "请选择支持的助记口令分隔符。";
    case "characters":
      return "请至少选择一种字符组。";
    case "output":
      return "生成结果不能超过 128 KiB。";
    case "randomSource":
      return "浏览器没有提供可用的安全随机源，已停止生成。";
    default:
      return "安全生成失败，请检查参数。";
  }
}

function isKind(value: unknown): value is SecureGeneratorKind {
  return kinds.includes(value as SecureGeneratorKind);
}

const passphraseSeparators: PassphraseSeparator[] = [
  "space",
  "hyphen",
  "underscore",
  "period",
];

function isPassphraseSeparator(value: unknown): value is PassphraseSeparator {
  return passphraseSeparators.includes(value as PassphraseSeparator);
}

export function SecureGenerator({
  locale,
  dependencies,
}: {
  locale: Locale;
  dependencies?: SecureGeneratorDependencies;
}) {
  const copy = copyFor(locale);
  const [kind, setKind] = React.useState<SecureGeneratorKind>("uuid-v4");
  const [count, setCount] = React.useState(1);
  const [nanoidLength, setNanoidLength] = React.useState(21);
  const [randomStringLength, setRandomStringLength] = React.useState(32);
  const [passwordLength, setPasswordLength] = React.useState(20);
  const [passphraseWordCount, setPassphraseWordCount] = React.useState(
    passphraseRecommendedWordCount,
  );
  const [passphraseSeparator, setPassphraseSeparator] =
    React.useState<PassphraseSeparator>("space");
  const [tokenByteLength, setTokenByteLength] = React.useState(32);
  const [tokenEncoding, setTokenEncoding] = React.useState<
    "hex" | "base64" | "base64url"
  >("base64url");
  const [characters, setCharacters] =
    React.useState<SecureCharacterOptions>(defaultCharacters);
  const [result, setResult] = React.useState<SecureGeneratorResult | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();

  const settings = React.useMemo(
    () => ({
      kind,
      count,
      nanoidLength,
      randomStringLength,
      passwordLength,
      passphraseWordCount,
      passphraseSeparator,
      tokenByteLength,
      tokenEncoding,
      characters,
    }),
    [
      characters,
      count,
      kind,
      nanoidLength,
      passphraseSeparator,
      passphraseWordCount,
      passwordLength,
      randomStringLength,
      tokenByteLength,
      tokenEncoding,
    ],
  );

  const applySettings = React.useCallback((value: unknown) => {
    if (!value || typeof value !== "object") return false;
    const next = value as Record<string, unknown>;
    if (!isKind(next.kind)) return false;
    setKind(next.kind);
    if (typeof next.count === "number") setCount(next.count);
    if (typeof next.nanoidLength === "number")
      setNanoidLength(next.nanoidLength);
    if (typeof next.randomStringLength === "number")
      setRandomStringLength(next.randomStringLength);
    if (typeof next.passwordLength === "number")
      setPasswordLength(next.passwordLength);
    if (typeof next.passphraseWordCount === "number")
      setPassphraseWordCount(next.passphraseWordCount);
    if (isPassphraseSeparator(next.passphraseSeparator))
      setPassphraseSeparator(next.passphraseSeparator);
    if (typeof next.tokenByteLength === "number")
      setTokenByteLength(next.tokenByteLength);
    if (["hex", "base64", "base64url"].includes(String(next.tokenEncoding)))
      setTokenEncoding(next.tokenEncoding as typeof tokenEncoding);
    if (next.characters && typeof next.characters === "object") {
      const candidate = next.characters as Record<string, unknown>;
      if (
        [
          "lowercase",
          "uppercase",
          "numbers",
          "symbols",
          "excludeAmbiguous",
        ].every((key) => typeof candidate[key] === "boolean")
      ) {
        setCharacters(candidate as unknown as SecureCharacterOptions);
      }
    }
    setError(null);
    setResult(null);
    return true;
  }, []);

  useToolPresetAdapter({
    kind: "secure-generator",
    version: 1,
    capture: () => settings,
    apply: applySettings,
  });

  const request = React.useMemo<SecureGeneratorRequest>(() => {
    if (kind === "nanoid") return { kind, count, length: nanoidLength };
    if (kind === "random-string")
      return { kind, count, length: randomStringLength, characters };
    if (kind === "password")
      return { kind, count, length: passwordLength, characters };
    if (kind === "passphrase")
      return {
        kind,
        count,
        wordCount: passphraseWordCount,
        separator: passphraseSeparator,
      };
    if (kind === "token")
      return {
        kind,
        count,
        byteLength: tokenByteLength,
        encoding: tokenEncoding,
      };
    return { kind, count };
  }, [
    characters,
    count,
    kind,
    nanoidLength,
    passphraseSeparator,
    passphraseWordCount,
    passwordLength,
    randomStringLength,
    tokenByteLength,
    tokenEncoding,
  ]);

  React.useEffect(
    () =>
      registerRestore({
        kind: "secure-generator",
        hasContent: () => Boolean(result?.text),
        restore: (snapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "secure-generator" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Record<string, unknown>;
          if (
            applySettings(state.settings) &&
            state.result &&
            typeof state.result === "object"
          ) {
            const restored = state.result as SecureGeneratorResult;
            if (
              typeof restored.text === "string" &&
              Array.isArray(restored.values)
            )
              setResult(restored);
          }
        },
      }),
    [applySettings, registerRestore, result?.text],
  );

  function updateCharacter(key: keyof SecureCharacterOptions, value: boolean) {
    setCharacters((current) => ({ ...current, [key]: value }));
    setResult(null);
    setError(null);
  }

  async function generate() {
    const startedAt = Date.now();
    const next = generateSecureValues(request, dependencies);
    if (!next.ok) {
      setResult(null);
      setError(localizedError(next.error, locale));
      return;
    }
    setError(null);
    setResult(next.value);
    await recordSuccess({
      action: "generate",
      startedAt,
      input: request,
      output: next.value,
      detail: `${copy.modes[kind]} · ${next.value.values.length}`,
      snapshot: {
        version: 1,
        kind: "secure-generator",
        state: { settings, result: next.value },
      },
    });
  }

  const characterControls = kind === "random-string" || kind === "password";

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <div className="bg-muted/35 flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.mode}</span>
          <Select
            value={kind}
            onValueChange={(value) => {
              setKind(value as SecureGeneratorKind);
              setResult(null);
              setError(null);
            }}
          >
            <SelectTrigger aria-label={copy.mode} controlSize="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {kinds.map((item) => (
                <SelectItem key={item} value={item}>
                  {copy.modes[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs">
          <span>{copy.count}</span>
          <Input
            aria-label={copy.count}
            controlSize="sm"
            className="w-20"
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(event) => {
              setCount(Number(event.target.value));
              setResult(null);
            }}
          />
        </label>
        {kind === "nanoid" ? (
          <LengthControl
            label={copy.length}
            value={nanoidLength}
            min={1}
            max={128}
            onChange={(value) => {
              setNanoidLength(value);
              setResult(null);
              setError(null);
            }}
          />
        ) : null}
        {kind === "random-string" ? (
          <LengthControl
            label={copy.length}
            value={randomStringLength}
            min={1}
            max={1_024}
            onChange={(value) => {
              setRandomStringLength(value);
              setResult(null);
              setError(null);
            }}
          />
        ) : null}
        {kind === "password" ? (
          <LengthControl
            label={copy.length}
            value={passwordLength}
            min={8}
            max={256}
            onChange={(value) => {
              setPasswordLength(value);
              setResult(null);
              setError(null);
            }}
          />
        ) : null}
        {kind === "passphrase" ? (
          <>
            <LengthControl
              label={copy.words}
              value={passphraseWordCount}
              min={passphraseMinimumWordCount}
              max={passphraseMaximumWordCount}
              onChange={(value) => {
                setPassphraseWordCount(value);
                setResult(null);
                setError(null);
              }}
            />
            <label className="inline-flex items-center gap-1.5 text-xs">
              <span>{copy.separator}</span>
              <Select
                value={passphraseSeparator}
                onValueChange={(value) => {
                  setPassphraseSeparator(value as PassphraseSeparator);
                  setResult(null);
                  setError(null);
                }}
              >
                <SelectTrigger aria-label={copy.separator} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {passphraseSeparators.map((separator) => (
                    <SelectItem key={separator} value={separator}>
                      {copy.separators[separator]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </>
        ) : null}
        {kind === "token" ? (
          <>
            <LengthControl
              label={copy.bytes}
              value={tokenByteLength}
              min={16}
              max={128}
              onChange={(value) => {
                setTokenByteLength(value);
                setResult(null);
                setError(null);
              }}
            />
            <label className="inline-flex items-center gap-1.5 text-xs">
              <span>{copy.encoding}</span>
              <Select
                value={tokenEncoding}
                onValueChange={(value) => {
                  setTokenEncoding(value as typeof tokenEncoding);
                  setResult(null);
                }}
              >
                <SelectTrigger aria-label={copy.encoding} controlSize="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hex">Hex</SelectItem>
                  <SelectItem value="base64">Base64</SelectItem>
                  <SelectItem value="base64url">Base64URL</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </>
        ) : null}
        <Button size="sm" onClick={() => void generate()}>
          <RefreshCw />
          {copy.generate}
        </Button>
      </div>

      {characterControls ? (
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-b px-3 py-2 text-xs">
          {(["lowercase", "uppercase", "numbers", "symbols"] as const).map(
            (key) => (
              <label key={key} className={compactCheckboxLabelClasses}>
                <Checkbox
                  aria-label={copy[key]}
                  checked={characters[key]}
                  onCheckedChange={(checked) =>
                    updateCharacter(key, checked === true)
                  }
                />
                <span>{copy[key]}</span>
              </label>
            ),
          )}
          <label className={compactCheckboxLabelClasses}>
            <Checkbox
              aria-label={copy.ambiguous}
              checked={characters.excludeAmbiguous}
              onCheckedChange={(checked) =>
                updateCharacter("excludeAmbiguous", checked === true)
              }
            />
            <span>{copy.ambiguous}</span>
          </label>
        </div>
      ) : null}

      {kind === "passphrase" ? (
        <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 border-b px-3 py-2 text-xs">
          <span>
            {copy.entropy(calculatePassphraseEntropy(passphraseWordCount))}
          </span>
          {passphraseWordCount < passphraseRecommendedWordCount ? (
            <span className="text-amber-700 dark:text-amber-400">
              {copy.lowWordCount}
            </span>
          ) : null}
        </div>
      ) : null}

      <p className="text-muted-foreground flex items-center gap-2 border-b px-3 py-2 text-xs">
        <ShieldCheck className="text-primary size-3.5 shrink-0" />
        {copy.localNotice}
      </p>
      {error ? (
        <p
          role="alert"
          className="border-b px-3 py-2 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      <section className="flex min-h-[420px] flex-1 flex-col p-3">
        <div className="mb-2 flex flex-wrap items-center gap-1">
          <label
            className="mr-auto text-xs font-semibold"
            htmlFor="secure-generator-output"
          >
            {copy.output}
          </label>
          <Button
            size="sm"
            variant="ghost"
            disabled={!result?.text}
            onClick={() => void copyText(result?.text ?? "", locale)}
          >
            <Clipboard />
            {copy.copy}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!result?.text}
            onClick={() =>
              result &&
              downloadText(result.text, result.fileName, result.mimeType)
            }
          >
            <Download />
            {copy.download}
          </Button>
        </div>
        <Textarea
          id="secure-generator-output"
          aria-label={copy.output}
          className="bg-muted/20 min-h-96 flex-1 resize-none font-mono text-sm"
          value={result?.text ?? ""}
          readOnly
          spellCheck={false}
          placeholder={copy.empty}
        />
      </section>
    </div>
  );
}

function LengthControl({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-xs">
      <span>{label}</span>
      <Input
        aria-label={label}
        controlSize="sm"
        className="w-20"
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
