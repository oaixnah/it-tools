"use client";

import { Download, Eraser, ImageDown, Play, ShieldCheck } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkspaceInput } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import { formatLocalizedCopy } from "@/lib/i18n/copy";
import { contactQrGeneratorCopyFor } from "@/lib/i18n/tool-copy/contact-qr-generator";
import { generateContactQrCode } from "@/lib/tools/qr-code/contact-transform";
import type {
  ContactQrGenerationInput,
  ContactQrGenerationResult,
} from "@/lib/tools/qr-code/contact-types";
import {
  defaultQrCodeOptions,
  maximumQrCodeMargin,
  minimumQrCodeMargin,
} from "@/lib/tools/qr-code/transform";
import type { QrErrorCorrectionLevel } from "@/lib/tools/qr-code/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { downloadHref } from "../download-shared";
import { downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

const errorCorrectionLevels = ["L", "M", "Q", "H"] as const;
const colorPattern = /^#[0-9A-Fa-f]{6}$/u;

interface ContactQrAppearance {
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

function initialState(): ContactQrGenerationInput {
  return {
    version: 1,
    displayName: "",
    familyName: "",
    givenName: "",
    organization: "",
    phone: "",
    email: "",
    address: {
      street: "",
      locality: "",
      region: "",
      postalCode: "",
      country: "",
    },
    url: "",
    ...defaultQrCodeOptions,
  };
}

function isContactState(value: unknown): value is ContactQrGenerationInput {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<ContactQrGenerationInput>;
  const address = state.address as
    Partial<ContactQrGenerationInput["address"]> | undefined;
  return (
    state.version === 1 &&
    typeof state.displayName === "string" &&
    typeof state.familyName === "string" &&
    typeof state.givenName === "string" &&
    typeof state.organization === "string" &&
    typeof state.phone === "string" &&
    typeof state.email === "string" &&
    Boolean(address) &&
    typeof address?.street === "string" &&
    typeof address.locality === "string" &&
    typeof address.region === "string" &&
    typeof address.postalCode === "string" &&
    typeof address.country === "string" &&
    errorCorrectionLevels.includes(
      state.errorCorrectionLevel as QrErrorCorrectionLevel,
    ) &&
    typeof state.margin === "number" &&
    typeof state.foreground === "string" &&
    typeof state.background === "string"
  );
}

function isAppearance(value: unknown): value is ContactQrAppearance {
  if (!value || typeof value !== "object") return false;
  const appearance = value as Partial<ContactQrAppearance>;
  return (
    errorCorrectionLevels.includes(
      appearance.errorCorrectionLevel as QrErrorCorrectionLevel,
    ) &&
    Number.isInteger(appearance.margin) &&
    Number(appearance.margin) >= minimumQrCodeMargin &&
    Number(appearance.margin) <= maximumQrCodeMargin &&
    typeof appearance.foreground === "string" &&
    colorPattern.test(appearance.foreground) &&
    typeof appearance.background === "string" &&
    colorPattern.test(appearance.background) &&
    appearance.foreground.toLowerCase() !== appearance.background.toLowerCase()
  );
}

function localizedError(error: ToolError, locale: Locale) {
  const copy = contactQrGeneratorCopyFor(locale);
  if (error.path === "displayName") return copy.emptyDisplayName;
  if (error.path === "phone") return copy.invalidPhone;
  if (error.path === "email") return copy.invalidEmail;
  if (error.path === "url") return copy.invalidUrl;
  if (error.path === "address") return copy.invalidAddress;
  if (error.path === "margin")
    return formatLocalizedCopy(copy.invalidMargin, {
      minimum: minimumQrCodeMargin,
      maximum: maximumQrCodeMargin,
    });
  if (error.path === "foreground") return copy.invalidForeground;
  if (error.path === "background") return copy.invalidBackground;
  if (error.path === "payload") return copy.tooLarge;
  return copy.renderFailed;
}

export function ContactQrGenerator({ locale }: { locale: Locale }) {
  const copy = contactQrGeneratorCopyFor(locale);
  const [state, setState] =
    React.useState<ContactQrGenerationInput>(initialState);
  const [result, setResult] = React.useState<ContactQrGenerationResult | null>(
    null,
  );
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const generationId = React.useRef(0);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(result?.payload ?? "");

  React.useEffect(() => {
    if (!result) {
      setPreviewUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(
      new Blob([result.qrCode.svg], {
        type: "image/svg+xml;charset=utf-8",
      }),
    );
    setPreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [result]);

  const update = React.useCallback((next: ContactQrGenerationInput) => {
    generationId.current += 1;
    setState(next);
    setResult(null);
    setError(null);
    setGenerating(false);
  }, []);

  const execute = React.useCallback(
    async (nextState: ContactQrGenerationInput, record: boolean) => {
      const id = generationId.current + 1;
      generationId.current = id;
      const startedAt = Date.now();
      setGenerating(true);
      setError(null);
      const next = await generateContactQrCode(nextState);
      if (generationId.current !== id) return;
      setGenerating(false);
      if (!next.ok) {
        setResult(null);
        setError(localizedError(next.error, locale));
        return;
      }
      setResult(next.value);
      if (record) {
        void recordSuccess({
          action: "generate",
          startedAt,
          input: nextState,
          output: {
            byteLength: next.value.qrCode.byteLength,
            qrVersion: next.value.qrCode.qrVersion,
          },
          detail: nextState.displayName.trim(),
          snapshot: {
            version: 1,
            kind: "contact-qr-generator",
            state: nextState,
          },
        });
      }
    },
    [locale, recordSuccess],
  );

  useToolPresetAdapter({
    kind: "contact-qr-appearance",
    version: 1,
    capture: () => ({
      errorCorrectionLevel: state.errorCorrectionLevel,
      margin: state.margin,
      foreground: state.foreground,
      background: state.background,
    }),
    apply: (value) => {
      if (!isAppearance(value)) return false;
      update({ ...state, ...value });
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "contact-qr-generator",
        hasContent: () => Boolean(state.displayName || result),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "contact-qr-generator" ||
            !isContactState(snapshot.state)
          )
            return;
          setState(snapshot.state);
          setResult(null);
          setError(null);
          void execute(snapshot.state, false);
        },
      }),
    [execute, registerRestore, result, state],
  );

  const canGenerate = state.displayName.trim().length > 0;
  const onShortcut = (event: React.KeyboardEvent) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key === "Enter" &&
      canGenerate
    ) {
      event.preventDefault();
      void execute(state, true);
    }
  };

  function updateAddress(
    key: keyof ContactQrGenerationInput["address"],
    value: string,
  ) {
    update({ ...state, address: { ...state.address, [key]: value } });
  }

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button
          type="button"
          size="sm"
          disabled={generating || !canGenerate}
          onClick={() => void execute(state, true)}
        >
          <Play />
          {generating ? copy.generating : copy.generate}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            update({
              ...initialState(),
              displayName: "Ada Lovelace",
              familyName: "Lovelace",
              givenName: "Ada",
              organization: "Analytical Engines",
              phone: "+44 20 7946 0958",
              email: "ada@example.com",
              address: {
                street: "12 St James's Square",
                locality: "London",
                region: "",
                postalCode: "SW1Y 4LB",
                country: "United Kingdom",
              },
              url: "https://example.com/ada",
            })
          }
        >
          {copy.sample}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => update(initialState())}
        >
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid flex-1 lg:grid-cols-2 lg:divide-x">
        <section className="flex min-h-96 min-w-0 flex-col gap-5 p-3">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.identity}
            </legend>
            <label className="flex flex-col gap-2 sm:col-span-2">
              <span className="text-xs font-semibold">{copy.displayName}</span>
              <WorkspaceInput
                aria-label={copy.displayName}
                value={state.displayName}
                placeholder={copy.displayNamePlaceholder}
                autoComplete="name"
                onChange={(event) =>
                  update({ ...state, displayName: event.target.value })
                }
                onKeyDown={onShortcut}
              />
            </label>
            {(
              [
                ["familyName", copy.familyName, "family-name"],
                ["givenName", copy.givenName, "given-name"],
                ["organization", copy.organization, "organization"],
              ] as const
            ).map(([key, label, autoComplete]) => (
              <div
                key={key}
                className={key === "organization" ? "sm:col-span-2" : ""}
              >
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">{label}</span>
                  <Input
                    aria-label={label}
                    value={state[key]}
                    autoComplete={autoComplete}
                    onChange={(event) =>
                      update({ ...state, [key]: event.target.value })
                    }
                    onKeyDown={onShortcut}
                  />
                </label>
              </div>
            ))}
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.contact}
            </legend>
            {(
              [
                ["phone", copy.phone, "tel"],
                ["email", copy.email, "email"],
                ["url", copy.url, "url"],
              ] as const
            ).map(([key, label, type]) => (
              <div key={key} className={key === "url" ? "sm:col-span-2" : ""}>
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">{label}</span>
                  <Input
                    aria-label={label}
                    type={type}
                    value={state[key]}
                    autoComplete={key === "url" ? "url" : type}
                    onChange={(event) =>
                      update({ ...state, [key]: event.target.value })
                    }
                    onKeyDown={onShortcut}
                  />
                </label>
              </div>
            ))}
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.address}
            </legend>
            {(
              [
                ["street", copy.street, "street-address"],
                ["locality", copy.locality, "address-level2"],
                ["region", copy.region, "address-level1"],
                ["postalCode", copy.postalCode, "postal-code"],
                ["country", copy.country, "country-name"],
              ] as const
            ).map(([key, label, autoComplete]) => (
              <div
                key={key}
                className={
                  key === "street" || key === "country" ? "sm:col-span-2" : ""
                }
              >
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-semibold">{label}</span>
                  <Input
                    aria-label={label}
                    value={state.address[key]}
                    autoComplete={autoComplete}
                    onChange={(event) => updateAddress(key, event.target.value)}
                    onKeyDown={onShortcut}
                  />
                </label>
              </div>
            ))}
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-xs font-semibold">
              {copy.appearance}
            </legend>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">
                {copy.errorCorrection}
              </span>
              <Select
                value={state.errorCorrectionLevel}
                onValueChange={(value: QrErrorCorrectionLevel) =>
                  update({ ...state, errorCorrectionLevel: value })
                }
              >
                <SelectTrigger aria-label={copy.errorCorrection}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {errorCorrectionLevels.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.margin}</span>
              <Input
                aria-label={copy.margin}
                type="number"
                controlSize="sm"
                min={minimumQrCodeMargin}
                max={maximumQrCodeMargin}
                step={1}
                value={state.margin}
                onChange={(event) =>
                  update({ ...state, margin: Number(event.target.value) })
                }
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.foreground}</span>
              <Input
                aria-label={copy.foreground}
                type="color"
                controlSize="sm"
                value={state.foreground}
                className="cursor-pointer p-1"
                onChange={(event) =>
                  update({ ...state, foreground: event.target.value })
                }
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold">{copy.background}</span>
              <Input
                aria-label={copy.background}
                type="color"
                controlSize="sm"
                value={state.background}
                className="cursor-pointer p-1"
                onChange={(event) =>
                  update({ ...state, background: event.target.value })
                }
              />
            </label>
          </fieldset>

          {error ? (
            <ToolErrorAlert variant="plain">{error}</ToolErrorAlert>
          ) : null}
        </section>

        <section className="flex min-h-96 min-w-0 flex-col gap-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold">{copy.result}</h2>
            {result ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadText(
                      result.qrCode.svg,
                      "contact-qr-code.svg",
                      "image/svg+xml;charset=utf-8",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <Download />
                  {copy.downloadSvg}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    downloadHref(
                      result.qrCode.pngDataUrl,
                      "contact-qr-code.png",
                    );
                    toast.success(copy.downloaded);
                  }}
                >
                  <ImageDown />
                  {copy.downloadPng}
                </Button>
              </div>
            ) : null}
          </div>

          {result && previewUrl ? (
            <>
              <div className="bg-checkerboard flex min-h-80 flex-1 items-center justify-center overflow-auto rounded-md border p-6">
                {/* Blob-backed image avoids injecting generated SVG markup. */}
                <img
                  src={previewUrl}
                  alt={copy.previewAlt}
                  className="max-h-[32rem] max-w-full rounded-sm"
                />
              </div>
              <p className="text-muted-foreground text-xs">
                {result.qrCode.byteLength} {copy.bytes} · {copy.version}{" "}
                {result.qrCode.qrVersion} · {result.qrCode.moduleCount} ×{" "}
                {result.qrCode.moduleCount} {copy.modules} ·{" "}
                {result.qrCode.input.errorCorrectionLevel}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{copy.empty}</p>
          )}
        </section>
      </div>
    </div>
  );
}
