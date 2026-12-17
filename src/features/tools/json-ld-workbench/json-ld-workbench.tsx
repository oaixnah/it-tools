"use client";

import { json } from "@codemirror/lang-json";
import {
  Braces,
  Clipboard,
  Download,
  Eraser,
  Plus,
  SearchCheck,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { useToolExecutionHistory } from "@/components/layout/tool-history-provider";
import {
  useToolPresetAdapter,
  useToolTextOutput,
} from "@/components/layout/tool-workspace-provider";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input as WorkspaceInput } from "@/components/ui/input";
import { Textarea as WorkspaceTextarea } from "@/components/ui/textarea";
import { WorkspaceCodeEditor } from "@/features/tools/workspace-fields";
import type { Locale } from "@/lib/i18n/config";
import {
  jsonLdWorkbenchCopyFor,
  jsonLdWorkbenchDiagnosticCopyFor,
  jsonLdWorkbenchSampleCopyFor,
} from "@/lib/i18n/tool-copy/json-ld-workbench";
import {
  analyzeJsonLd,
  generateJsonLdTemplate,
} from "@/lib/tools/seo-metadata/json-ld";
import type {
  JsonLdAnalysis,
  JsonLdAvailability,
  JsonLdBreadcrumbItemInput,
  JsonLdFaqItemInput,
  JsonLdTemplateInput,
  JsonLdTemplateKind,
  SeoDiagnostic,
} from "@/lib/tools/seo-metadata/types";
import type { ToolError } from "@/lib/tools/types";
import type { ToolHistorySnapshot } from "@/lib/workspace/history-storage";
import { getEditorHistoryControls } from "../editor-history";
import { copyText, downloadText } from "../text/text-tool-shared";
import { ToolErrorAlert } from "../tool-feedback-shared";

interface JsonLdFields {
  name: string;
  description: string;
  url: string;
  image: string;
  author: string;
  datePublished: string;
  dateModified: string;
  logo: string;
  sameAs: string;
  telephone: string;
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  addressCountry: string;
  sku: string;
  brand: string;
  price: string;
  priceCurrency: string;
  availability: JsonLdAvailability | "";
  offerUrl: string;
  faqItems: JsonLdFaqItemInput[];
  breadcrumbItems: JsonLdBreadcrumbItemInput[];
}

interface JsonLdState {
  kind: JsonLdTemplateKind;
  fields: JsonLdFields;
  source: string;
}

const templateKinds: JsonLdTemplateKind[] = [
  "Article",
  "Organization",
  "LocalBusiness",
  "Product",
  "FAQPage",
  "BreadcrumbList",
];
const availabilityValues: JsonLdAvailability[] = [
  "InStock",
  "OutOfStock",
  "PreOrder",
  "BackOrder",
];

function emptyFields(): JsonLdFields {
  return {
    name: "",
    description: "",
    url: "",
    image: "",
    author: "",
    datePublished: "",
    dateModified: "",
    logo: "",
    sameAs: "",
    telephone: "",
    streetAddress: "",
    addressLocality: "",
    addressRegion: "",
    postalCode: "",
    addressCountry: "",
    sku: "",
    brand: "",
    price: "",
    priceCurrency: "",
    availability: "",
    offerUrl: "",
    faqItems: [{ question: "", answer: "" }],
    breadcrumbItems: [{ name: "", item: "" }],
  };
}

function isKind(value: unknown): value is JsonLdTemplateKind {
  return templateKinds.includes(value as JsonLdTemplateKind);
}

