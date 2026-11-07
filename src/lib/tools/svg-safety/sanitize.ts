import { DOMImplementation, DOMParser, XMLSerializer } from "@xmldom/xmldom";

import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  maximumSvgAttributes,
  maximumSvgDepth,
  maximumSvgDiagnostics,
  maximumSvgInputBytes,
  maximumSvgNodes,
  maximumSvgOutputBytes,
  type SanitizedSvg,
  type SvgSafetyDiagnostic,
} from "./types";

const svgNamespace = "http://www.w3.org/2000/svg";
const textEncoder = new TextEncoder();
const forbiddenDeclarationPattern = /<!\s*(?:DOCTYPE|ENTITY)\b|<\?/iu;
const dangerousValuePattern =
  /(?:javascript|vbscript|data|https?|file):|\\\\|\/\//iu;
const localUrlPattern = /^url\(\s*#[A-Za-z_][A-Za-z0-9_.:-]*\s*\)$/u;
const safeIdPattern = /^[A-Za-z_][A-Za-z0-9_.:-]*$/u;

type XmlDocument = ReturnType<DOMParser["parseFromString"]>;
type XmlElement = NonNullable<XmlDocument["documentElement"]>;

const allowedElements = new Set([
  "svg",
  "g",
  "defs",
  "title",
  "desc",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "clipPath",
  "mask",
  "linearGradient",
  "radialGradient",
  "stop",
  "marker",
]);

const allowedAttributes = new Set([
  "id",
  "viewBox",
  "width",
  "height",
  "x",
  "y",
  "x1",
  "x2",
  "y1",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "d",
  "points",
  "pathLength",
  "preserveAspectRatio",
  "transform",
  "gradientUnits",
  "gradientTransform",
  "spreadMethod",
  "fx",
  "fy",
  "fr",
  "offset",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-opacity",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
  "clip-path",
  "clip-rule",
  "mask",
  "opacity",
  "color",
  "display",
  "visibility",
  "vector-effect",
  "paint-order",
  "marker-start",
  "marker-mid",
  "marker-end",
  "markerWidth",
  "markerHeight",
  "markerUnits",
  "refX",
  "refY",
  "orient",
  "text-anchor",
  "dominant-baseline",
  "font-size",
  "font-style",
  "font-weight",
  "letter-spacing",
  "word-spacing",
  "textLength",
  "lengthAdjust",
]);

const iriAttributes = new Set([
  "fill",
  "stroke",
  "clip-path",
  "mask",
  "marker-start",
  "marker-mid",
  "marker-end",
]);

function fail(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  path = "source",
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function elementChildren(element: XmlElement) {
  const children: XmlElement[] = [];
  for (let child = element.firstChild; child; child = child.nextSibling)
    if (child.nodeType === 1) children.push(child as XmlElement);
  return children;
}

function inspectResources(root: XmlElement) {
  let nodeCount = 0;
  let attributeCount = 0;
  let maximumDepth = 0;
  const stack = [{ element: root, depth: 1 }];
  while (stack.length) {
    const current = stack.pop()!;
    nodeCount += 1;
    attributeCount += current.element.attributes.length;
    maximumDepth = Math.max(maximumDepth, current.depth);
    if (nodeCount > maximumSvgNodes)
      return fail(
        "LIMIT_EXCEEDED",
        "SVG cannot contain more than 50,000 elements.",
        "nodes",
      );
    if (attributeCount > maximumSvgAttributes)
      return fail(
        "LIMIT_EXCEEDED",
        "SVG cannot contain more than 200,000 attributes.",
        "attributes",
      );
    if (maximumDepth > maximumSvgDepth)
      return fail(
        "LIMIT_EXCEEDED",
        "SVG nesting cannot exceed 256 elements.",
        "depth",
      );
    const children = elementChildren(current.element);
    for (let index = children.length - 1; index >= 0; index -= 1)
      stack.push({ element: children[index]!, depth: current.depth + 1 });
  }
  return {
    ok: true as const,
    value: { nodeCount, attributeCount, maximumDepth },
  };
}

function attributeIsSafe(name: string, value: string) {
  if (!allowedAttributes.has(name)) return false;
  if (name === "id") return safeIdPattern.test(value);
  if (dangerousValuePattern.test(value)) return false;
  if (/url\s*\(/iu.test(value))
    return iriAttributes.has(name) && localUrlPattern.test(value);
  return true;
}

function exceedsAttributeLimit(source: string) {
  let attributes = 0;
  let quote = "";
  let insideTag = false;
  for (let index = 0; index < source.length; index += 1) {
    if (!insideTag) {
      if (source.startsWith("<!--", index)) {
        const end = source.indexOf("-->", index + 4);
        if (end < 0) return false;
        index = end + 2;
        continue;
      }
      if (source.startsWith("<![CDATA[", index)) {
        const end = source.indexOf("]]>", index + 9);
        if (end < 0) return false;
        index = end + 2;
        continue;
      }
      if (source[index] === "<") insideTag = true;
      continue;
    }
    const character = source[index]!;
    if (quote) {
      if (character === quote) quote = "";
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === ">") {
      insideTag = false;
      continue;
    }
    if (character === "=" && ++attributes > maximumSvgAttributes) return true;
  }
  return false;
}

export function sanitizeSvg(
  source: unknown,
): ToolExecutionResult<SanitizedSvg> {
  if (typeof source !== "string")
    return fail("INVALID_INPUT", "SVG source must be text.");
  if (source.trim() === "") return fail("EMPTY_INPUT", "Enter SVG source.");
  if (source.includes("\0"))
    return fail("INVALID_INPUT", "SVG source cannot contain NUL bytes.");
  const inputBytes = textEncoder.encode(source).byteLength;
  if (inputBytes > maximumSvgInputBytes)
    return fail("LIMIT_EXCEEDED", "SVG source cannot exceed 2 MiB.");
  if (forbiddenDeclarationPattern.test(source))
    return fail(
      "INVALID_INPUT",
      "SVG source cannot contain DOCTYPE, ENTITY, or processing instructions.",
    );
  if (exceedsAttributeLimit(source))
    return fail(
      "LIMIT_EXCEEDED",
      "SVG cannot contain more than 200,000 attributes.",
      "attributes",
    );

  const parseProblems: string[] = [];
  let parsed: XmlDocument;
  try {
    parsed = new DOMParser({
      onError(level) {
        parseProblems.push(level);
      },
    }).parseFromString(source, "application/xml");
  } catch {
    return fail("INVALID_INPUT", "SVG source must be well-formed XML.");
  }
  if (parseProblems.length > 0)
    return fail("INVALID_INPUT", "SVG source must be well-formed XML.");
  const sourceRoot = parsed.documentElement;
  if (
    !sourceRoot ||
    sourceRoot.localName !== "svg" ||
    ![null, "", svgNamespace].includes(sourceRoot.namespaceURI)
  )
    return fail(
      "INVALID_INPUT",
      "The XML root must be an SVG element in the SVG namespace.",
      "root",
    );
  const resources = inspectResources(sourceRoot);
  if (!resources.ok) return resources;

  const outputDocument = new DOMImplementation().createDocument(
    svgNamespace,
    "svg",
    null,
  );
  const outputRoot = outputDocument.documentElement;
  if (!outputRoot)
    return fail("INVALID_INPUT", "Unable to initialize sanitized SVG output.");
  const diagnostics: SvgSafetyDiagnostic[] = [];
  const ids = new Set<string>();
  const pendingIriAttributes: Array<{
    element: XmlElement;
    name: string;
    value: string;
    path: string;
  }> = [];
  let removedElements = 0;
  let removedAttributes = 0;
  let removedComments = 0;
  let diagnosticsTruncated = false;

  function addDiagnostic(code: string, path: string, message: string) {
    if (diagnostics.length < maximumSvgDiagnostics)
      diagnostics.push({ code, severity: "warning", path, message });
    else diagnosticsTruncated = true;
  }

  function copyAttributes(
    sourceElement: XmlElement,
    target: XmlElement,
    path: string,
  ) {
    const accepted: Array<{ name: string; value: string }> = [];
    for (let index = 0; index < sourceElement.attributes.length; index += 1) {
      const attribute = sourceElement.attributes.item(index)!;
      const name = attribute.localName || attribute.name;
      const attributePath = `${path}/@*[${index + 1}]`;
      if (attribute.name === "xmlns" || attribute.name.startsWith("xmlns:"))
        continue;
      if (
        attribute.namespaceURI ||
        name.toLowerCase().startsWith("on") ||
        name === "style" ||
        !attributeIsSafe(name, attribute.value)
      ) {
        removedAttributes += 1;
        addDiagnostic(
          "ATTRIBUTE_REMOVED",
          attributePath,
          "An attribute outside the version-one safety policy was removed.",
        );
        continue;
      }
      if (name === "id") {
        if (ids.has(attribute.value)) {
          removedAttributes += 1;
          addDiagnostic(
            "DUPLICATE_ID_REMOVED",
            attributePath,
            "A duplicate identifier was removed.",
          );
          continue;
        }
        ids.add(attribute.value);
      }
      accepted.push({ name, value: attribute.value });
    }
    accepted.sort((left, right) => left.name.localeCompare(right.name, "en"));
    for (const attribute of accepted) {
      target.setAttribute(attribute.name, attribute.value);
      if (/url\s*\(/iu.test(attribute.value))
        pendingIriAttributes.push({
          element: target,
          name: attribute.name,
          value: attribute.value,
          path,
        });
    }
  }

  function copyChildren(
    sourceElement: XmlElement,
    target: XmlElement,
    path: string,
  ) {
    let elementIndex = 0;
    let attributePathIndex = 0;
    for (
      let child = sourceElement.firstChild;
      child;
      child = child.nextSibling
    ) {
      if (child.nodeType === 1) {
        elementIndex += 1;
        const childPath = `${path}/*[${elementIndex}]`;
        const sourceChild = child as XmlElement;
        const childName = sourceChild.localName;
        if (
          !childName ||
          !allowedElements.has(childName) ||
          ![null, "", svgNamespace].includes(sourceChild.namespaceURI)
        ) {
          removedElements += 1;
          addDiagnostic(
            "ELEMENT_REMOVED",
            childPath,
            "An element outside the version-one safety policy was removed.",
          );
          continue;
        }
        const targetChild = outputDocument.createElementNS(
          svgNamespace,
          childName,
        );
        copyAttributes(sourceChild, targetChild, childPath);
        copyChildren(sourceChild, targetChild, childPath);
        target.appendChild(targetChild);
        continue;
      }
      if (child.nodeType === 3 || child.nodeType === 4) {
        target.appendChild(
          outputDocument.createTextNode(child.nodeValue ?? ""),
        );
        continue;
      }
      if (child.nodeType === 8) {
        removedComments += 1;
        attributePathIndex += 1;
        addDiagnostic(
          "COMMENT_REMOVED",
          `${path}/comment()[${attributePathIndex}]`,
          "A comment was removed from the sanitized output.",
        );
      }
    }
  }

  copyAttributes(sourceRoot, outputRoot, "/svg[1]");
  copyChildren(sourceRoot, outputRoot, "/svg[1]");
  for (const pending of pendingIriAttributes) {
    const match = /#([A-Za-z_][A-Za-z0-9_.:-]*)/u.exec(pending.value);
    if (match && ids.has(match[1]!)) continue;
    pending.element.removeAttribute(pending.name);
    removedAttributes += 1;
    addDiagnostic(
      "UNRESOLVED_REFERENCE_REMOVED",
      pending.path,
      "A local reference without a retained target was removed.",
    );
  }
  if (diagnosticsTruncated)
    diagnostics.push({
      code: "DIAGNOSTICS_TRUNCATED",
      severity: "warning",
      path: "diagnostics",
      message: "Additional removal diagnostics were omitted.",
    });

  const svg = `${new XMLSerializer().serializeToString(outputDocument)}\n`;
  const outputBytes = textEncoder.encode(svg).byteLength;
  if (outputBytes > maximumSvgOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "Sanitized SVG cannot exceed 4 MiB.",
      "output",
    );
  const analysis = {
    ...resources.value,
    removedElements,
    removedAttributes,
    removedComments,
  };
  const reportValue = {
    schemaVersion: 1 as const,
    safe: true as const,
    changed:
      removedElements > 0 || removedAttributes > 0 || removedComments > 0,
    inputBytes,
    outputBytes,
    analysis,
    diagnostics,
  };
  const reportJson = `${JSON.stringify(reportValue, null, 2)}\n`;
  if (textEncoder.encode(reportJson).byteLength > maximumSvgOutputBytes)
    return fail(
      "LIMIT_EXCEEDED",
      "SVG sanitization report cannot exceed 4 MiB.",
      "report",
    );
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      safe: true,
      changed: reportValue.changed,
      inputBytes,
      svg: {
        schemaVersion: 1,
        content: svg,
        fileName: "sanitized.svg",
        mediaType: "image/svg+xml;charset=utf-8",
        bytes: outputBytes,
      },
      report: {
        schemaVersion: 1,
        content: reportJson,
        fileName: "svg-sanitization-report.json",
        mediaType: "application/json;charset=utf-8",
        bytes: textEncoder.encode(reportJson).byteLength,
      },
      analysis,
      diagnostics,
    },
  };
}
