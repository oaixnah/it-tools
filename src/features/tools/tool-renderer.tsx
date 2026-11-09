import type { ReactNode } from "react";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { ToolSlug } from "@/lib/tools/registry";
import { AesGcmWorkbench } from "./aes-gcm/aes-gcm-workbench";
import { ArchiveInspector } from "./archive-inspector/archive-inspector";
import { ArchiveCreator } from "./archive-creator/archive-creator";
import { ArchiveEntryExtractor } from "./archive-entry-extractor/archive-entry-extractor";
import { CsvViewer } from "./csv-viewer/csv-viewer";
import { CodeFormatter } from "./code-formatter/code-formatter";
import { BaseEncoder } from "./base-encoder/base-encoder";
import { BinarySerialization } from "./binary-serialization/binary-serialization";
import { BusinessDayWorkbench } from "./business-day/business-day-workbench";
import { CacheControlAnalyzer } from "./cache-control-analyzer/cache-control-analyzer";
import { CalendarEventQrGenerator } from "./calendar-event-qr-generator/calendar-event-qr-generator";
import { CertificateInspector } from "./certificate-inspector/certificate-inspector";
import { CidrSubnetCalculator } from "./cidr-subnet-calculator/cidr-subnet-calculator";
import { CidrMatcher } from "./cidr-matcher/cidr-matcher";
import { CsrInspector } from "./csr-inspector/csr-inspector";
import { CsrGenerator } from "./csr-generator/csr-generator";
import { CompressionWorkbench } from "./compression/compression-workbench";
import { ContactQrGenerator } from "./contact-qr-generator/contact-qr-generator";
import { ColorConverter } from "./color-converter/color-converter";
import { ColorPaletteGenerator } from "./color-palette-generator/color-palette-generator";
import { CommitMessageBuilder } from "./commit-message-builder/commit-message-builder";
import { ConventionalCommitValidator } from "./conventional-commit-validator/conventional-commit-validator";
import { ContrastChecker } from "./contrast-checker/contrast-checker";
import { CssGradientGenerator } from "./css-gradient-generator/css-gradient-generator";
import { CorsAnalyzer } from "./cors-analyzer/cors-analyzer";
import { CountdownWorkbench } from "./countdown/countdown-workbench";
import { CronWorkbench } from "./cron/cron-workbench";
import { CurlRequestConverter } from "./curl-request-converter/curl-request-converter";
import { DataDiffTool } from "./data-diff/data-diff-tool";
import { DataStructureGenerator } from "./data-structure-generator/data-structure-generator";
import { EmailQrGenerator } from "./email-qr-generator/email-qr-generator";
import { DataToSql } from "./data-to-sql/data-to-sql";
import { DateDifferenceWorkbench } from "./date-difference/date-difference-workbench";
import { DatabaseConnectionInspector } from "./database-connection-inspector/database-connection-inspector";
import { DigitalSignatureWorkbench } from "./digital-signature/digital-signature";
import { DockerComposeAnalyzer } from "./docker-compose-analyzer/docker-compose-analyzer";
import { DockerfileAnalyzer } from "./dockerfile-analyzer/dockerfile-analyzer";
import { EditorConfigGenerator } from "./editorconfig-generator/editorconfig-generator";
import { EnvInspector } from "./env-inspector/env-inspector";
import { EslintConfigGenerator } from "./eslint-config-generator/eslint-config-generator";
import { FileTypeInspector } from "./file-type-inspector/file-type-inspector";
import { FaviconPackageGenerator } from "./favicon-package-generator/favicon-package-generator";
import { GitCommandBuilder } from "./git-command-builder/git-command-builder";
import { GitignoreGenerator } from "./gitignore-generator/gitignore-generator";
import { GeoQrGenerator } from "./geo-qr-generator/geo-qr-generator";
import { HexViewer } from "./hex-viewer/hex-viewer";
import { TextEncodingInspector } from "./text-encoding-inspector/text-encoding-inspector";
import { KubernetesManifestAnalyzer } from "./kubernetes-manifest-analyzer/kubernetes-manifest-analyzer";
import { IniFormatter } from "./ini-formatter/ini-formatter";
import { JsonFormatter } from "./json-formatter/json-formatter";
import { JsonLdWorkbench } from "./json-ld-workbench/json-ld-workbench";
import { JsonSchemaMockTool } from "./json-schema-mock/json-schema-mock-tool";
import { HashHmacWorkbench } from "./hash-hmac/hash-hmac";
import { HttpHeaderAnalyzer } from "./http-header-analyzer/http-header-analyzer";
import { HttpRequestBuilder } from "./http-request-builder/http-request-builder";
import { IpAddressInspector } from "./ip-address-inspector/ip-address-inspector";
import { IpRangeConverter } from "./ip-range-converter/ip-range-converter";
import { ImageCompressor } from "./image-compressor/image-compressor";
import { ImageCropRotate } from "./image-crop-rotate/image-crop-rotate";
import { ImageFormatConverter } from "./image-format-converter/image-format-converter";
import { ImageResizer } from "./image-resizer/image-resizer";
import { JoseInspector } from "./jose-inspector/jose-inspector";
import { KeyPairWorkbench } from "./key-pair-workbench/key-pair-workbench";
import { LineProcessor } from "./line-processor/line-processor";
import { LinearBarcodeGenerator } from "./linear-barcode-generator/linear-barcode-generator";
import { LlmTokenizer } from "./llm-tokenizer/llm-tokenizer";
import { MailEncoding } from "./mail-encoding/mail-encoding";
import { MarkdownWorkbench } from "./markdown-workbench/markdown-workbench";
import { MatrixBarcodeGenerator } from "./matrix-barcode-generator/matrix-barcode-generator";
import { MetaTagGenerator } from "./meta-tag-generator/meta-tag-generator";
import { MathCalculatorWorkbench } from "./math-calculator/math-calculator-workbench";
import { MergeConflictResolver } from "./merge-conflict-resolver/merge-conflict-resolver";
import { NetworkCalculatorWorkbench } from "./network-calculator/network-calculator-workbench";
import { NumberBaseConverterWorkbench } from "./number-base-converter/number-base-converter-workbench";
import { OpenAiDefinition } from "./openai-definition/openai-definition";
import { OtpWorkbench } from "./otp-workbench/otp-workbench";
import { PasswordStrengthAnalyzer } from "./password-strength/password-strength";
import { PdfMerger } from "./pdf-merger/pdf-merger";
import { PdfMetadataInspector } from "./pdf-metadata-inspector/pdf-metadata-inspector";
import { PdfMetadataRemover } from "./pdf-metadata-remover/pdf-metadata-remover";
import { PdfPageExtractor } from "./pdf-page-extractor/pdf-page-extractor";
import { PdfPageOrganizer } from "./pdf-page-organizer/pdf-page-organizer";
import { PdfTextWatermark } from "./pdf-text-watermark/pdf-text-watermark";
import { PemDerConverter } from "./pem-der-converter/pem-der-converter";
import { PersonalDataScanner } from "./personal-data-scanner/personal-data-scanner";
import { PropertiesFormatter } from "./properties-formatter/properties-formatter";
import { PromptDiff } from "./prompt-diff/prompt-diff";
import { PromptVariableTemplate } from "./prompt-variable-template/prompt-variable-template";
import { PhoneQrGenerator } from "./phone-qr-generator/phone-qr-generator";
import { PrettierConfigGenerator } from "./prettier-config-generator/prettier-config-generator";
import { PunycodeConverter } from "./punycode-converter/punycode-converter";
import { PwaIconPackageGenerator } from "./pwa-icon-package-generator/pwa-icon-package-generator";
import { QueryTransformLab } from "./query-transform-lab/query-transform-lab";
import { QrCodeGenerator } from "./qr-code-generator/qr-code-generator";
import { RegexTester } from "./regex-tester/regex-tester";
import { RequestCodeGenerator } from "./request-code-generator/request-code-generator";
import { RetailBarcodeGenerator } from "./retail-barcode-generator/retail-barcode-generator";
import { RobotsTxtWorkbench } from "./robots-txt-workbench/robots-txt-workbench";
import { SitemapWorkbench } from "./sitemap-workbench/sitemap-workbench";
import { SqlDdlGenerator } from "./sql-ddl-generator/sql-ddl-generator";
import { SecureGenerator } from "./secure-generator/secure-generator";
import { SecretScanner } from "./secret-scanner/secret-scanner";
import { SelfSignedCertificateGenerator } from "./self-signed-certificate-generator/self-signed-certificate-generator";
import { SemVerWorkbench } from "./semver/semver-workbench";
import { SriIntegrityTool } from "./sri-integrity/sri-integrity";
import { SvgConverter } from "./svg-converter/svg-converter";
import { SvgFormatterMinifier } from "./svg-formatter-minifier/svg-formatter-minifier";
import { SvgSanitizer } from "./svg-sanitizer/svg-sanitizer";
import { TomlFormatter } from "./toml-formatter/toml-formatter";
import { TsvViewer } from "./tsv-viewer/tsv-viewer";
import { TextCaseConverter } from "./text-case-converter/text-case-converter";
import { TextStatisticsTool } from "./text-statistics/text-statistics";
import { TextGenerator } from "./text-generator/text-generator";
import { TextDiffTool } from "./text-diff/text-diff-tool";
import { TextRedactor } from "./text-redactor/text-redactor";
import { TokenCostEstimator } from "./token-cost-estimator/token-cost-estimator";
import { UnicodeInspector } from "./unicode-inspector/unicode-inspector";
import { UnitConverterWorkbench } from "./unit-converter/unit-converter-workbench";
import { UnixPermissionsWorkbench } from "./unix-permissions/unix-permissions-workbench";
import { UnixTimeConverter } from "./unix-time-converter/unix-time-converter";
import { UrlEncoder } from "./url-encoder/url-encoder";
import { UrlInspector } from "./url-inspector/url-inspector";
import { TextEscape } from "./text-escape/text-escape";
import { TimeZoneConverter } from "./time-zone-converter/time-zone-converter";
import { XmlFormatter } from "./xml-formatter/xml-formatter";
import { YamlFormatter } from "./yaml-formatter/yaml-formatter";
import { WifiQrGenerator } from "./wifi-qr-generator/wifi-qr-generator";
import { WebAppManifestGenerator } from "./web-app-manifest-generator/web-app-manifest-generator";

