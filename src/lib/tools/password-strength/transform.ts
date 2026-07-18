import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import * as commonPackage from "@zxcvbn-ts/language-common";
import * as englishPackage from "@zxcvbn-ts/language-en";

import type { ToolExecutionResult } from "@/lib/tools/types";
import type {
  PasswordPatternKind,
  PasswordStrengthRequest,
  PasswordStrengthResult,
} from "./types";
import { passwordStrengthMaximumLength } from "./types";

const estimator = new ZxcvbnFactory({
  dictionary: {
    ...commonPackage.dictionary,
    ...englishPackage.dictionary,
  },
  graphs: commonPackage.adjacencyGraphs,
  maxLength: passwordStrengthMaximumLength,
});

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED" | "INTERNAL_ERROR",
  message: string,
): ToolExecutionResult<PasswordStrengthResult> {
  return { ok: false, error: { code, message, path: "password" } };
}

function normalizePattern(pattern: string): PasswordPatternKind {
  switch (pattern) {
    case "dictionary":
    case "spatial":
    case "repeat":
    case "sequence":
    case "regex":
    case "date":
    case "bruteforce":
    case "separator":
      return pattern;
    case "wordSequence":
      return "word-sequence";
    default:
      return "other";
  }
}

export function analyzePasswordStrength(
  request: PasswordStrengthRequest,
): ToolExecutionResult<PasswordStrengthResult> {
  if (typeof request.password !== "string") {
    return failure("INVALID_INPUT", "Password input must be text.");
  }
  if (request.password.length === 0) {
    return failure("EMPTY_INPUT", "Enter a password to analyze.");
  }
  if (request.password.length > passwordStrengthMaximumLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Password input is limited to ${passwordStrengthMaximumLength} characters.`,
    );
  }

  try {
    const result = estimator.check(request.password);
    const patternCounts = new Map<PasswordPatternKind, number>();
    for (const match of result.sequence) {
      const pattern = normalizePattern(match.pattern);
      patternCounts.set(pattern, (patternCounts.get(pattern) ?? 0) + 1);
    }

    return {
      ok: true,
      value: {
        score: result.score,
        guesses: result.guesses,
        guessesLog10: result.guessesLog10,
        entropyBits: result.guessesLog10 / Math.log10(2),
        crackTimesSeconds: {
          "online-throttled":
            result.crackTimes.onlineThrottlingXPerHour.seconds,
          "online-unthrottled":
            result.crackTimes.onlineNoThrottlingXPerSecond.seconds,
          "offline-slow":
            result.crackTimes.offlineSlowHashingXPerSecond.seconds,
          "offline-fast":
            result.crackTimes.offlineFastHashingXPerSecond.seconds,
        },
        patterns: [...patternCounts].map(([kind, count]) => ({ kind, count })),
        warningKey: result.feedback.warning,
        suggestionKeys: [...new Set(result.feedback.suggestions)],
        calculationTimeMs: result.calcTime,
      },
    };
  } catch {
    return failure(
      "INTERNAL_ERROR",
      "The local password model could not complete the analysis.",
    );
  }
}