function isFields(value: unknown): value is JsonLdFields {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<JsonLdFields>;
  const stringKeys: Array<keyof JsonLdFields> = [
    "name",
    "description",
    "url",
    "image",
    "author",
    "datePublished",
    "dateModified",
    "logo",
    "sameAs",
    "telephone",
    "streetAddress",
    "addressLocality",
    "addressRegion",
    "postalCode",
    "addressCountry",
    "sku",
    "brand",
    "price",
    "priceCurrency",
    "availability",
    "offerUrl",
  ];
  return (
    stringKeys.every((key) => typeof candidate[key] === "string") &&
    (candidate.availability === "" ||
      availabilityValues.includes(
        candidate.availability as JsonLdAvailability,
      )) &&
    Array.isArray(candidate.faqItems) &&
    candidate.faqItems.every(
      (item) =>
        item &&
        typeof item.question === "string" &&
        typeof item.answer === "string",
    ) &&
    Array.isArray(candidate.breadcrumbItems) &&
    candidate.breadcrumbItems.every(
      (item) =>
        item && typeof item.name === "string" && typeof item.item === "string",
    )
  );
}

function requestFor(
  kind: JsonLdTemplateKind,
  fields: JsonLdFields,
): JsonLdTemplateInput {
  const base = { version: 1 as const };
  switch (kind) {
    case "Article":
      return {
        ...base,
        kind,
        headline: fields.name,
        description: fields.description,
        url: fields.url,
        image: fields.image,
        author: fields.author,
        datePublished: fields.datePublished,
        dateModified: fields.dateModified,
      };
    case "Organization":
      return {
        ...base,
        kind,
        name: fields.name,
        url: fields.url,
        logo: fields.logo,
        sameAs: fields.sameAs.split(/\r?\n/u),
      };
    case "LocalBusiness":
      return {
        ...base,
        kind,
        name: fields.name,
        url: fields.url,
        telephone: fields.telephone,
        address: {
          streetAddress: fields.streetAddress,
          addressLocality: fields.addressLocality,
          addressRegion: fields.addressRegion,
          postalCode: fields.postalCode,
          addressCountry: fields.addressCountry,
        },
      };
    case "Product":
      return {
        ...base,
        kind,
        name: fields.name,
        description: fields.description,
        image: fields.image,
        sku: fields.sku,
        brand: fields.brand,
        price: fields.price,
        priceCurrency: fields.priceCurrency,
        availability: fields.availability || undefined,
        offerUrl: fields.offerUrl,
      };
    case "FAQPage":
      return { ...base, kind, items: fields.faqItems };
    case "BreadcrumbList":
      return { ...base, kind, items: fields.breadcrumbItems };
  }
}

function sampleState(locale: Locale): JsonLdState {
  const fields = emptyFields();
  const sample = jsonLdWorkbenchSampleCopyFor(locale);
  fields.name = sample.name;
  fields.description = sample.description;
  fields.url = "https://example.com/tools";
  fields.image = "https://example.com/structured-data.png";
  fields.author = sample.author;
  fields.datePublished = "2026-07-28";
  const generated = generateJsonLdTemplate(requestFor("Article", fields));
  return {
    kind: "Article",
    fields,
    source: generated.ok ? generated.value.source : "",
  };
}

function localizeError(error: ToolError, locale: Locale) {
  const copy = jsonLdWorkbenchCopyFor(locale);
  let message = copy.required;
  if (error.code === "EMPTY_INPUT" && error.path === "$")
    message = copy.sourceRequired;
  else if (error.code === "INVALID_INPUT" && error.location)
    message = copy.strictJson;
  else if (error.code === "INVALID_INPUT") message = copy.objectRoot;
  if (error.location) {
    message += ` ${copy.location}: ${error.location.line}:${error.location.column}.`;
  }
  return message;
}

function diagnosticText(diagnostic: SeoDiagnostic, locale: Locale) {
  if (locale === "en") return diagnostic.message;
  const copy = jsonLdWorkbenchDiagnosticCopyFor(locale);
  return copy[diagnostic.code] ?? diagnostic.message;
}

function fieldClass() {
  return "flex flex-col gap-2";
}