type ToolRenderer = (locale: Locale, dictionary: Dictionary) => ReactNode;

export const toolRenderers = {
  "json-formatter": (locale, dictionary) => (
    <JsonFormatter locale={locale} dictionary={dictionary} />
  ),
  "data-diff": (locale, dictionary) => (
    <DataDiffTool
      locale={locale}
      copy={dictionary.dataDiff}
      formatNames={dictionary.formats}
    />
  ),
  "yaml-formatter": (locale, dictionary) => (
    <YamlFormatter locale={locale} dictionary={dictionary} />
  ),
  "xml-formatter": (locale, dictionary) => (
    <XmlFormatter locale={locale} dictionary={dictionary} />
  ),
  "toml-formatter": (locale, dictionary) => (
    <TomlFormatter locale={locale} dictionary={dictionary} />
  ),
  "ini-formatter": (locale, dictionary) => (
    <IniFormatter locale={locale} dictionary={dictionary} />
  ),
  "properties-formatter": (locale, dictionary) => (
    <PropertiesFormatter locale={locale} dictionary={dictionary} />
  ),
  "csv-viewer": (locale, dictionary) => (
    <CsvViewer locale={locale} dictionary={dictionary} />
  ),
  "tsv-viewer": (locale, dictionary) => (
    <TsvViewer locale={locale} dictionary={dictionary} />
  ),
  "json-schema-mock": (locale) => <JsonSchemaMockTool locale={locale} />,
  "query-transform-lab": (locale) => <QueryTransformLab locale={locale} />,
  "data-structure-generator": (locale) => (
    <DataStructureGenerator locale={locale} />
  ),
  "text-case-converter": (locale) => <TextCaseConverter locale={locale} />,
  "line-processor": (locale) => <LineProcessor locale={locale} />,
  "text-statistics": (locale) => <TextStatisticsTool locale={locale} />,
  "regex-tester": (locale) => <RegexTester locale={locale} />,
  "text-diff": (locale) => <TextDiffTool locale={locale} />,
  "merge-conflict-resolver": (locale) => (
    <MergeConflictResolver locale={locale} />
  ),
  "code-formatter": (locale) => <CodeFormatter locale={locale} />,
  "markdown-workbench": (locale) => <MarkdownWorkbench locale={locale} />,
  "text-generator": (locale) => <TextGenerator locale={locale} />,
  "unicode-inspector": (locale) => <UnicodeInspector locale={locale} />,
  "base-encoder": (locale) => <BaseEncoder locale={locale} />,
  "binary-serialization": (locale) => <BinarySerialization locale={locale} />,
  compression: (locale) => <CompressionWorkbench locale={locale} />,
  "mail-encoding": (locale) => <MailEncoding locale={locale} />,
  "url-encoder": (locale) => <UrlEncoder locale={locale} />,
  "punycode-converter": (locale) => <PunycodeConverter locale={locale} />,
  "jose-inspector": (locale) => <JoseInspector locale={locale} />,
  "text-escape": (locale) => <TextEscape locale={locale} />,
  "secure-generator": (locale) => <SecureGenerator locale={locale} />,
  "hash-hmac": (locale) => <HashHmacWorkbench locale={locale} />,
  "aes-gcm": (locale) => <AesGcmWorkbench locale={locale} />,
  "otp-workbench": (locale) => <OtpWorkbench locale={locale} />,
  "password-strength": (locale) => <PasswordStrengthAnalyzer locale={locale} />,
  "key-pair-workbench": (locale) => <KeyPairWorkbench locale={locale} />,
  "digital-signature": (locale) => (
    <DigitalSignatureWorkbench locale={locale} />
  ),
  "docker-compose-analyzer": (locale) => (
    <DockerComposeAnalyzer locale={locale} />
  ),
  "dockerfile-analyzer": (locale) => <DockerfileAnalyzer locale={locale} />,
  "env-inspector": (locale) => <EnvInspector locale={locale} />,
  "kubernetes-manifest-analyzer": (locale) => (
    <KubernetesManifestAnalyzer locale={locale} />
  ),
  "gitignore-generator": (locale) => <GitignoreGenerator locale={locale} />,
  "editorconfig-generator": (locale) => (
    <EditorConfigGenerator locale={locale} />
  ),
  "prettier-config-generator": (locale) => (
    <PrettierConfigGenerator locale={locale} />
  ),
  "eslint-config-generator": (locale) => (
    <EslintConfigGenerator locale={locale} />
  ),
  "certificate-inspector": (locale) => <CertificateInspector locale={locale} />,
  "csr-inspector": (locale) => <CsrInspector locale={locale} />,
  "csr-generator": (locale) => <CsrGenerator locale={locale} />,
  "self-signed-certificate-generator": (locale) => (
    <SelfSignedCertificateGenerator locale={locale} />
  ),
  "pem-der-converter": (locale) => <PemDerConverter locale={locale} />,
  "sri-integrity": (locale) => <SriIntegrityTool locale={locale} />,
  "number-base-converter": (locale) => (
    <NumberBaseConverterWorkbench locale={locale} />
  ),
  "unit-converter": (locale) => <UnitConverterWorkbench locale={locale} />,
  "math-calculator": (locale) => <MathCalculatorWorkbench locale={locale} />,
  "network-calculator": (locale) => (
    <NetworkCalculatorWorkbench locale={locale} />
  ),
  "unix-permissions": (locale) => <UnixPermissionsWorkbench locale={locale} />,
  semver: (locale) => <SemVerWorkbench locale={locale} />,
  cron: (locale) => <CronWorkbench locale={locale} />,
  "unix-time-converter": (locale) => <UnixTimeConverter locale={locale} />,
  "time-zone-converter": (locale) => <TimeZoneConverter locale={locale} />,
  countdown: (locale) => <CountdownWorkbench locale={locale} />,
  "date-difference": (locale) => <DateDifferenceWorkbench locale={locale} />,
  "business-day": (locale) => <BusinessDayWorkbench locale={locale} />,
  "http-header-analyzer": (locale) => <HttpHeaderAnalyzer locale={locale} />,
  "cache-control-analyzer": (locale) => (
    <CacheControlAnalyzer locale={locale} />
  ),
  "cors-analyzer": (locale) => <CorsAnalyzer locale={locale} />,
  "url-inspector": (locale) => <UrlInspector locale={locale} />,
  "http-request-builder": (locale) => <HttpRequestBuilder locale={locale} />,
  "curl-request-converter": (locale) => (
    <CurlRequestConverter locale={locale} />
  ),
  "request-code-generator": (locale) => (
    <RequestCodeGenerator locale={locale} />
  ),
  "ip-address-inspector": (locale) => <IpAddressInspector locale={locale} />,
  "cidr-subnet-calculator": (locale) => (
    <CidrSubnetCalculator locale={locale} />
  ),
  "ip-range-converter": (locale) => <IpRangeConverter locale={locale} />,
  "cidr-matcher": (locale) => <CidrMatcher locale={locale} />,
  "database-connection-inspector": (locale) => (
    <DatabaseConnectionInspector locale={locale} />
  ),
  "sql-ddl-generator": (locale) => <SqlDdlGenerator locale={locale} />,
  "data-to-sql": (locale) => <DataToSql locale={locale} />,
  "meta-tag-generator": (locale) => <MetaTagGenerator locale={locale} />,
  "web-app-manifest-generator": (locale) => (
    <WebAppManifestGenerator locale={locale} />
  ),
  "favicon-package-generator": (locale) => (
    <FaviconPackageGenerator locale={locale} />
  ),
  "pwa-icon-package-generator": (locale) => (
    <PwaIconPackageGenerator locale={locale} />
  ),
  "json-ld-workbench": (locale) => <JsonLdWorkbench locale={locale} />,
  "robots-txt-workbench": (locale) => <RobotsTxtWorkbench locale={locale} />,
  "sitemap-workbench": (locale) => <SitemapWorkbench locale={locale} />,
  "qr-code-generator": (locale) => <QrCodeGenerator locale={locale} />,
  "wifi-qr-generator": (locale) => <WifiQrGenerator locale={locale} />,
  "contact-qr-generator": (locale) => <ContactQrGenerator locale={locale} />,
  "calendar-event-qr-generator": (locale) => (
    <CalendarEventQrGenerator locale={locale} />
  ),
  "email-qr-generator": (locale) => <EmailQrGenerator locale={locale} />,
  "phone-qr-generator": (locale) => <PhoneQrGenerator locale={locale} />,
  "geo-qr-generator": (locale) => <GeoQrGenerator locale={locale} />,
  "linear-barcode-generator": (locale) => (
    <LinearBarcodeGenerator locale={locale} />
  ),
  "retail-barcode-generator": (locale) => (
    <RetailBarcodeGenerator locale={locale} />
  ),
  "matrix-barcode-generator": (locale) => (
    <MatrixBarcodeGenerator locale={locale} />
  ),
  "image-resizer": (locale) => <ImageResizer locale={locale} />,
  "image-compressor": (locale) => <ImageCompressor locale={locale} />,
  "image-format-converter": (locale) => (
    <ImageFormatConverter locale={locale} />
  ),
  "image-crop-rotate": (locale) => <ImageCropRotate locale={locale} />,
  "svg-converter": (locale) => <SvgConverter locale={locale} />,
  "svg-formatter-minifier": (locale) => (
    <SvgFormatterMinifier locale={locale} />
  ),
  "svg-sanitizer": (locale) => <SvgSanitizer locale={locale} />,
  "color-converter": (locale) => <ColorConverter locale={locale} />,
  "contrast-checker": (locale) => <ContrastChecker locale={locale} />,
  "color-palette-generator": (locale) => (
    <ColorPaletteGenerator locale={locale} />
  ),
  "conventional-commit-validator": (locale) => (
    <ConventionalCommitValidator locale={locale} />
  ),
  "commit-message-builder": (locale) => (
    <CommitMessageBuilder locale={locale} />
  ),
  "git-command-builder": (locale) => <GitCommandBuilder locale={locale} />,
  "css-gradient-generator": (locale) => (
    <CssGradientGenerator locale={locale} />
  ),
  "pdf-merger": (locale) => <PdfMerger locale={locale} />,
  "pdf-metadata-inspector": (locale) => (
    <PdfMetadataInspector locale={locale} />
  ),
  "pdf-metadata-remover": (locale) => <PdfMetadataRemover locale={locale} />,
  "pdf-page-extractor": (locale) => <PdfPageExtractor locale={locale} />,
  "pdf-page-organizer": (locale) => <PdfPageOrganizer locale={locale} />,
  "pdf-text-watermark": (locale) => <PdfTextWatermark locale={locale} />,
  "secret-scanner": (locale) => <SecretScanner locale={locale} />,
  "personal-data-scanner": (locale) => <PersonalDataScanner locale={locale} />,
  "text-redactor": (locale) => <TextRedactor locale={locale} />,
  "file-type-inspector": (locale) => <FileTypeInspector locale={locale} />,
  "text-encoding-inspector": (locale) => (
    <TextEncodingInspector locale={locale} />
  ),
  "hex-viewer": (locale) => <HexViewer locale={locale} />,
  "archive-inspector": (locale) => <ArchiveInspector locale={locale} />,
  "archive-creator": (locale) => <ArchiveCreator locale={locale} />,
  "archive-entry-extractor": (locale) => (
    <ArchiveEntryExtractor locale={locale} />
  ),
  "llm-tokenizer": (locale) => <LlmTokenizer locale={locale} />,
  "prompt-diff": (locale) => <PromptDiff locale={locale} />,
  "prompt-variable-template": (locale) => (
    <PromptVariableTemplate locale={locale} />
  ),
  "openai-definition": (locale) => <OpenAiDefinition locale={locale} />,
  "token-cost-estimator": (locale) => <TokenCostEstimator locale={locale} />,
} satisfies Record<ToolSlug, ToolRenderer>;

export function renderTool(
  slug: ToolSlug,
  locale: Locale,
  dictionary: Dictionary,
) {
  return toolRenderers[slug](locale, dictionary);
}
