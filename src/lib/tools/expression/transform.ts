import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import { evaluateXPath } from "fontoxpath";
import jmespath from "jmespath";
import { JSONPath } from "jsonpath-plus";

import type { ToolExecutionResult } from "@/lib/tools/types";
import type { ExpressionInput, ExpressionOutput } from "./types";

function parseObject(
  text: string | undefined,
  label: string,
): Record<string, unknown> {
  if (!text?.trim()) return {};
  const value = JSON.parse(text) as unknown;
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error(`${label} must be a JSON object.`);
  return Object.fromEntries(Object.entries(value));
}

function parseXml(text: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text))
    throw new Error("DTD and entity declarations are disabled.");
  const document = new DOMParser().parseFromString(text, "application/xml");
  const error = document.getElementsByTagName("parsererror")[0];
  if (error) throw new Error(error.textContent || "Invalid XML.");
  return document;
}

function jsonOutput(
  value: unknown,
  fileName = "query-result.json",
): ExpressionOutput {
  return {
    text: `${JSON.stringify(value, null, 2)}\n`,
    fileName,
    mimeType: "application/json",
  };
}

export async function executeExpression(
  input: ExpressionInput,
): Promise<ToolExecutionResult<ExpressionOutput>> {
  try {
    if (!input.source.trim()) throw new Error("Input is empty.");
    if (!input.expression.trim()) throw new Error("Expression is empty.");
    if (input.engine === "jsonpath") {
      const value = JSON.parse(input.source) as unknown;
      return {
        ok: true,
        value: jsonOutput(
          JSONPath({
            path: input.expression,
            json: value as object,
            eval: false,
            wrap: true,
          }),
        ),
      };
    }
    if (input.engine === "jmespath") {
      const value = JSON.parse(input.source) as unknown;
      return {
        ok: true,
        value: jsonOutput(jmespath.search(value, input.expression)),
      };
    }
    if (input.engine === "jq") {
      const value = JSON.parse(input.source) as unknown;
      const { raw } = await import("jq-wasm/inline");
      const result = await raw(value as object, input.expression);
      if (result.exitCode !== 0)
        throw new Error(result.stderr || `jq exited with ${result.exitCode}.`);
      return {
        ok: true,
        value: {
          text: result.stdout,
          fileName: "jq-result.txt",
          mimeType: "text/plain",
          exitCode: result.exitCode,
        },
      };
    }
    if (input.engine === "xpath") {
      const document = parseXml(input.source);
      const namespaces = parseObject(input.namespaces, "Namespaces");
      const results = evaluateXPath(
        input.expression,
        document as unknown as Node,
        null,
        null,
        evaluateXPath.ALL_RESULTS_TYPE,
        {
          namespaceResolver: (prefix) => {
            const value = namespaces[prefix];
            return typeof value === "string" ? value : null;
          },
        },
      );
      const serializer = new XMLSerializer();
      const normalized = results.map((item) =>
        item && typeof item === "object" && "nodeType" in item
          ? serializer.serializeToString(
              item as unknown as Parameters<
                XMLSerializer["serializeToString"]
              >[0],
            )
          : item,
      );
      return { ok: true, value: jsonOutput(normalized, "xpath-result.json") };
    }

    if (
      /<xsl:(?:include|import)\b|\bdocument\s*\(|<\w*:script\b/i.test(
        input.expression,
      )
    ) {
      throw new Error(
        "External stylesheets, document(), and extension scripts are disabled.",
      );
    }
    const parameters = parseObject(input.parameters, "Parameters");
    const { XmlParser, Xslt } = await import("xslt-processor");
    const parser = new XmlParser();
    const processor = new Xslt({
      parameters: Object.entries(parameters).map(([name, value]) => ({
        name,
        value,
      })),
      fetchFunction: async () => {
        throw new Error("External XSLT resources are disabled.");
      },
    });
    const result = await processor.xsltProcess(
      parser.xmlParse(input.source),
      parser.xmlParse(input.expression),
    );
    return {
      ok: true,
      value: {
        text: `${result.replace(/\s+$/, "")}\n`,
        fileName: "xslt-result.xml",
        mimeType: "application/xml",
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_EXPRESSION",
        message: error instanceof Error ? error.message : "Expression failed.",
      },
    };
  }
}