export function JsonLdWorkbench({ locale }: { locale: Locale }) {
  const copy = jsonLdWorkbenchCopyFor(locale);
  const [kind, setKind] = React.useState<JsonLdTemplateKind>("Article");
  const [fields, setFields] = React.useState<JsonLdFields>(emptyFields);
  const [source, setSource] = React.useState("");
  const [analysis, setAnalysis] = React.useState<JsonLdAnalysis | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const { recordSuccess, registerRestore } = useToolExecutionHistory();
  useToolTextOutput(analysis?.formatted ?? "");

  const clearResult = React.useCallback(() => {
    setAnalysis(null);
    setError(null);
  }, []);

  useToolPresetAdapter({
    kind: "json-ld-workbench",
    version: 1,
    capture: () => ({ kind }),
    apply: (value) => {
      if (
        !value ||
        typeof value !== "object" ||
        !isKind((value as { kind?: unknown }).kind)
      )
        return false;
      setKind((value as { kind: JsonLdTemplateKind }).kind);
      clearResult();
      return true;
    },
  });

  React.useEffect(
    () =>
      registerRestore({
        kind: "json-ld-workbench",
        hasContent: () => Boolean(source || analysis),
        restore: (snapshot: ToolHistorySnapshot) => {
          if (
            snapshot.version !== 1 ||
            snapshot.kind !== "json-ld-workbench" ||
            !snapshot.state ||
            typeof snapshot.state !== "object"
          )
            return;
          const state = snapshot.state as Partial<JsonLdState>;
          if (
            !isKind(state.kind) ||
            !isFields(state.fields) ||
            typeof state.source !== "string"
          )
            return;
          const result = analyzeJsonLd(state.source);
          setKind(state.kind);
          setFields(state.fields);
          setSource(state.source);
          setAnalysis(result.ok ? result.value : null);
          setError(result.ok ? null : localizeError(result.error, locale));
        },
      }),
    [analysis, locale, registerRestore, source],
  );

  function updateField(key: keyof JsonLdFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  function updateFaq(
    index: number,
    key: keyof JsonLdFaqItemInput,
    value: string,
  ) {
    setFields((current) => ({
      ...current,
      faqItems: current.faqItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    }));
  }

  function updateBreadcrumb(
    index: number,
    key: keyof JsonLdBreadcrumbItemInput,
    value: string,
  ) {
    setFields((current) => ({
      ...current,
      breadcrumbItems: current.breadcrumbItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    }));
  }

  function generateSource() {
    const generated = generateJsonLdTemplate(requestFor(kind, fields));
    if (!generated.ok) {
      setError(localizeError(generated.error, locale));
      setAnalysis(null);
      return;
    }
    setSource(generated.value.source);
    const result = analyzeJsonLd(generated.value.source);
    setAnalysis(result.ok ? result.value : null);
    setError(result.ok ? null : localizeError(result.error, locale));
  }

  function analyze() {
    const startedAt = Date.now();
    const result = analyzeJsonLd(source);
    if (!result.ok) {
      setAnalysis(null);
      setError(localizeError(result.error, locale));
      return;
    }
    setAnalysis(result.value);
    setError(null);
    const state: JsonLdState = { kind, fields, source };
    void recordSuccess({
      action: "analyze",
      startedAt,
      input: { characters: [...source].length, kind },
      output: {
        documents: result.value.preview.length,
        errors: result.value.summary.errors,
        warnings: result.value.summary.warnings,
      },
      detail: `${result.value.preview.length} documents · ${result.value.summary.errors} errors · ${result.value.summary.warnings} warnings`,
      snapshot: {
        version: 1,
        kind: "json-ld-workbench",
        state,
      },
    });
  }

  function loadSample() {
    const sample = sampleState(locale);
    setKind(sample.kind);
    setFields(sample.fields);
    setSource(sample.source);
    const result = analyzeJsonLd(sample.source);
    setAnalysis(result.ok ? result.value : null);
    setError(null);
  }

  function clear() {
    setKind("Article");
    setFields(emptyFields());
    setSource("");
    clearResult();
  }

  async function copyOutput() {
    if (!analysis) return;
    await copyText(analysis.formatted, locale);
  }

  function downloadOutput() {
    if (!analysis) return;
    downloadText(
      analysis.formatted,
      "structured-data.jsonld",
      "application/ld+json;charset=utf-8",
    );
    toast.success(copy.downloaded);
  }

  const commonFields = (
    <>
      <label className={fieldClass()}>
        <span className="text-xs font-medium">{copy.name}</span>
        <WorkspaceInput
          aria-label={copy.name}
          value={fields.name}
          onChange={(event) => updateField("name", event.target.value)}
        />
      </label>
      {(kind === "Article" || kind === "Product") && (
        <label className={fieldClass()}>
          <span className="text-xs font-medium">{copy.description}</span>
          <WorkspaceTextarea
            aria-label={copy.description}
            value={fields.description}
            onChange={(event) => updateField("description", event.target.value)}
            className="min-h-20 resize-y"
          />
        </label>
      )}
    </>
  );

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col border-b">
      <div className="bg-muted/20 flex flex-wrap gap-2 border-b p-3">
        <Button type="button" size="sm" onClick={generateSource}>
          <Braces />
          {copy.generate}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={analyze}>
          <SearchCheck />
          {copy.analyze}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={loadSample}>
          {copy.sample}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          <Eraser />
          {copy.clear}
        </Button>
      </div>

      <p className="flex items-start gap-2 border-b px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        {copy.privacy}
      </p>

      <div className="grid flex-1 xl:grid-cols-[minmax(18rem,0.75fr)_minmax(22rem,1.25fr)] xl:divide-x">
        <section className="flex flex-col gap-4 border-b p-3 xl:border-b-0">
          <h2 className="text-xs font-semibold">{copy.template}</h2>
          <label className={fieldClass()}>
            <span className="text-xs font-medium">{copy.template}</span>
            <Select
              value={kind}
              onValueChange={(value) => {
                setKind(value as JsonLdTemplateKind);
                clearResult();
              }}
            >
              <SelectTrigger
                aria-label={copy.template}
                controlSize="sm"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {templateKinds.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <h3 className="text-xs font-semibold">{copy.fields}</h3>

          {(kind === "Article" ||
            kind === "Organization" ||
            kind === "LocalBusiness" ||
            kind === "Product") &&
            commonFields}

          {kind === "Article" && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {[
                ["url", copy.url, "url"],
                ["image", copy.image, "url"],
                ["author", copy.author, "text"],
                ["datePublished", copy.datePublished, "text"],
                ["dateModified", copy.dateModified, "text"],
              ].map(([key, label, inputMode]) => (
                <label key={key} className={fieldClass()}>
                  <span className="text-xs font-medium">{label}</span>
                  <WorkspaceInput
                    aria-label={label}
                    value={fields[key as keyof JsonLdFields] as string}
                    inputMode={inputMode === "url" ? "url" : "text"}
                    onChange={(event) =>
                      updateField(key as keyof JsonLdFields, event.target.value)
                    }
                    spellCheck={false}
                  />
                </label>
              ))}
            </div>
          )}

          {kind === "Organization" && (
            <>
              <label className={fieldClass()}>
                <span className="text-xs font-medium">{copy.url}</span>
                <WorkspaceInput
                  aria-label={copy.url}
                  value={fields.url}
                  inputMode="url"
                  onChange={(event) => updateField("url", event.target.value)}
                />
              </label>
              <label className={fieldClass()}>
                <span className="text-xs font-medium">{copy.logo}</span>
                <WorkspaceInput
                  aria-label={copy.logo}
                  value={fields.logo}
                  inputMode="url"
                  onChange={(event) => updateField("logo", event.target.value)}
                />
              </label>
              <label className={fieldClass()}>
                <span className="text-xs font-medium">{copy.sameAs}</span>
                <WorkspaceTextarea
                  aria-label={copy.sameAs}
                  value={fields.sameAs}
                  onChange={(event) =>
                    updateField("sameAs", event.target.value)
                  }
                  className="min-h-20 resize-y"
                  spellCheck={false}
                />
              </label>
            </>
          )}

          {kind === "LocalBusiness" && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {[
                ["url", copy.url],
                ["telephone", copy.telephone],
                ["streetAddress", copy.streetAddress],
                ["addressLocality", copy.locality],
                ["addressRegion", copy.region],
                ["postalCode", copy.postalCode],
                ["addressCountry", copy.country],
              ].map(([key, label]) => (
                <label key={key} className={fieldClass()}>
                  <span className="text-xs font-medium">{label}</span>
                  <WorkspaceInput
                    aria-label={label}
                    value={fields[key as keyof JsonLdFields] as string}
                    onChange={(event) =>
                      updateField(key as keyof JsonLdFields, event.target.value)
                    }
                  />
                </label>
              ))}
            </div>
          )}

          {kind === "Product" && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {[
                ["image", copy.image],
                ["sku", copy.sku],
                ["brand", copy.brand],
                ["price", copy.price],
                ["priceCurrency", copy.currency],
                ["offerUrl", copy.offerUrl],
              ].map(([key, label]) => (
                <label key={key} className={fieldClass()}>
                  <span className="text-xs font-medium">{label}</span>
                  <WorkspaceInput
                    aria-label={label}
                    value={fields[key as keyof JsonLdFields] as string}
                    onChange={(event) =>
                      updateField(key as keyof JsonLdFields, event.target.value)
                    }
                    spellCheck={false}
                  />
                </label>
              ))}
              <label className={fieldClass()}>
                <span className="text-xs font-medium">{copy.availability}</span>
                <Select
                  value={fields.availability || "none"}
                  onValueChange={(value) =>
                    updateField("availability", value === "none" ? "" : value)
                  }
                >
                  <SelectTrigger
                    aria-label={copy.availability}
                    controlSize="sm"
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {availabilityValues.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
          )}

          {kind === "FAQPage" && (
            <div className="space-y-3">
              {fields.faqItems.map((item, index) => (
                <div key={index} className="space-y-3 rounded-md border p-3">
                  <label className={fieldClass()}>
                    <span className="text-xs font-medium">
                      {copy.question} {index + 1}
                    </span>
                    <WorkspaceInput
                      aria-label={`${copy.question} ${index + 1}`}
                      value={item.question}
                      onChange={(event) =>
                        updateFaq(index, "question", event.target.value)
                      }
                    />
                  </label>
                  <label className={fieldClass()}>
                    <span className="text-xs font-medium">
                      {copy.answer} {index + 1}
                    </span>
                    <WorkspaceTextarea
                      aria-label={`${copy.answer} ${index + 1}`}
                      value={item.answer}
                      onChange={(event) =>
                        updateFaq(index, "answer", event.target.value)
                      }
                      className="min-h-20 resize-y"
                    />
                  </label>
                  {fields.faqItems.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`${copy.removeFaq} ${index + 1}`}
                      onClick={() =>
                        setFields((current) => ({
                          ...current,
                          faqItems: current.faqItems.filter(
                            (_, itemIndex) => itemIndex !== index,
                          ),
                        }))
                      }
                    >
                      <Trash2 />
                      {copy.removeFaq}
                    </Button>
                  )}
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setFields((current) => ({
                    ...current,
                    faqItems: [
                      ...current.faqItems,
                      { question: "", answer: "" },
                    ],
                  }))
                }
              >
                <Plus />
                {copy.addFaq}
              </Button>
            </div>
          )}

          {kind === "BreadcrumbList" && (
            <div className="space-y-3">
              {fields.breadcrumbItems.map((item, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-md border p-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2"
                >
                  <label className={fieldClass()}>
                    <span className="text-xs font-medium">
                      {copy.breadcrumbName} {index + 1}
                    </span>
                    <WorkspaceInput
                      aria-label={`${copy.breadcrumbName} ${index + 1}`}
                      value={item.name}
                      onChange={(event) =>
                        updateBreadcrumb(index, "name", event.target.value)
                      }
                    />
                  </label>
                  <label className={fieldClass()}>
                    <span className="text-xs font-medium">
                      {copy.breadcrumbUrl} {index + 1}
                    </span>
                    <WorkspaceInput
                      aria-label={`${copy.breadcrumbUrl} ${index + 1}`}
                      value={item.item}
                      onChange={(event) =>
                        updateBreadcrumb(index, "item", event.target.value)
                      }
                    />
                  </label>
                  {fields.breadcrumbItems.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="sm:col-span-2 xl:col-span-1 2xl:col-span-2"
                      aria-label={`${copy.removeBreadcrumb} ${index + 1}`}
                      onClick={() =>
                        setFields((current) => ({
                          ...current,
                          breadcrumbItems: current.breadcrumbItems.filter(
                            (_, itemIndex) => itemIndex !== index,
                          ),
                        }))
                      }
                    >
                      <Trash2 />
                      {copy.removeBreadcrumb}
                    </Button>
                  )}
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setFields((current) => ({
                    ...current,
                    breadcrumbItems: [
                      ...current.breadcrumbItems,
                      { name: "", item: "" },
                    ],
                  }))
                }
              >
                <Plus />
                {copy.addBreadcrumb}
              </Button>
            </div>
          )}
        </section>

        <section className="grid min-h-[42rem] lg:grid-rows-2">
          <div className="flex min-h-80 flex-col border-b">
            <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
              <h2 id="json-ld-source-label" className="text-xs font-semibold">
                {copy.source}
              </h2>
              <span className="text-muted-foreground text-xs">
                {source.length.toLocaleString()} chars
              </span>
            </div>
            <WorkspaceCodeEditor
              value={source}
              language={json()}
              languageName="JSON-LD"
              ariaLabelledBy="json-ld-source-label"
              placeholder='{"@context":"https://schema.org","@type":"Article"}'
              onChange={(value) => {
                setSource(value);
                clearResult();
              }}
              historyControls={getEditorHistoryControls(locale)}
              className="min-h-72 flex-1"
            />
          </div>

          <div className="flex min-h-80 flex-col p-3">
            {error ? (
              <ToolErrorAlert variant="banner">{error}</ToolErrorAlert>
            ) : analysis ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold">{copy.output}</h2>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void copyOutput()}
                    >
                      <Clipboard />
                      {copy.copy}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={downloadOutput}
                    >
                      <Download />
                      {copy.download}
                    </Button>
                  </div>
                </div>

                <section className="rounded-md border p-3">
                  <h3 className="text-xs font-semibold">{copy.diagnostics}</h3>
                  {analysis.diagnostics.length ? (
                    <ul className="mt-2 space-y-2">
                      {analysis.diagnostics.map((diagnostic, index) => (
                        <li
                          key={`${diagnostic.code}-${diagnostic.path}-${index}`}
                          className="flex items-start gap-2 text-xs"
                        >
                          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
                          <span>
                            <strong>
                              {diagnostic.severity === "error"
                                ? copy.error
                                : copy.warning}
                              :
                            </strong>{" "}
                            {diagnosticText(diagnostic, locale)}{" "}
                            <code className="text-muted-foreground">
                              {diagnostic.path}
                            </code>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground mt-2 text-xs">
                      {copy.noDiagnostics}
                    </p>
                  )}
                </section>

                <section className="rounded-md border p-3">
                  <h3 className="text-xs font-semibold">{copy.safePreview}</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {analysis.preview.map((item) => (
                      <article
                        key={item.path}
                        className="bg-muted/30 rounded-md border p-3"
                      >
                        <p className="text-sm font-medium">{item.type}</p>
                        {item.title ? (
                          <p className="mt-1 text-xs">{item.title}</p>
                        ) : null}
                        <p className="text-muted-foreground mt-2 text-xs">
                          {item.path} · {copy.nested}: {item.nestedItems}
                        </p>
                      </article>
                    ))}
                  </div>
                </section>

                <pre className="bg-muted/30 max-h-72 overflow-auto rounded-md border p-3 text-xs whitespace-pre-wrap">
                  <code>{analysis.formatted}</code>
                </pre>
              </div>
            ) : (
              <p className="text-muted-foreground m-auto max-w-md text-center text-sm">
                {copy.empty}
              </p>
            )}
            <p className="text-muted-foreground mt-auto pt-4 text-xs">
              {copy.boundary}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
