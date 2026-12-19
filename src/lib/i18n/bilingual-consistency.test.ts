import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import { toolCategories, toolRegistry } from "@/lib/tools/registry";
import { locales, type Locale } from "./config";
import { getDictionary } from "./dictionaries";
import { coreDictionaries, languageBadgeCopy } from "./dictionaries/core";
import { pwaDictionaries } from "./dictionaries/pwa";
import { toolsDictionaries } from "./dictionaries/tools";
import {
  historyActionDictionaries,
  workspaceDictionaries,
} from "./dictionaries/workspace";
import { workflowsDictionaries } from "./dictionaries/workflows";
import { aesGcmCopyBundle } from "./tool-copy/aes-gcm";
import { archiveCreatorCopyBundle } from "./tool-copy/archive-creator";
import { archiveEntryExtractorCopyBundle } from "./tool-copy/archive-entry-extractor";
import { archiveInspectorCopyBundle } from "./tool-copy/archive-inspector";
import { baseEncoderCopyBundle } from "./tool-copy/base-encoder";
import { binarySerializationCopyBundle } from "./tool-copy/binary-serialization";
import { businessDayCopyBundle } from "./tool-copy/business-day";
import { cacheControlAnalyzerCopyBundle } from "./tool-copy/cache-control-analyzer";
import { calendarEventQrGeneratorCopyBundle } from "./tool-copy/calendar-event-qr-generator";
import { certificateInspectorCopyBundle } from "./tool-copy/certificate-inspector";
import { cidrMatcherCopyBundle } from "./tool-copy/cidr-matcher";
import { cidrSubnetCalculatorCopyBundle } from "./tool-copy/cidr-subnet-calculator";
import { codeFormatterCopyBundle } from "./tool-copy/code-formatter";
import { colorConverterCopyBundle } from "./tool-copy/color-converter";
import { colorPaletteGeneratorCopyBundle } from "./tool-copy/color-palette-generator";
import { commitMessageBuilderCopyBundle } from "./tool-copy/commit-message-builder";
import { compressionCopyBundle } from "./tool-copy/compression";
import { contactQrGeneratorCopyBundle } from "./tool-copy/contact-qr-generator";
import { contrastCheckerCopyBundle } from "./tool-copy/contrast-checker";
import { conventionalCommitValidatorCopyBundle } from "./tool-copy/conventional-commit-validator";
import { corsAnalyzerCopyBundle } from "./tool-copy/cors-analyzer";
import { countdownCopyBundle } from "./tool-copy/countdown";
import { cronCopyBundle } from "./tool-copy/cron";
import { csrGeneratorCopyBundle } from "./tool-copy/csr-generator";
import { csrInspectorCopyBundle } from "./tool-copy/csr-inspector";
import { cssGradientGeneratorCopyBundle } from "./tool-copy/css-gradient-generator";
import { curlRequestConverterCopyBundle } from "./tool-copy/curl-request-converter";
import { dataFormatSharedCopyBundle } from "./tool-copy/data-format-shared";
import { dataStructureGeneratorCopyBundle } from "./tool-copy/data-structure-generator";
import { dataToSqlCopyBundle } from "./tool-copy/data-to-sql";
import { databaseConnectionInspectorCopyBundle } from "./tool-copy/database-connection-inspector";
import { dateDifferenceCopyBundle } from "./tool-copy/date-difference";
import { delimitedDataCopyBundle } from "./tool-copy/delimited-data";
import { digitalSignatureCopyBundle } from "./tool-copy/digital-signature";
import { dockerComposeAnalyzerCopyBundle } from "./tool-copy/docker-compose-analyzer";
import { dockerfileAnalyzerCopyBundle } from "./tool-copy/dockerfile-analyzer";
import { editorHistoryCopyBundle } from "./tool-copy/editor-history";
import { editorConfigGeneratorCopyBundle } from "./tool-copy/editorconfig-generator";
import { emailQrGeneratorCopyBundle } from "./tool-copy/email-qr-generator";
import { envInspectorCopyBundle } from "./tool-copy/env-inspector";
import { eslintConfigGeneratorCopyBundle } from "./tool-copy/eslint-config-generator";
import { faviconPackageGeneratorCopyBundle } from "./tool-copy/favicon-package-generator";
import { fileTypeInspectorCopyBundle } from "./tool-copy/file-type-inspector";
import { geoQrGeneratorCopyBundle } from "./tool-copy/geo-qr-generator";
import { gitCommandBuilderCopyBundle } from "./tool-copy/git-command-builder";
import { gitignoreGeneratorCopyBundle } from "./tool-copy/gitignore-generator";
import { hashHmacCopyBundle } from "./tool-copy/hash-hmac";
import { hexViewerCopyBundle } from "./tool-copy/hex-viewer";
import { httpHeaderAnalyzerCopyBundle } from "./tool-copy/http-header-analyzer";
import { httpRequestBuilderCopyBundle } from "./tool-copy/http-request-builder";
import { imageCompressorCopyBundle } from "./tool-copy/image-compressor";
import { imageCropRotateCopyBundle } from "./tool-copy/image-crop-rotate";
import { imageFormatConverterCopyBundle } from "./tool-copy/image-format-converter";
import { imageResizerCopyBundle } from "./tool-copy/image-resizer";
import { ipAddressInspectorCopyBundle } from "./tool-copy/ip-address-inspector";
import { ipRangeConverterCopyBundle } from "./tool-copy/ip-range-converter";
import { jsonLdWorkbenchCopyBundle } from "./tool-copy/json-ld-workbench";
import { jsonSchemaMockCopyBundle } from "./tool-copy/json-schema-mock";
import { joseInspectorCopyBundle } from "./tool-copy/jose-inspector";
import { keyPairWorkbenchCopyBundle } from "./tool-copy/key-pair-workbench";
import { kubernetesManifestAnalyzerCopyBundle } from "./tool-copy/kubernetes-manifest-analyzer";
import { lineProcessorCopyBundle } from "./tool-copy/line-processor";
import { linearBarcodeGeneratorCopyBundle } from "./tool-copy/linear-barcode-generator";
import { llmTokenizerCopyBundle } from "./tool-copy/llm-tokenizer";
import { mailEncodingCopyBundle } from "./tool-copy/mail-encoding";
import { markdownWorkbenchCopyBundle } from "./tool-copy/markdown-workbench";
import { mathCalculatorCopyBundle } from "./tool-copy/math-calculator";
import { matrixBarcodeGeneratorCopyBundle } from "./tool-copy/matrix-barcode-generator";
import { mergeConflictResolverCopyBundle } from "./tool-copy/merge-conflict-resolver";
import { metaTagGeneratorCopyBundle } from "./tool-copy/meta-tag-generator";
import { networkCalculatorCopyBundle } from "./tool-copy/network-calculator";
import { numberBaseConverterCopyBundle } from "./tool-copy/number-base-converter";
import { openAiDefinitionCopyBundle } from "./tool-copy/openai-definition";
import { otpWorkbenchCopyBundle } from "./tool-copy/otp-workbench";
import { passwordStrengthCopyBundle } from "./tool-copy/password-strength";
import { pdfMergerCopyBundle } from "./tool-copy/pdf-merger";
import { pdfMetadataInspectorCopyBundle } from "./tool-copy/pdf-metadata-inspector";
import { pdfMetadataRemoverCopyBundle } from "./tool-copy/pdf-metadata-remover";
import { pdfPageExtractorCopyBundle } from "./tool-copy/pdf-page-extractor";
import { pdfPageOrganizerCopyBundle } from "./tool-copy/pdf-page-organizer";
import { pdfTextWatermarkCopyBundle } from "./tool-copy/pdf-text-watermark";
import { pemDerConverterCopyBundle } from "./tool-copy/pem-der-converter";
import { personalDataScannerCopyBundle } from "./tool-copy/personal-data-scanner";
import { phoneQrGeneratorCopyBundle } from "./tool-copy/phone-qr-generator";
import { prettierConfigGeneratorCopyBundle } from "./tool-copy/prettier-config-generator";
import { promptDiffCopyBundle } from "./tool-copy/prompt-diff";
import { promptVariableTemplateCopyBundle } from "./tool-copy/prompt-variable-template";
import { punycodeConverterCopyBundle } from "./tool-copy/punycode-converter";
import { pwaIconPackageGeneratorCopyBundle } from "./tool-copy/pwa-icon-package-generator";
import { qrCodeGeneratorCopyBundle } from "./tool-copy/qr-code-generator";
import { queryTransformLabCopyBundle } from "./tool-copy/query-transform-lab";
import { regexTesterCopyBundle } from "./tool-copy/regex-tester";
import { requestCodeGeneratorCopyBundle } from "./tool-copy/request-code-generator";
import { retailBarcodeGeneratorCopyBundle } from "./tool-copy/retail-barcode-generator";
import { robotsTxtWorkbenchCopyBundle } from "./tool-copy/robots-txt-workbench";
import { secretScannerCopyBundle } from "./tool-copy/secret-scanner";
import { secureGeneratorCopyBundle } from "./tool-copy/secure-generator";
import { selfSignedCertificateGeneratorCopyBundle } from "./tool-copy/self-signed-certificate-generator";
import { semverCopyBundle } from "./tool-copy/semver";
import { sitemapWorkbenchCopyBundle } from "./tool-copy/sitemap-workbench";
import { sqlDdlGeneratorCopyBundle } from "./tool-copy/sql-ddl-generator";
import { sriIntegrityCopyBundle } from "./tool-copy/sri-integrity";
import { strictTextFileImportCopyBundle } from "./tool-copy/strict-text-file-import";
import { svgConverterCopyBundle } from "./tool-copy/svg-converter";
import { svgFormatterMinifierCopyBundle } from "./tool-copy/svg-formatter-minifier";
import { svgSanitizerCopyBundle } from "./tool-copy/svg-sanitizer";
import { textCaseConverterCopyBundle } from "./tool-copy/text-case-converter";
import { textDiffCopyBundle } from "./tool-copy/text-diff";
import { textEncodingInspectorCopyBundle } from "./tool-copy/text-encoding-inspector";
import { textEscapeCopyBundle } from "./tool-copy/text-escape";
import { textGeneratorCopyBundle } from "./tool-copy/text-generator";
import { textRedactorCopyBundle } from "./tool-copy/text-redactor";
import { textStatisticsCopyBundle } from "./tool-copy/text-statistics";
import { textToolSharedCopyBundle } from "./tool-copy/text-tool-shared";
import { timeZoneConverterCopyBundle } from "./tool-copy/time-zone-converter";
import { tokenCostEstimatorCopyBundle } from "./tool-copy/token-cost-estimator";
import { unicodeInspectorCopyBundle } from "./tool-copy/unicode-inspector";
import { unitConverterCopyBundle } from "./tool-copy/unit-converter";
import { unixPermissionsCopyBundle } from "./tool-copy/unix-permissions";
import { unixTimeConverterCopyBundle } from "./tool-copy/unix-time-converter";
import { urlEncoderCopyBundle } from "./tool-copy/url-encoder";
import { urlInspectorCopyBundle } from "./tool-copy/url-inspector";
import { webAppManifestGeneratorCopyBundle } from "./tool-copy/web-app-manifest-generator";
import { wifiQrGeneratorCopyBundle } from "./tool-copy/wifi-qr-generator";
import { accountConfirmationsCopyBundle } from "./ui-copy/account-confirmations";
import { accountPageCopyBundle } from "./ui-copy/account-page";
import { accountWorkbenchCopyBundle } from "./ui-copy/account-workbench";
import { automationApiKeysCopyBundle } from "./ui-copy/automation-api-keys";
import { clipboardCopyBundle } from "./ui-copy/clipboard";
import { feedbackFormCopyBundle } from "./ui-copy/feedback-form";
import { helpPageCopyBundle } from "./ui-copy/help-page";
import { launcherGroupsCopyBundle } from "./ui-copy/launcher-groups";
import { proPageCopyBundle } from "./ui-copy/pro-page";
import { savedWorkflowsWorkbenchCopyBundle } from "./ui-copy/saved-workflows-workbench";
import { teamSpacesCopyBundle } from "./ui-copy/team-spaces";
import { toolPrivacyCopyBundle } from "./ui-copy/tool-privacy";
import { workflowSyncPanelCopyBundle } from "./ui-copy/workflow-sync-panel";
import { workflowsPageCopyBundle } from "./ui-copy/workflows-page";

