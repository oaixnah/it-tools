import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

import type {
  CurlRequestConversionResult,
  CurlRequestGenerationResult,
  HttpRequestBuildResult,
  HttpRequestModel,
  HttpUrlComparison,
  HttpUrlInspection,
  OrderedRequestValue,
  RequestCodeGenerationResult,
  RequestCodeTarget,
  UrlInspectionResult,
} from "./types";

export const maximumRequestUrlBytes = 16 * 1024;
export const maximumHttpRequestBytes = 256 * 1024;

const httpTokenPattern = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/u;

function containsInvalidFieldValueCharacter(value: string) {
  return [...value].some((character) => {
    const code = character.charCodeAt(0);
    return (code < 32 && code !== 9) || code === 127;
  });
}

function failure(
  code: ToolError["code"],
  message: string,
  path: "primaryUrl" | "comparisonUrl",
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function queryValues(url: URL): OrderedRequestValue[] {
  return [...url.searchParams.entries()].map(([name, value]) => ({
    name,
    value,
  }));
}

function inspectParsedUrl(input: string, url: URL): HttpUrlInspection {
  const protocol = url.protocol as "http:" | "https:";
  return {
    input,
    serialized: url.href,
    protocol,
    origin: url.origin,
    hostname: url.hostname,
    host: url.host,
    port: url.port,
    pathname: url.pathname,
    search: url.search,
    query: queryValues(url),
    hash: url.hash,
    fragment: url.hash.startsWith("#") ? url.hash.slice(1) : url.hash,
    requestTarget: `${url.pathname}${url.search}`,
  };
}

export function inspectHttpUrl(
  input: unknown,
  path: "primaryUrl" | "comparisonUrl" = "primaryUrl",
): ToolExecutionResult<HttpUrlInspection> {
  if (typeof input !== "string" || input.trim() === "") {
    return failure("EMPTY_INPUT", "Enter an absolute HTTP or HTTPS URL.", path);
  }
  const source = input.trim();
  if (new TextEncoder().encode(source).byteLength > maximumRequestUrlBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      `URL input is limited to ${maximumRequestUrlBytes} bytes.`,
      path,
    );
  }
  if (source.includes("\0")) {
    return failure("INVALID_INPUT", "URL input cannot contain NUL.", path);
  }

  let parsed: URL;
  try {
    parsed = new URL(source);
  } catch {
    return failure(
      "INVALID_INPUT",
      "Enter a valid absolute HTTP or HTTPS URL.",
      path,
    );
  }
  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    !parsed.hostname
  ) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Only absolute HTTP and HTTPS URLs are supported.",
      path,
    );
  }
  if (parsed.username || parsed.password) {
    return failure(
      "UNSUPPORTED_VALUE",
      "Embedded usernames and passwords are not accepted.",
      path,
    );
  }
  return { ok: true, value: inspectParsedUrl(source, parsed) };
}

export function compareHttpUrls(
  primary: HttpUrlInspection,
  comparison: HttpUrlInspection,
): HttpUrlComparison {
  const primaryResource = new URL(primary.serialized);
  const comparisonResource = new URL(comparison.serialized);
  primaryResource.hash = "";
  comparisonResource.hash = "";
  return {
    sameCanonicalUrl: primary.serialized === comparison.serialized,
    sameResource: primaryResource.href === comparisonResource.href,
    sameOrigin: primary.origin === comparison.origin,
  };
}

function reportInspection(
  label: "Primary URL" | "Comparison URL",
  inspection: HttpUrlInspection,
) {
  const query =
    inspection.query.length === 0
      ? ["Query parameters: (none)"]
      : [
          `Query parameters: ${inspection.query.length}`,
          ...inspection.query.map(
            (item, index) =>
              `  ${index + 1}. ${JSON.stringify(item.name)} = ${JSON.stringify(item.value)}`,
          ),
        ];
  return [
    `[${label}]`,
    `Input: ${inspection.input}`,
    `Serialized: ${inspection.serialized}`,
    `Protocol: ${inspection.protocol}`,
    `Origin: ${inspection.origin}`,
    `Hostname: ${inspection.hostname}`,
    `Host: ${inspection.host}`,
    `Port: ${inspection.port || "(default)"}`,
    `Pathname: ${inspection.pathname}`,
    `Search: ${inspection.search || "(none)"}`,
    ...query,
    `Hash: ${inspection.hash || "(none)"}`,
    `Fragment: ${inspection.fragment || "(none)"}`,
    `Request target: ${inspection.requestTarget}`,
  ];
}

