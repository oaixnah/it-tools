import figlet from "figlet";
import slantFont from "figlet/importable-fonts/Slant.js";
import smallFont from "figlet/importable-fonts/Small.js";
import standardFont from "figlet/importable-fonts/Standard.js";
import { validateTextInput } from "@/lib/tools/text/transform";
import type { ToolExecutionResult } from "@/lib/tools/types";
import type { TextGeneratorRequest, TextGeneratorResponse } from "./types";

figlet.parseFont("Standard", standardFont);
figlet.parseFont("Small", smallFont);
figlet.parseFont("Slant", slantFont);

const loremWords = [
  "lorem",
  "ipsum",
  "dolor",
  "sit",
  "amet",
  "consectetur",
  "adipiscing",
  "elit",
  "sed",
  "do",
  "eiusmod",
  "tempor",
  "incididunt",
  "ut",
  "labore",
  "et",
  "dolore",
  "magna",
  "aliqua",
  "enim",
  "ad",
  "minim",
  "veniam",
  "quis",
  "nostrud",
  "exercitation",
  "ullamco",
  "laboris",
  "nisi",
  "aliquip",
  "ex",
  "ea",
  "commodo",
  "consequat",
  "duis",
  "aute",
  "irure",
  "reprehenderit",
  "voluptate",
  "velit",
  "esse",
  "cillum",
  "eu",
  "fugiat",
  "nulla",
  "pariatur",
];

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
) {
  return { ok: false, error: { code, message } } as const;
}

