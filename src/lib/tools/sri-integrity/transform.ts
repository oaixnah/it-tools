import type { ToolExecutionResult } from "@/lib/tools/types";
import {
  encodeBase64,
  hashFileByteLimit,
  hashTextByteLimit,
} from "@/lib/tools/hash-hmac/transform";
import {
  sriAlgorithms,
  type SriAlgorithm,
  type SriCryptoDependencies,
  type SriDigest,
  type SriRequest,
  type SriResult,
} from "./types";

const webCryptoAlgorithms: Record<SriAlgorithm, string> = {
  sha256: "SHA-256",
  sha384: "SHA-384",
  sha512: "SHA-512",
};

function failure(
  code: "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
  path: string,
): ToolExecutionResult<SriResult> {
  return { ok: false, error: { code, message, path } };
}

function isSriAlgorithm(value: unknown): value is SriAlgorithm {
  return (
    typeof value === "string" && sriAlgorithms.includes(value as SriAlgorithm)
  );
}

function inputBytes(
  request: SriRequest,
): ToolExecutionResult<Uint8Array<ArrayBuffer>> {
  if (request.input.kind === "text") {
    const bytes = new TextEncoder().encode(request.input.text);
    return bytes.byteLength > hashTextByteLimit
      ? {
          ok: false,
          error: {
            code: "LIMIT_EXCEEDED",
            message: "Text input is limited to 5 MiB.",
            path: "input",
          },
        }
      : { ok: true, value: bytes };
  }
  if (!(request.input.bytes instanceof Uint8Array)) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "File bytes are invalid.",
        path: "input",
      },
    };
  }
  return request.input.bytes.byteLength > hashFileByteLimit
    ? {
        ok: false,
        error: {
          code: "LIMIT_EXCEEDED",
          message: "File input is limited to 50 MiB.",
          path: "input",
        },
      }
    : { ok: true, value: request.input.bytes };
}

async function calculateDigest(
  algorithm: SriAlgorithm,
  bytes: Uint8Array<ArrayBuffer>,
  subtle: SubtleCrypto,
): Promise<SriDigest> {
  const digest = encodeBase64(
    new Uint8Array(await subtle.digest(webCryptoAlgorithms[algorithm], bytes)),
  );
  return { algorithm, digest, metadata: `${algorithm}-${digest}` };
}

function resultBase(request: SriRequest, bytes: Uint8Array<ArrayBuffer>) {
  return {
    byteLength: bytes.byteLength,
    fileName:
      request.input.kind === "file" ? request.input.fileName : undefined,
    downloadName: "sri-integrity.txt",
  };
}

interface ParsedMetadata {
  algorithm: SriAlgorithm;
  value: string;
}

function parseMetadata(metadata: string) {
  const parsed: ParsedMetadata[] = [];
  let ignoredTokenCount = 0;
  for (const token of metadata.trim().split(/[\t\n\f\r ]+/u)) {
    const expression = token.split("?", 1)[0] ?? "";
    const separator = expression.indexOf("-");
    const algorithmToken = (
      separator < 0 ? expression : expression.slice(0, separator)
    ).toLowerCase();
    if (!isSriAlgorithm(algorithmToken)) {
      ignoredTokenCount += 1;
      continue;
    }
    parsed.push({
      algorithm: algorithmToken,
      value: separator < 0 ? "" : expression.slice(separator + 1),
    });
  }
  return { parsed, ignoredTokenCount };
}

export async function executeSriRequest(
  request: SriRequest,
  dependencies: SriCryptoDependencies = {},
): Promise<ToolExecutionResult<SriResult>> {
  const input = inputBytes(request);
  if (!input.ok) return input;

  const subtle =
    dependencies.subtle === undefined
      ? globalThis.crypto?.subtle
      : dependencies.subtle;
  if (!subtle) {
    return failure(
      "INTERNAL_ERROR",
      "Browser Web Crypto is unavailable.",
      "crypto",
    );
  }

  try {
    if (request.mode === "generate") {
      if (!Array.isArray(request.algorithms)) {
        return failure(
          "INVALID_INPUT",
          "At least one SRI algorithm is required.",
          "algorithms",
        );
      }
      const requested = new Set(request.algorithms);
      if (
        request.algorithms.some((algorithm) => !isSriAlgorithm(algorithm)) ||
        requested.size === 0
      ) {
        return failure(
          "INVALID_INPUT",
          "At least one valid SRI algorithm is required.",
          "algorithms",
        );
      }
      const algorithms = sriAlgorithms.filter((algorithm) =>
        requested.has(algorithm),
      );
      const digests = await Promise.all(
        algorithms.map((algorithm) =>
          calculateDigest(algorithm, input.value, subtle),
        ),
      );
      return {
        ok: true,
        value: {
          mode: request.mode,
          digests,
          text: digests.map((digest) => digest.metadata).join(" "),
          ...resultBase(request, input.value),
        },
      };
    }

    if (request.mode !== "verify" || !request.metadata.trim()) {
      return failure(
        "INVALID_INPUT",
        "SRI metadata is required for verification.",
        "metadata",
      );
    }

    const { parsed, ignoredTokenCount } = parseMetadata(request.metadata);
    if (parsed.length === 0) {
      return {
        ok: true,
        value: {
          mode: request.mode,
          digests: [],
          text: "",
          verification: {
            status: "unverifiable",
            candidateCount: 0,
            ignoredTokenCount,
          },
          ...resultBase(request, input.value),
        },
      };
    }

    const strongestAlgorithm = [...parsed].sort(
      (left, right) =>
        sriAlgorithms.indexOf(right.algorithm) -
        sriAlgorithms.indexOf(left.algorithm),
    )[0]!.algorithm;
    const candidates = parsed.filter(
      (candidate) => candidate.algorithm === strongestAlgorithm,
    );
    const digest = await calculateDigest(
      strongestAlgorithm,
      input.value,
      subtle,
    );
    return {
      ok: true,
      value: {
        mode: request.mode,
        digests: [digest],
        text: digest.metadata,
        verification: {
          status: candidates.some(
            (candidate) => candidate.value === digest.digest,
          )
            ? "matched"
            : "mismatched",
          strongestAlgorithm,
          candidateCount: candidates.length,
          ignoredTokenCount,
        },
        ...resultBase(request, input.value),
      },
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "The browser could not calculate the SRI digest.",
      "crypto",
    );
  }
}