export function createUrlInspectionReport(
  primary: HttpUrlInspection,
  comparison?: HttpUrlInspection,
  matches?: HttpUrlComparison,
) {
  const lines = [
    "URL Inspection Report",
    "",
    ...reportInspection("Primary URL", primary),
  ];
  if (comparison && matches) {
    lines.push(
      "",
      ...reportInspection("Comparison URL", comparison),
      "",
      "[Comparison]",
      `Same canonical URL: ${matches.sameCanonicalUrl ? "yes" : "no"}`,
      `Same resource without fragment: ${matches.sameResource ? "yes" : "no"}`,
      `Same origin: ${matches.sameOrigin ? "yes" : "no"}`,
    );
  }
  return `${lines.join("\n")}\n`;
}

export function inspectAndCompareUrls(input: {
  primaryUrl: unknown;
  comparisonUrl?: unknown;
}): ToolExecutionResult<UrlInspectionResult> {
  const primary = inspectHttpUrl(input.primaryUrl, "primaryUrl");
  if (!primary.ok) return primary;

  const comparisonSource =
    typeof input.comparisonUrl === "string" ? input.comparisonUrl.trim() : "";
  if (!comparisonSource) {
    return {
      ok: true,
      value: {
        primary: primary.value,
        report: createUrlInspectionReport(primary.value),
      },
    };
  }
  const comparison = inspectHttpUrl(comparisonSource, "comparisonUrl");
  if (!comparison.ok) return comparison;
  const matches = compareHttpUrls(primary.value, comparison.value);
  return {
    ok: true,
    value: {
      primary: primary.value,
      comparison: comparison.value,
      matches,
      report: createUrlInspectionReport(
        primary.value,
        comparison.value,
        matches,
      ),
    },
  };
}

