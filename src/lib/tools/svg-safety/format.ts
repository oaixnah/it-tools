import type { ToolExecutionResult } from "@/lib/tools/types";
import { sanitizeSvg } from "./sanitize";
import { parseSanitizedSvgDocument, type SvgXmlElement } from "./shared";
import {
  maximumSvgOutputBytes,
  type FormattedSvg,
  type FormatSvgRequest,
  type SvgFormattingMode,
} from "./types";

const textBearingElements = new Set(["title", "desc", "text", "tspan"]);
const textEncoder = new TextEncoder();

function fail(message: string, path: string): ToolExecutionResult<never> {
  return { ok: false, error: { code: "INVALID_INPUT", message, path } };
}

function escapeAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll("\t", "&#9;")
    .replaceAll("\n", "&#10;")
    .replaceAll("\r", "&#13;");
}

function escapeText(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll("]]>", "]]&gt;");
}

function startTag(element: SvgXmlElement) {
  const attributes: string[] = [];
  for (let index = 0; index < element.attributes.length; index += 1) {
    const attribute = element.attributes.item(index)!;
    attributes.push(`${attribute.name}="${escapeAttribute(attribute.value)}"`);
  }
  return attributes.length
    ? `<${element.tagName} ${attributes.join(" ")}`
    : `<${element.tagName}`;
}

function meaningfulDirectText(element: SvgXmlElement) {
  for (let child = element.firstChild; child; child = child.nextSibling)
    if (
      (child.nodeType === 3 || child.nodeType === 4) &&
      (child.nodeValue ?? "").trim() !== ""
    )
      return true;
  return false;
}

function serializeCompact(element: SvgXmlElement, preserveWhitespace = false) {
  const keepWhitespace =
    preserveWhitespace || textBearingElements.has(element.localName ?? "");
  let body = "";
  for (let child = element.firstChild; child; child = child.nextSibling) {
    if (child.nodeType === 1) {
      body += serializeCompact(child as SvgXmlElement, keepWhitespace);
      continue;
    }
    if (child.nodeType === 3 || child.nodeType === 4) {
      const value = child.nodeValue ?? "";
      if (keepWhitespace || value.trim() !== "") body += escapeText(value);
    }
  }
  const opening = startTag(element);
  return body === ""
    ? `${opening}/>`
    : `${opening}>${body}</${element.tagName}>`;
}

function serializePretty(element: SvgXmlElement, depth = 0): string {
  if (
    textBearingElements.has(element.localName ?? "") ||
    meaningfulDirectText(element)
  )
    return serializeCompact(element, true);

  const children: SvgXmlElement[] = [];
  for (let child = element.firstChild; child; child = child.nextSibling)
    if (child.nodeType === 1) children.push(child as SvgXmlElement);
  const opening = startTag(element);
  if (children.length === 0) return `${opening}/>`;
  const indent = "  ".repeat(depth);
  const childIndent = "  ".repeat(depth + 1);
  const body = children
    .map((child) => `${childIndent}${serializePretty(child, depth + 1)}`)
    .join("\n");
  return `${opening}>\n${body}\n${indent}</${element.tagName}>`;
}

export function formatSvg(
  request: FormatSvgRequest,
): ToolExecutionResult<FormattedSvg> {
  if (!request || typeof request !== "object")
    return fail("SVG formatting request is required.", "request");
  if (!(request.mode === "pretty" || request.mode === "minified"))
    return fail("SVG formatting mode must be pretty or minified.", "mode");
  const sanitized = sanitizeSvg(request.source);
  if (!sanitized.ok) return sanitized;
  const document = parseSanitizedSvgDocument(sanitized.value.svg.content);
  if (!document)
    return fail("Sanitized SVG could not be formatted.", "sanitizedSvg");
  const root = document.documentElement!;
  const content = `${
    request.mode === "pretty" ? serializePretty(root) : serializeCompact(root)
  }\n`;
  const bytes = textEncoder.encode(content).byteLength;
  if (bytes > maximumSvgOutputBytes)
    return {
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "Formatted SVG cannot exceed 4 MiB.",
        path: "output",
      },
    };
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      mode: request.mode,
      changedBySanitization: sanitized.value.changed,
      artifact: {
        schemaVersion: 1,
        content,
        fileName: fileNameForMode(request.mode),
        mediaType: "image/svg+xml;charset=utf-8",
        bytes,
      },
      analysis: sanitized.value.analysis,
      diagnostics: sanitized.value.diagnostics,
    },
  };
}

export function fileNameForMode(mode: SvgFormattingMode) {
  return mode === "pretty" ? "formatted.svg" : "minified.svg";
}