function hashSeed(seed: string) {
  let value = 2166136261;
  for (const character of seed) {
    value ^= character.codePointAt(0) ?? 0;
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function createRandom(seed: string) {
  let state = hashSeed(seed || "it-tools");
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function sentence(random: () => number, minimum = 6, maximum = 14) {
  const count = minimum + Math.floor(random() * (maximum - minimum + 1));
  const words = Array.from(
    { length: count },
    () => loremWords[Math.floor(random() * loremWords.length)] ?? "lorem",
  );
  const value = words.join(" ");
  return `${value[0]?.toUpperCase() ?? ""}${value.slice(1)}.`;
}

function generateLorem(
  request: Extract<TextGeneratorRequest, { kind: "lorem" }>,
) {
  const limits = { words: 1000, sentences: 100, paragraphs: 20 } as const;
  if (!Number.isInteger(request.count) || request.count < 1)
    return failure("INVALID_INPUT", "Count must be a positive integer.");
  if (request.count > limits[request.unit])
    return failure(
      "LIMIT_EXCEEDED",
      `Count cannot exceed ${limits[request.unit]}.`,
    );

  const random = createRandom(request.seed);
  let text: string;
  if (request.unit === "words") {
    text = Array.from(
      { length: request.count },
      () => loremWords[Math.floor(random() * loremWords.length)] ?? "lorem",
    ).join(" ");
  } else if (request.unit === "sentences") {
    text = Array.from({ length: request.count }, () => sentence(random)).join(
      " ",
    );
  } else {
    text = Array.from({ length: request.count }, () => {
      const count = 3 + Math.floor(random() * 4);
      return Array.from({ length: count }, () => sentence(random)).join(" ");
    }).join("\n\n");
  }
  if (request.classicStart) {
    const classic = "Lorem ipsum dolor sit amet";
    if (request.unit === "words") {
      text = `${classic} ${text}`
        .split(/\s+/u)
        .slice(0, request.count)
        .join(" ");
    } else {
      const classicSentence = `${classic}, consectetur adipiscing elit.`;
      if (request.unit === "sentences") {
        const sentences = text.match(/[^.]+\./gu) ?? [];
        text = [classicSentence, ...sentences.slice(1)].join(" ");
      } else {
        const [, ...paragraphs] = text.split("\n\n");
        const firstParagraph = text.split("\n\n")[0] ?? "";
        const firstSentences = firstParagraph.match(/[^.]+\./gu) ?? [];
        text = [
          [classicSentence, ...firstSentences.slice(1)].join(" "),
          ...paragraphs,
        ].join("\n\n");
      }
    }
  }
  return { ok: true, value: text } as const;
}

function slugify(request: Extract<TextGeneratorRequest, { kind: "slug" }>) {
  const valid = validateTextInput(request.text);
  if (!valid.ok) return valid;
  if (!request.text.trim()) return failure("EMPTY_INPUT", "Text is required.");
  if (
    !Number.isInteger(request.maxLength) ||
    request.maxLength < 1 ||
    request.maxLength > 200
  )
    return failure(
      "INVALID_INPUT",
      "Maximum length must be between 1 and 200.",
    );

  let value = request.asciiOnly
    ? request.text
        .normalize("NFKD")
        .replace(/\p{Mark}+/gu, "")
        .replace(/[^A-Za-z0-9]+/gu, request.separator)
    : request.text
        .normalize("NFC")
        .replace(/[^\p{Letter}\p{Number}]+/gu, request.separator);
  if (request.lowercase) value = value.toLocaleLowerCase();
  value = value
    .replace(
      new RegExp(`${request.separator === "-" ? "-" : "_"}+`, "gu"),
      request.separator,
    )
    .replace(
      new RegExp(`^${request.separator}|${request.separator}$`, "gu"),
      "",
    )
    .slice(0, request.maxLength)
    .replace(new RegExp(`${request.separator}$`, "u"), "");
  if (!value)
    return failure(
      "INVALID_INPUT",
      "The selected character policy produced an empty slug.",
    );
  return { ok: true, value } as const;
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\n", "&#10;");
}

function jetbrainsTemplate(source: string) {
  const variables = new Map<string, string>();
  const converted = source.replace(
    /\$\{(\d+):([^}]+)\}|\$(\d+)/gu,
    (_match, detailed, fallback, short) => {
      const index = detailed ?? short;
      if (index === "0") return "$END$";
      const name = `P${index}`;
      if (!variables.has(name) || fallback) variables.set(name, fallback ?? "");
      return `$P${index}$`;
    },
  );
  return { converted, variables };
}

function generateSnippet(
  request: Extract<TextGeneratorRequest, { kind: "snippet" }>,
) {
  const valid = validateTextInput(request.source);
  if (!valid.ok) return valid;
  if (!request.name.trim() || !request.prefix.trim() || !request.source)
    return failure("EMPTY_INPUT", "Name, trigger, and source are required.");
  const safeName =
    request.name.trim().replace(/[^\p{Letter}\p{Number}._-]+/gu, "-") ||
    "snippet";
  if (request.target === "vscode") {
    const value = {
      [request.name.trim()]: {
        prefix: request.prefix.trim(),
        ...(request.scope.trim() ? { scope: request.scope.trim() } : {}),
        body: request.source.split(/\r?\n/u),
        description: request.description.trim(),
      },
    };
    return {
      ok: true,
      value: {
        text: JSON.stringify(value, null, 2),
        fileName: `${safeName}.code-snippets`,
        mimeType: "application/json",
      },
    } as const;
  }
  if (request.target === "sublime") {
    const content = request.source.replaceAll("]]>", "]]]]><![CDATA[>");
    return {
      ok: true,
      value: {
        text: `<snippet>\n  <content><![CDATA[${content}]]></content>\n  <tabTrigger>${escapeXml(request.prefix.trim())}</tabTrigger>\n  <description>${escapeXml(request.description.trim())}</description>\n  ${request.scope.trim() ? `<scope>${escapeXml(request.scope.trim())}</scope>\n  ` : ""}</snippet>\n`,
        fileName: `${safeName}.sublime-snippet`,
        mimeType: "application/xml",
      },
    } as const;
  }
  const { converted, variables } = jetbrainsTemplate(request.source);
  const variableXml = Array.from(
    variables,
    ([name, fallback]) =>
      `    <variable name="${name}" expression="" defaultValue="${escapeXml(fallback)}" alwaysStopAt="true" />`,
  ).join("\n");
  return {
    ok: true,
    value: {
      text: `<templateSet group="IT Tools">\n  <template name="${escapeXml(request.prefix.trim())}" value="${escapeXml(converted)}" description="${escapeXml(request.description.trim())}" toReformat="false" toShortenFQNames="true">\n${variableXml}${variableXml ? "\n" : ""}    <context>\n      <option name="OTHER" value="true" />\n    </context>\n  </template>\n</templateSet>\n`,
      fileName: `${safeName}.xml`,
      mimeType: "application/xml",
    },
  } as const;
}

export function executeTextGenerator(
  request: TextGeneratorRequest,
): ToolExecutionResult<TextGeneratorResponse> {
  try {
    if (request.kind === "slug") {
      const result = slugify(request);
      if (!result.ok) return result;
      return {
        ok: true,
        value: {
          kind: request.kind,
          text: result.value,
          fileName: "slug.txt",
          mimeType: "text/plain",
          warnings: [],
        },
      };
    }
    if (request.kind === "lorem") {
      const result = generateLorem(request);
      if (!result.ok) return result;
      return {
        ok: true,
        value: {
          kind: request.kind,
          text: result.value,
          fileName: "lorem-ipsum.txt",
          mimeType: "text/plain",
          warnings: [],
        },
      };
    }
    if (request.kind === "ascii-art") {
      if (!request.text) return failure("EMPTY_INPUT", "Text is required.");
      if (
        !/^[\x20-\x7E]+$/u.test(request.text) ||
        Array.from(request.text).length > 32
      )
        return failure(
          "INVALID_INPUT",
          "ASCII Art accepts 1 to 32 printable ASCII characters.",
        );
      if (
        !Number.isInteger(request.width) ||
        request.width < 40 ||
        request.width > 200
      )
        return failure("INVALID_INPUT", "Width must be between 40 and 200.");
      const text = figlet.textSync(request.text, {
        font: request.font,
        width: request.width,
      });
      return {
        ok: true,
        value: {
          kind: request.kind,
          text,
          fileName: "ascii-art.txt",
          mimeType: "text/plain",
          warnings: [],
        },
      };
    }
    const result = generateSnippet(request);
    if (!result.ok) return result;
    return {
      ok: true,
      value: { kind: request.kind, ...result.value, warnings: [] },
    };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: error instanceof Error ? error.message : "Generation failed.",
      },
    };
  }
}