function requestFailure(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

function orderedValues(
  input: unknown,
  path: "query" | "headers",
): ToolExecutionResult<OrderedRequestValue[]> {
  if (!Array.isArray(input)) {
    return requestFailure(
      "INVALID_INPUT",
      `${path === "query" ? "Query parameters" : "Headers"} must be an ordered list.`,
      path,
    );
  }
  const values: OrderedRequestValue[] = [];
  for (const [index, item] of input.entries()) {
    if (!item || typeof item !== "object") {
      return requestFailure(
        "INVALID_INPUT",
        "Each entry requires a string name and value.",
        `${path}.${index}`,
      );
    }
    const value = item as Partial<OrderedRequestValue>;
    if (typeof value.name !== "string" || typeof value.value !== "string") {
      return requestFailure(
        "INVALID_INPUT",
        "Each entry requires a string name and value.",
        `${path}.${index}`,
      );
    }
    values.push({ name: value.name, value: value.value });
  }
  return { ok: true, value: values };
}

function encodeQueryValue(item: OrderedRequestValue) {
  const value = new URLSearchParams();
  value.append(item.name, item.value);
  return value.toString();
}

export function buildHttpRequest(
  input: HttpRequestModel,
): ToolExecutionResult<HttpRequestBuildResult> {
  if (!input || typeof input !== "object" || input.version !== 1) {
    return requestFailure(
      "UNSUPPORTED_VALUE",
      "Request model version 1 is required.",
      "version",
    );
  }
  if (typeof input.method !== "string" || input.method.trim() === "") {
    return requestFailure("EMPTY_INPUT", "Enter an HTTP method.", "method");
  }
  const method = input.method.trim();
  if (!httpTokenPattern.test(method)) {
    return requestFailure(
      "INVALID_INPUT",
      "HTTP method must use token characters only.",
      "method",
    );
  }

  const inspected = inspectHttpUrl(input.url, "primaryUrl");
  if (!inspected.ok) {
    return {
      ok: false,
      error: { ...inspected.error, path: "url" },
    };
  }
  const query = orderedValues(input.query, "query");
  if (!query.ok) return query;
  const headers = orderedValues(input.headers, "headers");
  if (!headers.ok) return headers;
  for (const [index, header] of headers.value.entries()) {
    if (!httpTokenPattern.test(header.name)) {
      return requestFailure(
        header.name === "" ? "EMPTY_INPUT" : "INVALID_INPUT",
        "Header name must be a non-empty HTTP token.",
        `headers.${index}.name`,
      );
    }
    if (containsInvalidFieldValueCharacter(header.value)) {
      return requestFailure(
        "INVALID_INPUT",
        "Header value cannot contain line breaks or control characters other than tab.",
        `headers.${index}.value`,
      );
    }
  }
  if (input.body !== undefined && typeof input.body !== "string") {
    return requestFailure(
      "INVALID_INPUT",
      "Request body must be text.",
      "body",
    );
  }

  const finalUrl = new URL(inspected.value.serialized);
  finalUrl.hash = "";
  const existingQuery = finalUrl.search.startsWith("?")
    ? finalUrl.search.slice(1)
    : finalUrl.search;
  const structuredQuery = query.value.map(encodeQueryValue);
  const combinedQuery = [existingQuery, ...structuredQuery]
    .filter((value) => value !== "")
    .join("&");
  finalUrl.search = combinedQuery ? `?${combinedQuery}` : "";

  const effectiveHeaders = headers.value.some(
    (header) => header.name.toLowerCase() === "host",
  )
    ? headers.value
    : [{ name: "Host", value: finalUrl.host }, ...headers.value];
  const requestTarget = `${finalUrl.pathname}${finalUrl.search}`;
  const requestLine = `${method} ${requestTarget} HTTP/1.1`;
  const headerSection = effectiveHeaders
    .map((header) => `${header.name}: ${header.value}`)
    .join("\r\n");
  const hasBody = input.body !== undefined;
  const body = input.body ?? "";
  const requestText = `${requestLine}\r\n${headerSection}\r\n\r\n${body}`;
  if (
    new TextEncoder().encode(requestText).byteLength > maximumHttpRequestBytes
  ) {
    return requestFailure(
      "LIMIT_EXCEEDED",
      `Generated request is limited to ${maximumHttpRequestBytes} bytes.`,
      "body",
    );
  }

  return {
    ok: true,
    value: {
      model: {
        version: 1,
        method,
        url: inspected.value.serialized,
        query: query.value,
        headers: headers.value,
        ...(hasBody ? { body } : {}),
      },
      finalUrl: finalUrl.href,
      requestTarget,
      requestLine,
      effectiveHeaders,
      headerSection,
      requestText,
    },
  };
}

interface CurlToken {
  value: string;
  location: { line: number; column: number };
}

function curlFailure(
  code: ToolError["code"],
  message: string,
  path: string,
  location?: { line: number; column: number },
): ToolExecutionResult<never> {
  return {
    ok: false,
    error: { code, message, path, ...(location ? { location } : {}) },
  };
}

function tokenizeCurl(source: string): ToolExecutionResult<CurlToken[]> {
  const tokens: CurlToken[] = [];
  let index = 0;
  let line = 1;
  let column = 1;

  const advance = () => {
    const character = source[index++];
    if (character === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
    return character;
  };

  while (index < source.length) {
    while (index < source.length && /\s/u.test(source[index]!)) advance();
    if (index >= source.length) break;

    const location = { line, column };
    let value = "";
    let started = false;

    while (index < source.length && !/\s/u.test(source[index]!)) {
      const character = source[index]!;

      if (character === "'") {
        started = true;
        advance();
        let closed = false;
        while (index < source.length) {
          if (source[index] === "'") {
            advance();
            closed = true;
            break;
          }
          value += advance();
        }
        if (!closed) {
          return curlFailure(
            "INVALID_INPUT",
            "Unterminated single-quoted string.",
            "source",
            location,
          );
        }
        continue;
      }

      if (character === '"') {
        started = true;
        advance();
        let closed = false;
        while (index < source.length) {
          const quoted = source[index]!;
          if (quoted === '"') {
            advance();
            closed = true;
            break;
          }
          if (quoted === "$" || quoted === "`") {
            return curlFailure(
              "UNSUPPORTED_VALUE",
              "Shell expansion is not supported.",
              "source",
              { line, column },
            );
          }
          if (quoted === "\\") {
            const escapeLocation = { line, column };
            advance();
            if (index >= source.length) {
              return curlFailure(
                "INVALID_INPUT",
                "Incomplete escape sequence.",
                "source",
                escapeLocation,
              );
            }
            const escaped = source[index]!;
            if (escaped === "\n") {
              advance();
              continue;
            }
            if (escaped !== "\\" && escaped !== '"') {
              return curlFailure(
                "UNSUPPORTED_VALUE",
                "Only quote, backslash, and line-continuation escapes are supported inside double quotes.",
                "source",
                escapeLocation,
              );
            }
            value += advance();
            continue;
          }
          value += advance();
        }
        if (!closed) {
          return curlFailure(
            "INVALID_INPUT",
            "Unterminated double-quoted string.",
            "source",
            location,
          );
        }
        continue;
      }

      if (character === "\\") {
        const escapeLocation = { line, column };
        advance();
        if (index >= source.length) {
          return curlFailure(
            "INVALID_INPUT",
            "Incomplete escape sequence.",
            "source",
            escapeLocation,
          );
        }
        if (source[index] === "\n") {
          advance();
          continue;
        }
        started = true;
        value += advance();
        continue;
      }

      if (
        character === "$" ||
        character === "`" ||
        "|;&<>()*?[]{}~".includes(character)
      ) {
        return curlFailure(
          "UNSUPPORTED_VALUE",
          "Shell operators, expansion, and glob syntax are not supported.",
          "source",
          { line, column },
        );
      }
      if (character === "#" && value === "") {
        return curlFailure(
          "UNSUPPORTED_VALUE",
          "Shell comments are not supported.",
          "source",
          { line, column },
        );
      }
      started = true;
      value += advance();
    }

    if (started) tokens.push({ value, location });
  }

  return { ok: true, value: tokens };
}

function optionValue(
  tokens: CurlToken[],
  index: number,
  option: string,
): ToolExecutionResult<{ value: string; nextIndex: number }> {
  const next = tokens[index + 1];
  if (!next) {
    return curlFailure(
      "EMPTY_INPUT",
      `${option} requires a value.`,
      "source",
      tokens[index]!.location,
    );
  }
  return { ok: true, value: { value: next.value, nextIndex: index + 1 } };
}

function parseHeader(
  value: string,
  index: number,
): ToolExecutionResult<OrderedRequestValue> {
  const separator = value.indexOf(":");
  if (separator < 0) {
    return curlFailure(
      "INVALID_INPUT",
      "Each header must contain a colon.",
      `headers.${index}`,
    );
  }
  return {
    ok: true,
    value: {
      name: value.slice(0, separator),
      value: value.slice(separator + 1).replace(/^[ \t]+/u, ""),
    },
  };
}

function shellQuote(value: string) {
  return `'${value.replaceAll("'", String.raw`'\''`)}'`;
}

export function generateCurlRequest(
  input: HttpRequestModel,
): ToolExecutionResult<CurlRequestGenerationResult> {
  const request = buildHttpRequest(input);
  if (!request.ok) return request;

  const lines = [
    "curl \\",
    `  -X ${shellQuote(request.value.model.method)} \\`,
    ...request.value.model.headers.map(
      (header) => `  -H ${shellQuote(`${header.name}: ${header.value}`)} \\`,
    ),
    ...(request.value.model.body !== undefined
      ? [`  --data-raw ${shellQuote(request.value.model.body)} \\`]
      : []),
    `  ${shellQuote(request.value.finalUrl)}`,
  ];
  return {
    ok: true,
    value: { request: request.value, curlText: lines.join("\n") },
  };
}

const fetchForbiddenHeaders = new Set([
  "accept-charset",
  "accept-encoding",
  "access-control-request-headers",
  "access-control-request-method",
  "connection",
  "content-length",
  "cookie",
  "cookie2",
  "date",
  "dnt",
  "expect",
  "host",
  "keep-alive",
  "origin",
  "permissions-policy",
  "referer",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "via",
]);
const goControlledHeaders = new Set([
  "content-length",
  "trailer",
  "transfer-encoding",
]);
const javaRestrictedHeaders = new Set([
  "connection",
  "content-length",
  "expect",
  "host",
  "upgrade",
]);

function requestCodeFailure(message: string, path: string) {
  return requestFailure("UNSUPPORTED_VALUE", message, path);
}

function duplicateHeaderIndex(headers: OrderedRequestValue[]) {
  const names = new Set<string>();
  for (const [index, header] of headers.entries()) {
    const name = header.name.toLowerCase();
    if (names.has(name)) return index;
    names.add(name);
  }
  return -1;
}

function javascriptString(value: string) {
  return JSON.stringify(value)
    .replaceAll("\u2028", String.raw`\u2028`)
    .replaceAll("\u2029", String.raw`\u2029`);
}

function pythonString(value: string) {
  let output = '"';
  for (const character of value) {
    const point = character.codePointAt(0)!;
    if (character === '"') output += String.raw`\"`;
    else if (character === "\\") output += String.raw`\\`;
    else if (character === "\b") output += String.raw`\b`;
    else if (character === "\f") output += String.raw`\f`;
    else if (character === "\n") output += String.raw`\n`;
    else if (character === "\r") output += String.raw`\r`;
    else if (character === "\t") output += String.raw`\t`;
    else if (point < 32 || point === 127)
      output += `\\x${point.toString(16).padStart(2, "0")}`;
    else if (point > 0xffff)
      output += `\\U${point.toString(16).padStart(8, "0")}`;
    else output += character;
  }
  return `${output}"`;
}

function javaString(value: string) {
  const segments: string[] = [];
  let current = '"';
  const flush = () => {
    current += '"';
    segments.push(current);
    current = '"';
  };
  for (const character of value) {
    const point = character.codePointAt(0)!;
    if (point === 0x2028 || point === 0x2029) {
      flush();
      segments.push(
        `Character.toString(0x${point.toString(16).toUpperCase()})`,
      );
    } else if (character === '"') current += String.raw`\"`;
    else if (character === "\\") current += String.raw`\\`;
    else if (character === "\b") current += String.raw`\b`;
    else if (character === "\f") current += String.raw`\f`;
    else if (character === "\n") current += String.raw`\n`;
    else if (character === "\r") current += String.raw`\r`;
    else if (character === "\t") current += String.raw`\t`;
    else if (point < 32 || point === 127)
      current += `\\u${point.toString(16).padStart(4, "0")}`;
    else current += character;
  }
  flush();
  return segments.join(" + ");
}

function validateRequestCodeTarget(
  request: HttpRequestBuildResult,
  target: RequestCodeTarget,
): ToolExecutionResult<true> {
  const headers = request.model.headers;
  if (target === "fetch" || target === "axios" || target === "python") {
    const duplicate = duplicateHeaderIndex(headers);
    if (duplicate >= 0) {
      return requestCodeFailure(
        `${target} cannot preserve repeated header names without normalization.`,
        `headers.${duplicate}.name`,
      );
    }
  }
  if (target === "fetch") {
    const method = request.model.method.toUpperCase();
    if (
      request.model.body !== undefined &&
      (method === "GET" || method === "HEAD")
    ) {
      return requestCodeFailure(
        "Fetch does not allow a body with GET or HEAD.",
        "body",
      );
    }
    if (method === "CONNECT" || method === "TRACE" || method === "TRACK") {
      return requestCodeFailure(
        `Fetch forbids the ${method} method.`,
        "method",
      );
    }
    const restricted = headers.findIndex((header) => {
      const name = header.name.toLowerCase();
      return (
        fetchForbiddenHeaders.has(name) ||
        name.startsWith("proxy-") ||
        name.startsWith("sec-")
      );
    });
    if (restricted >= 0) {
      return requestCodeFailure(
        "Fetch does not allow scripts to set this request header.",
        `headers.${restricted}.name`,
      );
    }
  }
  if (target === "go") {
    const hostIndexes = headers
      .map((header, index) =>
        header.name.toLowerCase() === "host" ? index : -1,
      )
      .filter((index) => index >= 0);
    if (hostIndexes.length > 1) {
      return requestCodeFailure(
        "Go requests can carry only one Host value.",
        `headers.${hostIndexes[1]}.name`,
      );
    }
    const controlled = headers.findIndex((header) =>
      goControlledHeaders.has(header.name.toLowerCase()),
    );
    if (controlled >= 0) {
      return requestCodeFailure(
        "Go net/http controls this transport header.",
        `headers.${controlled}.name`,
      );
    }
  }
  if (target === "java") {
    const restricted = headers.findIndex((header) =>
      javaRestrictedHeaders.has(header.name.toLowerCase()),
    );
    if (restricted >= 0) {
      return requestCodeFailure(
        "Java HttpClient restricts this request header.",
        `headers.${restricted}.name`,
      );
    }
  }
  return { ok: true, value: true };
}

function renderFetch(request: HttpRequestBuildResult) {
  const headers = request.model.headers
    .map(
      (header) =>
        `headers.append(${javascriptString(header.name)}, ${javascriptString(header.value)});`,
    )
    .join("\n");
  return [
    "const headers = new Headers();",
    headers,
    "",
    `const response = await fetch(${javascriptString(request.finalUrl)}, {`,
    `  method: ${javascriptString(request.model.method)},`,
    "  headers,",
    ...(request.model.body === undefined
      ? []
      : [`  body: ${javascriptString(request.model.body)},`]),
    "});",
    "",
    "console.log(response.status);",
  ]
    .filter((line, index, lines) => line !== "" || lines[index - 1] !== "")
    .join("\n");
}

function renderAxios(request: HttpRequestBuildResult) {
  const headers = request.model.headers
    .map(
      (header) =>
        `headers.set(${javascriptString(header.name)}, ${javascriptString(header.value)});`,
    )
    .join("\n");
  return [
    'import axios, { AxiosHeaders } from "axios";',
    "",
    "const headers = new AxiosHeaders();",
    headers,
    "",
    "const response = await axios.request({",
    `  method: ${javascriptString(request.model.method)},`,
    `  url: ${javascriptString(request.finalUrl)},`,
    "  headers,",
    ...(request.model.body === undefined
      ? []
      : [`  data: ${javascriptString(request.model.body)},`]),
    "});",
    "",
    "console.log(response.status);",
  ]
    .filter((line, index, lines) => line !== "" || lines[index - 1] !== "")
    .join("\n");
}

function renderPython(request: HttpRequestBuildResult) {
  const headers =
    request.model.headers.length === 0
      ? "{}"
      : `{\n${request.model.headers
          .map(
            (header) =>
              `    ${pythonString(header.name)}: ${pythonString(header.value)},`,
          )
          .join("\n")}\n}`;
  return [
    "import requests",
    "",
    `headers = ${headers}`,
    "",
    "response = requests.request(",
    `    method=${pythonString(request.model.method)},`,
    `    url=${pythonString(request.finalUrl)},`,
    "    headers=headers,",
    ...(request.model.body === undefined
      ? []
      : [`    data=${pythonString(request.model.body)},`]),
    ")",
    "",
    "print(response.status_code)",
  ].join("\n");
}

function renderGo(request: HttpRequestBuildResult) {
  const hasBody = request.model.body !== undefined;
  const imports = ['"fmt"', '"net/http"', ...(hasBody ? ['"strings"'] : [])];
  const headers = request.model.headers.map((header) =>
    header.name.toLowerCase() === "host"
      ? `\trequest.Host = ${javascriptString(header.value)}`
      : `\trequest.Header.Add(${javascriptString(header.name)}, ${javascriptString(header.value)})`,
  );
  return [
    "package main",
    "",
    "import (",
    ...imports.map((item) => `\t${item}`),
    ")",
    "",
    "func main() {",
    `\trequest, err := http.NewRequest(${javascriptString(request.model.method)}, ${javascriptString(request.finalUrl)}, ${
      hasBody
        ? `strings.NewReader(${javascriptString(request.model.body ?? "")})`
        : "nil"
    })`,
    "\tif err != nil {",
    "\t\tpanic(err)",
    "\t}",
    ...headers,
    "",
    "\tresponse, err := http.DefaultClient.Do(request)",
    "\tif err != nil {",
    "\t\tpanic(err)",
    "\t}",
    "\tdefer response.Body.Close()",
    "",
    "\tfmt.Println(response.Status)",
    "}",
  ].join("\n");
}

function renderJava(request: HttpRequestBuildResult) {
  const hasBody = request.model.body !== undefined;
  const headers = request.model.headers.map(
    (header) =>
      `        builder.header(${javaString(header.name)}, ${javaString(header.value)});`,
  );
  return [
    "import java.net.URI;",
    "import java.net.http.HttpClient;",
    "import java.net.http.HttpRequest;",
    "import java.net.http.HttpResponse;",
    ...(hasBody ? ["import java.nio.charset.StandardCharsets;"] : []),
    "",
    "public final class RequestExample {",
    "    public static void main(String[] args) throws Exception {",
    "        HttpRequest.Builder builder = HttpRequest.newBuilder()",
    `            .uri(URI.create(${javaString(request.finalUrl)}));`,
    ...headers,
    `        HttpRequest request = builder.method(${javaString(request.model.method)}, ${
      hasBody
        ? `HttpRequest.BodyPublishers.ofString(${javaString(
            request.model.body ?? "",
          )}, StandardCharsets.UTF_8)`
        : "HttpRequest.BodyPublishers.noBody()"
    }).build();`,
    "",
    "        HttpResponse<String> response = HttpClient.newHttpClient().send(",
    "            request,",
    "            HttpResponse.BodyHandlers.ofString()",
    "        );",
    "        System.out.println(response.statusCode());",
    "    }",
    "}",
  ].join("\n");
}

const requestCodeFiles: Record<RequestCodeTarget, string> = {
  fetch: "fetch-request.js",
  axios: "axios-request.js",
  python: "request.py",
  go: "request.go",
  java: "RequestExample.java",
};

export function generateRequestCode(
  model: HttpRequestModel,
  target: RequestCodeTarget,
): ToolExecutionResult<RequestCodeGenerationResult> {
  if (!requestCodeFiles[target]) {
    return requestCodeFailure(
      "Choose Fetch, Axios, Python, Go, or Java.",
      "target",
    );
  }
  const request = buildHttpRequest(model);
  if (!request.ok) return request;
  const compatible = validateRequestCodeTarget(request.value, target);
  if (!compatible.ok) return compatible;
  const code =
    target === "fetch"
      ? renderFetch(request.value)
      : target === "axios"
        ? renderAxios(request.value)
        : target === "python"
          ? renderPython(request.value)
          : target === "go"
            ? renderGo(request.value)
            : renderJava(request.value);
  return {
    ok: true,
    value: {
      request: request.value,
      target,
      code: `${code}\n`,
      fileName: requestCodeFiles[target],
      mimeType: "text/plain",
    },
  };
}

export function parseCurlRequest(
  input: unknown,
): ToolExecutionResult<CurlRequestConversionResult> {
  if (typeof input !== "string" || input.trim() === "") {
    return curlFailure("EMPTY_INPUT", "Enter a cURL command.", "source");
  }
  if (new TextEncoder().encode(input).byteLength > maximumHttpRequestBytes) {
    return curlFailure(
      "LIMIT_EXCEEDED",
      `cURL input is limited to ${maximumHttpRequestBytes} bytes.`,
      "source",
    );
  }

  const tokenized = tokenizeCurl(input);
  if (!tokenized.ok) return tokenized;
  const tokens = tokenized.value;
  if (tokens[0]?.value !== "curl") {
    return curlFailure(
      "INVALID_INPUT",
      "The command must start with curl.",
      "source",
      tokens[0]?.location,
    );
  }

  let method: string | undefined;
  let url: string | undefined;
  const headers: OrderedRequestValue[] = [];
  const bodyParts: string[] = [];

  for (let index = 1; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    const argument = token.value;

    if (
      argument === "-X" ||
      argument === "--request" ||
      argument.startsWith("--request=") ||
      (argument.startsWith("-X") && argument.length > 2)
    ) {
      if (method !== undefined) {
        return curlFailure(
          "UNSUPPORTED_VALUE",
          "Only one request method option is allowed.",
          "method",
          token.location,
        );
      }
      if (argument === "-X" || argument === "--request") {
        const result = optionValue(tokens, index, argument);
        if (!result.ok) return result;
        method = result.value.value;
        index = result.value.nextIndex;
      } else {
        method = argument.startsWith("--request=")
          ? argument.slice("--request=".length)
          : argument.slice(2);
      }
      continue;
    }

    if (
      argument === "-H" ||
      argument === "--header" ||
      argument.startsWith("--header=") ||
      (argument.startsWith("-H") && argument.length > 2)
    ) {
      let value: string;
      if (argument === "-H" || argument === "--header") {
        const result = optionValue(tokens, index, argument);
        if (!result.ok) return result;
        value = result.value.value;
        index = result.value.nextIndex;
      } else {
        value = argument.startsWith("--header=")
          ? argument.slice("--header=".length)
          : argument.slice(2);
      }
      const header = parseHeader(value, headers.length);
      if (!header.ok) return header;
      headers.push(header.value);
      continue;
    }

    const dataOption =
      argument === "-d" ||
      argument === "--data" ||
      argument === "--data-raw" ||
      argument.startsWith("--data=") ||
      argument.startsWith("--data-raw=") ||
      (argument.startsWith("-d") && argument.length > 2);
    if (dataOption) {
      let value: string;
      const raw =
        argument === "--data-raw" || argument.startsWith("--data-raw=");
      if (
        argument === "-d" ||
        argument === "--data" ||
        argument === "--data-raw"
      ) {
        const result = optionValue(tokens, index, argument);
        if (!result.ok) return result;
        value = result.value.value;
        index = result.value.nextIndex;
      } else if (argument.startsWith("--data-raw=")) {
        value = argument.slice("--data-raw=".length);
      } else if (argument.startsWith("--data=")) {
        value = argument.slice("--data=".length);
      } else {
        value = argument.slice(2);
      }
      if (!raw && value.startsWith("@")) {
        return curlFailure(
          "UNSUPPORTED_VALUE",
          "File-backed data is not supported. Use --data-raw for literal text.",
          `body.${bodyParts.length}`,
          token.location,
        );
      }
      bodyParts.push(value);
      continue;
    }

    if (argument.startsWith("-")) {
      return curlFailure(
        "UNSUPPORTED_VALUE",
        `Unsupported cURL option: ${argument}`,
        "source",
        token.location,
      );
    }
    if (url !== undefined) {
      return curlFailure(
        "UNSUPPORTED_VALUE",
        "Only one positional URL is supported.",
        "url",
        token.location,
      );
    }
    url = argument;
  }

  if (!url) {
    return curlFailure("EMPTY_INPUT", "Enter one positional URL.", "url");
  }
  const model: HttpRequestModel = {
    version: 1,
    method: method ?? (bodyParts.length ? "POST" : "GET"),
    url,
    query: [],
    headers,
    ...(bodyParts.length ? { body: bodyParts.join("&") } : {}),
  };
  const generated = generateCurlRequest(model);
  if (!generated.ok) return generated;
  return {
    ok: true,
    value: {
      model: generated.value.request.model,
      request: generated.value.request,
      curlText: generated.value.curlText,
    },
  };
}