const repositoryRoot = process.cwd();
const cjkPattern = /[\u3400-\u9fff]/u;
const sourceRoots = [
  "src/lib",
  "src/components",
  "src/app/[locale]",
  "src/features",
];

function isOwnedCopySource(path: string) {
  return (
    path === "src/lib/i18n/dictionaries.ts" ||
    path.startsWith("src/lib/i18n/dictionaries/") ||
    path.startsWith("src/lib/i18n/tool-copy/") ||
    path.startsWith("src/lib/i18n/ui-copy/")
  );
}

// Catalog declarations and locale route paths are structured data, not UI copy.
function isApprovedInlineLocalizedDataSource(path: string) {
  return (
    path.startsWith("src/lib/tools/catalog/") ||
    path === "src/lib/i18n/config.ts"
  );
}

function repositoryPath(path: string) {
  return relative(repositoryRoot, path).replaceAll("\\", "/");
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (entry.name.includes(".test.")) return [];
    return entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")
      ? [path]
      : [];
  });
}

function parseSource(path: string) {
  return ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function parseSourceText(path: string, source: string) {
  return ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function checkLocalizedText(
  label: string,
  value: Record<Locale, string>,
  problems: string[],
) {
  for (const locale of locales) {
    const text = value[locale];
    if (typeof text !== "string" || text.trim().length === 0) {
      problems.push(`${label} is missing ${locale} copy.`);
    }
  }

  if (cjkPattern.test(value.en)) {
    problems.push(`${label} contains Chinese copy in en: ${value.en}`);
  }
}

function flattenDictionary(
  value: unknown,
  prefix: string,
  leaves: Map<string, string>,
) {
  if (typeof value === "string") {
    leaves.set(prefix, value);
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      flattenDictionary(item, `${prefix}[${index}]`, leaves),
    );
    return;
  }

  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flattenDictionary(child, prefix ? `${prefix}.${key}` : key, leaves);
    }
  }
}

