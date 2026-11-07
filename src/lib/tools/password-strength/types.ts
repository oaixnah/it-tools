export type PasswordStrengthScore = 0 | 1 | 2 | 3 | 4;

export const passwordStrengthMaximumLength = 256;

export type PasswordPatternKind =
  | "dictionary"
  | "spatial"
  | "repeat"
  | "sequence"
  | "word-sequence"
  | "regex"
  | "date"
  | "bruteforce"
  | "separator"
  | "other";

export type PasswordAttackScenario =
  "online-throttled" | "online-unthrottled" | "offline-slow" | "offline-fast";

export interface PasswordStrengthRequest {
  password: string;
}

export interface PasswordPatternSummary {
  kind: PasswordPatternKind;
  count: number;
}

export interface PasswordStrengthResult {
  score: PasswordStrengthScore;
  guesses: number;
  guessesLog10: number;
  entropyBits: number;
  crackTimesSeconds: Record<PasswordAttackScenario, number>;
  patterns: PasswordPatternSummary[];
  warningKey: string | null;
  suggestionKeys: string[];
  calculationTimeMs: number;
}