function checkDictionaryBundle(
  label: string,
  bundle: Readonly<Record<Locale, unknown>>,
  problems: string[],
) {
  const zhLeaves = new Map<string, string>();
  const enLeaves = new Map<string, string>();
  flattenDictionary(bundle.zh, "", zhLeaves);
  flattenDictionary(bundle.en, "", enLeaves);

  if (zhLeaves.size === 0) problems.push(`${label} has no zh leaves.`);
  if (enLeaves.size === 0) problems.push(`${label} has no en leaves.`);
  expect([...enLeaves.keys()].sort()).toEqual([...zhLeaves.keys()].sort());

  for (const [path, value] of zhLeaves) {
    if (value.trim().length === 0) {
      problems.push(`${label}.${path} is empty in zh.`);
    }
  }

  for (const [path, value] of enLeaves) {
    if (value.trim().length === 0) {
      problems.push(`${label}.${path} is empty in en.`);
    }

    if (cjkPattern.test(value)) {
      problems.push(`${label}.${path} contains Chinese copy in en.`);
    }
  }
}

function literalText(node: ts.Node) {
  return ts.isStringLiteralLike(node) ? node.text : undefined;
}

function inlineLocalizedPairProblems(path: string, source: ts.SourceFile) {
  const problems: string[] = [];
  const approved = isApprovedInlineLocalizedDataSource(path);

  source.forEachChild(function visit(node) {
    if (ts.isObjectLiteralExpression(node)) {
      const properties = new Map<string, ts.Expression>();
      for (const property of node.properties) {
        if (!ts.isPropertyAssignment(property)) continue;
        const name =
          ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)
            ? property.name.text
            : undefined;
        if (name) properties.set(name, property.initializer);
      }

      const zh = properties.get("zh");
      const en = properties.get("en");
      if (zh && en) {
        if (!approved) {
          const hasLiteralValue =
            literalText(zh) !== undefined ||
            literalText(en) !== undefined ||
            (ts.isArrayLiteralExpression(zh) &&
              zh.elements.some(
                (element) => literalText(element) !== undefined,
              )) ||
            (ts.isArrayLiteralExpression(en) &&
              en.elements.some(
                (element) => literalText(element) !== undefined,
              ));

          if (hasLiteralValue) {
            problems.push(
              `${path} contains inline localized copy outside owned bundles.`,
            );
          }
        } else {
          const zhText = literalText(zh);
          const enText = literalText(en);

          if (zhText !== undefined && enText !== undefined) {
            if (zhText.trim().length === 0) {
              problems.push(`${path} has an empty inline zh value.`);
            }
            if (enText.trim().length === 0) {
              problems.push(`${path} has an empty inline en value.`);
            }
            if (cjkPattern.test(enText)) {
              problems.push(
                `${path} has Chinese copy in an inline en value: ${enText}`,
              );
            }
          }

          if (
            ts.isArrayLiteralExpression(zh) &&
            ts.isArrayLiteralExpression(en)
          ) {
            const zhElements = [...zh.elements];
            const enElements = [...en.elements];
            if (zhElements.length === 0 || enElements.length === 0) {
              problems.push(`${path} has an empty inline locale list.`);
            }
            enElements.forEach((element) => {
              const text = literalText(element);
              if (text !== undefined && cjkPattern.test(text)) {
                problems.push(
                  `${path} has Chinese copy in an inline en list: ${text}`,
                );
              }
            });
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  });

  return problems;
}

function isLocaleGuarded(node: ts.Node) {
  let parent = node.parent;

  while (parent) {
    if (
      ts.isPropertyAssignment(parent) &&
      (ts.isIdentifier(parent.name) || ts.isStringLiteral(parent.name)) &&
      parent.name.text === "zh"
    ) {
      return true;
    }

    if (
      ts.isConditionalExpression(parent) &&
      /\b(zh|locale|lang)\b/i.test(parent.condition.getText())
    ) {
      return true;
    }

    parent = parent.parent;
  }

  return false;
}

function isInsideJsxExpression(node: ts.Node) {
  let parent = node.parent;

  while (parent) {
    if (ts.isJsxExpression(parent)) return true;
    if (
      ts.isFunctionDeclaration(parent) ||
      ts.isFunctionExpression(parent) ||
      ts.isArrowFunction(parent)
    ) {
      return false;
    }
    parent = parent.parent;
  }

  return false;
}

function isVisibleJsxCopy(node: ts.Node) {
  return (
    ts.isJsxText(node) ||
    (ts.isStringLiteral(node) && ts.isJsxAttribute(node.parent)) ||
    isInsideJsxExpression(node)
  );
}

describe("bilingual copy consistency", () => {
  it("provides complete localized registry copy", () => {
    const problems: string[] = [];

    for (const [category, definition] of Object.entries(toolCategories)) {
      checkLocalizedText(`category:${category}`, definition.name, problems);
    }

    for (const tool of toolRegistry) {
      checkLocalizedText(`tool:${tool.slug}.name`, tool.name, problems);
      checkLocalizedText(
        `tool:${tool.slug}.description`,
        tool.description,
        problems,
      );
      checkLocalizedText(
        `tool:${tool.slug}.formatLabel`,
        tool.formatLabel,
        problems,
      );
      checkLocalizedText(
        `tool:${tool.slug}.seo.title`,
        tool.seo.title,
        problems,
      );
      checkLocalizedText(
        `tool:${tool.slug}.seo.description`,
        tool.seo.description,
        problems,
      );

      for (const port of tool.workspace.ports) {
        checkLocalizedText(
          `tool:${tool.slug}.port:${port.id}`,
          port.label,
          problems,
        );
      }
    }

    expect(problems).toEqual([]);
  });

  it("provides complete registry keywords for every locale", () => {
    const problems: string[] = [];

    for (const tool of toolRegistry) {
      for (const locale of locales) {
        const keywords: readonly string[] = tool.keywords[locale];
        if (keywords.length === 0) {
          problems.push(`tool:${tool.slug} has no ${locale} keywords.`);
        }

        keywords.forEach((keyword, index) => {
          if (keyword.trim().length === 0) {
            problems.push(
              `tool:${tool.slug} has an empty ${locale} keyword at ${index}.`,
            );
          }

          if (locale === "en" && cjkPattern.test(keyword)) {
            problems.push(
              `tool:${tool.slug} has Chinese copy in en keywords: ${keyword}`,
            );
          }
        });
      }
    }

    expect(problems).toEqual([]);
  });

  it("keeps zh and en dictionary leaves aligned and non-empty", () => {
    const problems: string[] = [];
    const dictionaries = new Map<Locale, Map<string, string>>();

    for (const locale of locales) {
      const leaves = new Map<string, string>();
      flattenDictionary(getDictionary(locale), "", leaves);
      dictionaries.set(locale, leaves);
    }

    const zh = dictionaries.get("zh")!;
    const en = dictionaries.get("en")!;

    expect([...en.keys()].sort()).toEqual([...zh.keys()].sort());

    for (const [path, value] of zh) {
      if (value.trim().length === 0) {
        problems.push(`dictionary:${path} is empty in zh.`);
      }
    }

    for (const [path, value] of en) {
      if (value.trim().length === 0) {
        problems.push(`dictionary:${path} is empty in en.`);
      }

      if (cjkPattern.test(value)) {
        problems.push(`dictionary:${path} contains Chinese copy in en.`);
      }
    }

    expect(problems).toEqual([]);
  });

  it("keeps dictionary submodule bundles complete and aligned", () => {
    const problems: string[] = [];
    const bundles = {
      core: coreDictionaries,
      pwa: pwaDictionaries,
      tools: toolsDictionaries,
      workspace: workspaceDictionaries,
      workflows: workflowsDictionaries,
      historyActions: historyActionDictionaries,
    };

    for (const [label, bundle] of Object.entries(bundles)) {
      checkDictionaryBundle(label, bundle, problems);
    }
    checkLocalizedText("languageBadgeCopy", languageBadgeCopy, problems);

    expect(problems).toEqual([]);
  });

  it("keeps tool copy bundles complete and aligned", () => {
    const problems: string[] = [];
    const bundles = {
      archiveCreator: archiveCreatorCopyBundle,
      archiveEntryExtractor: archiveEntryExtractorCopyBundle,
      archiveInspector: archiveInspectorCopyBundle,
      fileTypeInspector: fileTypeInspectorCopyBundle,
      hexViewer: hexViewerCopyBundle,
      pdfTextWatermark: pdfTextWatermarkCopyBundle,
      textEncodingInspector: textEncodingInspectorCopyBundle,
      envInspector: envInspectorCopyBundle,
      dockerfileAnalyzer: dockerfileAnalyzerCopyBundle,
      dockerComposeAnalyzer: dockerComposeAnalyzerCopyBundle,
      kubernetesManifestAnalyzer: kubernetesManifestAnalyzerCopyBundle,
      secretScanner: secretScannerCopyBundle,
      personalDataScanner: personalDataScannerCopyBundle,
      textRedactor: textRedactorCopyBundle,
      ipAddressInspector: ipAddressInspectorCopyBundle,
      ipRangeConverter: ipRangeConverterCopyBundle,
      cidrMatcher: cidrMatcherCopyBundle,
      cidrSubnetCalculator: cidrSubnetCalculatorCopyBundle,
      codeFormatter: codeFormatterCopyBundle,
      dataToSql: dataToSqlCopyBundle,
      delimitedData: delimitedDataCopyBundle,
      digitalSignature: digitalSignatureCopyBundle,
      sqlDdlGenerator: sqlDdlGeneratorCopyBundle,
      lineProcessor: lineProcessorCopyBundle,
      regexTester: regexTesterCopyBundle,
      textCaseConverter: textCaseConverterCopyBundle,
      textStatistics: textStatisticsCopyBundle,
      textToolShared: textToolSharedCopyBundle,
      cacheControlAnalyzer: cacheControlAnalyzerCopyBundle,
      corsAnalyzer: corsAnalyzerCopyBundle,
      curlRequestConverter: curlRequestConverterCopyBundle,
      httpHeaderAnalyzer: httpHeaderAnalyzerCopyBundle,
      httpRequestBuilder: httpRequestBuilderCopyBundle,
      imageCompressor: imageCompressorCopyBundle,
      imageCropRotate: imageCropRotateCopyBundle,
      imageFormatConverter: imageFormatConverterCopyBundle,
      imageResizer: imageResizerCopyBundle,
      colorConverter: colorConverterCopyBundle,
      colorPaletteGenerator: colorPaletteGeneratorCopyBundle,
      contrastChecker: contrastCheckerCopyBundle,
      cssGradientGenerator: cssGradientGeneratorCopyBundle,
      svgConverter: svgConverterCopyBundle,
      svgFormatterMinifier: svgFormatterMinifierCopyBundle,
      svgSanitizer: svgSanitizerCopyBundle,
      urlInspector: urlInspectorCopyBundle,
      requestCodeGenerator: requestCodeGeneratorCopyBundle,
      jsonLdWorkbench: jsonLdWorkbenchCopyBundle,
      metaTagGenerator: metaTagGeneratorCopyBundle,
      robotsTxtWorkbench: robotsTxtWorkbenchCopyBundle,
      sitemapWorkbench: sitemapWorkbenchCopyBundle,
      webAppManifestGenerator: webAppManifestGeneratorCopyBundle,
      faviconPackageGenerator: faviconPackageGeneratorCopyBundle,
      pwaIconPackageGenerator: pwaIconPackageGeneratorCopyBundle,
      pdfMerger: pdfMergerCopyBundle,
      pdfMetadataInspector: pdfMetadataInspectorCopyBundle,
      pdfMetadataRemover: pdfMetadataRemoverCopyBundle,
      pdfPageExtractor: pdfPageExtractorCopyBundle,
      pdfPageOrganizer: pdfPageOrganizerCopyBundle,
      calendarEventQrGenerator: calendarEventQrGeneratorCopyBundle,
      contactQrGenerator: contactQrGeneratorCopyBundle,
      emailQrGenerator: emailQrGeneratorCopyBundle,
      geoQrGenerator: geoQrGeneratorCopyBundle,
      linearBarcodeGenerator: linearBarcodeGeneratorCopyBundle,
      matrixBarcodeGenerator: matrixBarcodeGeneratorCopyBundle,
      phoneQrGenerator: phoneQrGeneratorCopyBundle,
      qrCodeGenerator: qrCodeGeneratorCopyBundle,
      retailBarcodeGenerator: retailBarcodeGeneratorCopyBundle,
      wifiQrGenerator: wifiQrGeneratorCopyBundle,
      llmTokenizer: llmTokenizerCopyBundle,
      promptDiff: promptDiffCopyBundle,
      promptVariableTemplate: promptVariableTemplateCopyBundle,
      openAiDefinition: openAiDefinitionCopyBundle,
      tokenCostEstimator: tokenCostEstimatorCopyBundle,
      keyPairWorkbench: keyPairWorkbenchCopyBundle,
      otpWorkbench: otpWorkbenchCopyBundle,
      passwordStrength: passwordStrengthCopyBundle,
      certificateInspector: certificateInspectorCopyBundle,
      csrInspector: csrInspectorCopyBundle,
      csrGenerator: csrGeneratorCopyBundle,
      pemDerConverter: pemDerConverterCopyBundle,
      selfSignedCertificateGenerator: selfSignedCertificateGeneratorCopyBundle,
      secureGenerator: secureGeneratorCopyBundle,
      businessDay: businessDayCopyBundle,
      countdown: countdownCopyBundle,
      dateDifference: dateDifferenceCopyBundle,
      timeZoneConverter: timeZoneConverterCopyBundle,
      unixTimeConverter: unixTimeConverterCopyBundle,
      textDiff: textDiffCopyBundle,
      mergeConflictResolver: mergeConflictResolverCopyBundle,
      markdownWorkbench: markdownWorkbenchCopyBundle,
      textGenerator: textGeneratorCopyBundle,
      unicodeInspector: unicodeInspectorCopyBundle,
      baseEncoder: baseEncoderCopyBundle,
      mailEncoding: mailEncodingCopyBundle,
      urlEncoder: urlEncoderCopyBundle,
      punycodeConverter: punycodeConverterCopyBundle,
      textEscape: textEscapeCopyBundle,
      binarySerialization: binarySerializationCopyBundle,
      compression: compressionCopyBundle,
      joseInspector: joseInspectorCopyBundle,
      mathCalculator: mathCalculatorCopyBundle,
      networkCalculator: networkCalculatorCopyBundle,
      numberBaseConverter: numberBaseConverterCopyBundle,
      unitConverter: unitConverterCopyBundle,
      unixPermissions: unixPermissionsCopyBundle,
      semver: semverCopyBundle,
      cron: cronCopyBundle,
      hashHmac: hashHmacCopyBundle,
      aesGcm: aesGcmCopyBundle,
      sriIntegrity: sriIntegrityCopyBundle,
      commitMessageBuilder: commitMessageBuilderCopyBundle,
      conventionalCommitValidator: conventionalCommitValidatorCopyBundle,
      editorConfigGenerator: editorConfigGeneratorCopyBundle,
      gitCommandBuilder: gitCommandBuilderCopyBundle,
      gitignoreGenerator: gitignoreGeneratorCopyBundle,
      databaseConnectionInspector: databaseConnectionInspectorCopyBundle,
      eslintConfigGenerator: eslintConfigGeneratorCopyBundle,
      prettierConfigGenerator: prettierConfigGeneratorCopyBundle,
      dataFormatShared: dataFormatSharedCopyBundle,
      dataStructureGenerator: dataStructureGeneratorCopyBundle,
      editorHistory: editorHistoryCopyBundle,
      jsonSchemaMock: jsonSchemaMockCopyBundle,
      queryTransformLab: queryTransformLabCopyBundle,
      strictTextFileImport: strictTextFileImportCopyBundle,
    };

    for (const [label, bundle] of Object.entries(bundles)) {
      checkDictionaryBundle(label, bundle, problems);
    }

    expect(problems).toEqual([]);
  });

  it("keeps UI copy bundles complete and aligned", () => {
    const problems: string[] = [];
    const bundles = {
      accountConfirmations: accountConfirmationsCopyBundle,
      accountPage: accountPageCopyBundle,
      accountWorkbench: accountWorkbenchCopyBundle,
      automationApiKeys: automationApiKeysCopyBundle,
      clipboard: clipboardCopyBundle,
      feedbackForm: feedbackFormCopyBundle,
      helpPage: helpPageCopyBundle,
      launcherGroups: launcherGroupsCopyBundle,
      proPage: proPageCopyBundle,
      savedWorkflowsWorkbench: savedWorkflowsWorkbenchCopyBundle,
      teamSpaces: teamSpacesCopyBundle,
      toolPrivacy: toolPrivacyCopyBundle,
      workflowSyncPanel: workflowSyncPanelCopyBundle,
      workflowsPage: workflowsPageCopyBundle,
    };

    for (const [label, bundle] of Object.entries(bundles)) {
      checkDictionaryBundle(label, bundle, problems);
    }

    expect(problems).toEqual([]);
  });

  it("keeps approved inline declarations complete and blocks inline copy elsewhere", () => {
    const problems: string[] = [];

    for (const root of sourceRoots.map((path) => join(repositoryRoot, path))) {
      for (const file of sourceFiles(root)) {
        const path = repositoryPath(file);
        if (isOwnedCopySource(path)) continue;

        problems.push(...inlineLocalizedPairProblems(path, parseSource(file)));
      }
    }

    expect(problems).toEqual([]);
  }, 30_000);

  it("rejects inline localized copy outside approved declarations", () => {
    const rejectedPath = "src/features/demo/copy.ts";
    const rejectedSource = parseSourceText(
      rejectedPath,
      'export const copy = { zh: "你好", en: "Hello" };',
    );
    expect(inlineLocalizedPairProblems(rejectedPath, rejectedSource)).toEqual([
      `${rejectedPath} contains inline localized copy outside owned bundles.`,
    ]);

    const dynamicPath = "src/lib/clipboard.ts";
    const dynamicSource = parseSourceText(
      dynamicPath,
      "export const labels = { zh: zhCopy.ui, en: enCopy.ui };",
    );
    expect(inlineLocalizedPairProblems(dynamicPath, dynamicSource)).toEqual([]);

    const approvedPath = "src/lib/i18n/config.ts";
    const approvedSource = parseSourceText(
      approvedPath,
      'export const localeRoutePaths = { zh: "/zh", en: "/en" };',
    );
    expect(inlineLocalizedPairProblems(approvedPath, approvedSource)).toEqual(
      [],
    );
  });

  it("reports malformed approved inline localized declarations", () => {
    const invalidPath = "src/lib/tools/catalog/demo.ts";
    const invalidSource = parseSourceText(
      invalidPath,
      'export const copy = { zh: "", en: "中文" };',
    );
    expect(inlineLocalizedPairProblems(invalidPath, invalidSource)).toEqual([
      `${invalidPath} has an empty inline zh value.`,
      `${invalidPath} has Chinese copy in an inline en value: 中文`,
    ]);

    const emptyListPath = "src/lib/tools/catalog/lists.ts";
    const emptyListSource = parseSourceText(
      emptyListPath,
      'export const copy = { zh: [], en: ["中文"] };',
    );
    expect(inlineLocalizedPairProblems(emptyListPath, emptyListSource)).toEqual(
      [
        `${emptyListPath} has an empty inline locale list.`,
        `${emptyListPath} has Chinese copy in an inline en list: 中文`,
      ],
    );
  });

  it("rejects Chinese-only UI copy outside locale guards", () => {
    const problems: string[] = [];

    for (const root of sourceRoots.map((path) => join(repositoryRoot, path))) {
      for (const file of sourceFiles(root)) {
        const path = repositoryPath(file);
        if (isOwnedCopySource(path)) continue;

        const isFeatureTool = path.startsWith("src/features/tools/");
        const source = parseSource(file);

        source.forEachChild(function visit(node) {
          const isCandidate =
            ts.isStringLiteralLike(node) || ts.isTemplateExpression(node);
          const copyText = ts.isTemplateExpression(node)
            ? [
                node.head.text,
                ...node.templateSpans.map((span) => span.literal.text),
              ].join("")
            : ts.isStringLiteralLike(node)
              ? node.text
              : "";

          if (
            isCandidate &&
            cjkPattern.test(copyText) &&
            (!isFeatureTool || isVisibleJsxCopy(node)) &&
            !isLocaleGuarded(node)
          ) {
            const { line } = source.getLineAndCharacterOfPosition(
              node.getStart(source),
            );
            problems.push(
              `${path}:${line + 1} contains unguarded Chinese UI copy: ${node
                .getText(source)
                .slice(0, 80)}`,
            );
          }

          ts.forEachChild(node, visit);
        });
      }
    }

    expect(problems).toEqual([]);
  }, 30_000);
});
