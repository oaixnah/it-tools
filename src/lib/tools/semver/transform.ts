import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

import type {
  ParsedSemVer,
  SemVerComparison,
  SemVerRequest,
  SemVerResult,
} from "./types";

export const maximumSemVerInputLength = 256;
export const maximumSemVerRangeLength = 512;
export const maximumSemVerRangeAlternatives = 16;
export const maximumSemVerComparators = 64;

const strictVersionPattern =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/u;
const partialVersionPattern =
  /^([0-9]+|[xX*])(?:\.([0-9]+|[xX*]))?(?:\.([0-9]+|[xX*]))?$/u;

interface InternalSemVer {
  public: ParsedSemVer;
  major: bigint;
  minor: bigint;
  patch: bigint;
}

interface PartialSemVer {
  full: InternalSemVer | null;
  major: string | null;
  minor: string | null;
  patch: string | null;
  precision: 0 | 1 | 2 | 3;
}

type ComparatorOperator = "<" | "<=" | "=" | ">=" | ">";

interface Comparator {
  operator: ComparatorOperator;
  version: InternalSemVer;
}

type ComparatorSet = Comparator[];

function failure<Output>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function isNumericIdentifier(value: string) {
  return /^\d+$/u.test(value);
}

function validatePrerelease(identifiers: string[]) {
  return identifiers.every(
    (identifier) =>
      !isNumericIdentifier(identifier) ||
      identifier === "0" ||
      !identifier.startsWith("0"),
  );
}

function parseVersion(
  value: unknown,
  path: string,
): ToolExecutionResult<InternalSemVer> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a semantic version.", path);
  }

  const version = value;
  if (version.length > maximumSemVerInputLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Semantic versions cannot exceed ${maximumSemVerInputLength} characters.`,
      path,
    );
  }

  const match = strictVersionPattern.exec(version);
  if (!match) {
    return failure(
      "INVALID_INPUT",
      "Enter a strict SemVer 2.0 version with major, minor, and patch.",
      path,
    );
  }

  const prerelease = match[4]?.split(".") ?? [];
  if (!validatePrerelease(prerelease)) {
    return failure(
      "INVALID_INPUT",
      "Numeric prerelease identifiers cannot contain leading zeroes.",
      path,
    );
  }

  const parsed: ParsedSemVer = {
    version,
    major: match[1]!,
    minor: match[2]!,
    patch: match[3]!,
    prerelease,
    build: match[5]?.split(".") ?? [],
  };
  return {
    ok: true,
    value: {
      public: parsed,
      major: BigInt(parsed.major),
      minor: BigInt(parsed.minor),
      patch: BigInt(parsed.patch),
    },
  };
}

function compareIdentifiers(left: string, right: string): SemVerComparison {
  const leftNumeric = isNumericIdentifier(left);
  const rightNumeric = isNumericIdentifier(right);
  if (leftNumeric && rightNumeric) {
    const leftNumber = BigInt(left);
    const rightNumber = BigInt(right);
    return leftNumber < rightNumber ? -1 : leftNumber > rightNumber ? 1 : 0;
  }
  if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1;
  return left < right ? -1 : left > right ? 1 : 0;
}

function compareVersions(
  left: InternalSemVer,
  right: InternalSemVer,
): SemVerComparison {
  for (const key of ["major", "minor", "patch"] as const) {
    if (left[key] < right[key]) return -1;
    if (left[key] > right[key]) return 1;
  }

  const leftPre = left.public.prerelease;
  const rightPre = right.public.prerelease;
  if (leftPre.length === 0 || rightPre.length === 0) {
    if (leftPre.length === rightPre.length) return 0;
    return leftPre.length === 0 ? 1 : -1;
  }

  const length = Math.max(leftPre.length, rightPre.length);
  for (let index = 0; index < length; index += 1) {
    const leftIdentifier = leftPre[index];
    const rightIdentifier = rightPre[index];
    if (leftIdentifier === undefined) return -1;
    if (rightIdentifier === undefined) return 1;
    const comparison = compareIdentifiers(leftIdentifier, rightIdentifier);
    if (comparison !== 0) return comparison;
  }
  return 0;
}

function isWildcard(value: string | undefined) {
  return value === "*" || value === "x" || value === "X";
}

function validPartialNumber(value: string | undefined) {
  return (
    value === undefined ||
    isWildcard(value) ||
    value === "0" ||
    !value.startsWith("0")
  );
}

function parsePartialVersion(value: string): PartialSemVer | null {
  const strict = parseVersion(value, "range");
  if (strict.ok) {
    return {
      full: strict.value,
      major: strict.value.public.major,
      minor: strict.value.public.minor,
      patch: strict.value.public.patch,
      precision: 3,
    };
  }

  const match = partialVersionPattern.exec(value);
  if (!match) return null;
  const components = [match[1], match[2], match[3]];
  if (!components.every(validPartialNumber)) return null;

  const firstWildcard = components.findIndex((component) =>
    isWildcard(component),
  );
  if (
    firstWildcard >= 0 &&
    components
      .slice(firstWildcard)
      .some((component) => component !== undefined && !isWildcard(component))
  ) {
    return null;
  }

  const precision = (
    firstWildcard >= 0
      ? firstWildcard
      : match[3] !== undefined
        ? 3
        : match[2] !== undefined
          ? 2
          : 1
  ) as 0 | 1 | 2 | 3;
  return {
    full: null,
    major: precision >= 1 ? match[1]! : null,
    minor: precision >= 2 ? match[2]! : null,
    patch: precision >= 3 ? match[3]! : null,
    precision,
  };
}

function createVersion(
  major: string | bigint,
  minor: string | bigint,
  patch: string | bigint,
): InternalSemVer {
  const majorText = String(major);
  const minorText = String(minor);
  const patchText = String(patch);
  return {
    public: {
      version: `${majorText}.${minorText}.${patchText}`,
      major: majorText,
      minor: minorText,
      patch: patchText,
      prerelease: [],
      build: [],
    },
    major: BigInt(majorText),
    minor: BigInt(minorText),
    patch: BigInt(patchText),
  };
}

function minimumVersion(partial: PartialSemVer): InternalSemVer | null {
  if (partial.precision === 0) return null;
  if (partial.full) return partial.full;
  return createVersion(
    partial.major!,
    partial.minor ?? "0",
    partial.patch ?? "0",
  );
}

function upperBoundary(partial: PartialSemVer): InternalSemVer | null {
  if (partial.precision === 0 || partial.precision === 3) return null;
  if (partial.precision === 1) {
    return createVersion(BigInt(partial.major!) + 1n, 0n, 0n);
  }
  return createVersion(partial.major!, BigInt(partial.minor!) + 1n, 0n);
}

function comparator(
  operator: ComparatorOperator,
  version: InternalSemVer,
): Comparator {
  return { operator, version };
}

function exactOrWildcard(partial: PartialSemVer): ComparatorSet {
  const minimum = minimumVersion(partial);
  if (!minimum) return [];
  if (partial.precision === 3) return [comparator("=", minimum)];
  const upper = upperBoundary(partial)!;
  return [comparator(">=", minimum), comparator("<", upper)];
}

function caretUpper(partial: PartialSemVer): InternalSemVer | null {
  const minimum = minimumVersion(partial);
  if (!minimum) return null;
  if (minimum.major > 0n) {
    return createVersion(minimum.major + 1n, 0n, 0n);
  }
  if (partial.precision === 1) return createVersion(1n, 0n, 0n);
  if (minimum.minor > 0n || partial.precision === 2) {
    return createVersion(0n, minimum.minor + 1n, 0n);
  }
  return createVersion(0n, 0n, minimum.patch + 1n);
}

function tildeUpper(partial: PartialSemVer): InternalSemVer | null {
  const minimum = minimumVersion(partial);
  if (!minimum) return null;
  return partial.precision === 1
    ? createVersion(minimum.major + 1n, 0n, 0n)
    : createVersion(minimum.major, minimum.minor + 1n, 0n);
}

function parsePrefixedRange(
  prefix: "^" | "~",
  value: string,
): ComparatorSet | null {
  const partial = parsePartialVersion(value);
  if (!partial || partial.precision === 0) return null;
  const minimum = minimumVersion(partial)!;
  const upper = prefix === "^" ? caretUpper(partial) : tildeUpper(partial);
  return upper ? [comparator(">=", minimum), comparator("<", upper)] : null;
}

function parseComparatorToken(token: string): ComparatorSet | null {
  if (token.startsWith("^") || token.startsWith("~")) {
    return parsePrefixedRange(token[0] as "^" | "~", token.slice(1));
  }

  const match = /^(<=|>=|<|>|=)?(.+)$/u.exec(token);
  if (!match) return null;
  const operator = match[1] as ComparatorOperator | undefined;
  const partial = parsePartialVersion(match[2]!);
  if (!partial) return null;
  if (!operator || operator === "=") return exactOrWildcard(partial);

  const minimum = minimumVersion(partial);
  if (!minimum) return null;
  if (operator === ">=" || operator === "<") {
    return [comparator(operator, minimum)];
  }
  if (operator === ">") {
    const upper = upperBoundary(partial);
    return [comparator(upper ? ">=" : ">", upper ?? minimum)];
  }
  const upper = upperBoundary(partial);
  return [comparator(upper ? "<" : "<=", upper ?? minimum)];
}

function parseHyphenRange(left: string, right: string): ComparatorSet | null {
  const leftPartial = parsePartialVersion(left);
  const rightPartial = parsePartialVersion(right);
  if (!leftPartial || !rightPartial) return null;

  const comparators: ComparatorSet = [];
  const lower = minimumVersion(leftPartial);
  if (lower) comparators.push(comparator(">=", lower));

  const upper =
    rightPartial.precision === 3
      ? minimumVersion(rightPartial)
      : upperBoundary(rightPartial);
  if (upper) {
    comparators.push(
      comparator(rightPartial.precision === 3 ? "<=" : "<", upper),
    );
  }
  return comparators;
}

function parseAlternative(value: string): ComparatorSet | null {
  const hyphen = /^(\S+)\s+-\s+(\S+)$/u.exec(value);
  if (hyphen) return parseHyphenRange(hyphen[1]!, hyphen[2]!);

  const tokens = value.split(/\s+/u);
  const comparators: ComparatorSet = [];
  for (const token of tokens) {
    const parsed = parseComparatorToken(token);
    if (!parsed) return null;
    comparators.push(...parsed);
    if (comparators.length > maximumSemVerComparators) return null;
  }
  return comparators;
}

function parseRange(value: unknown): ToolExecutionResult<ComparatorSet[]> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a semantic version range.", "range");
  }

  const range = value.trim();
  if (range.length > maximumSemVerRangeLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Semantic version ranges cannot exceed ${maximumSemVerRangeLength} characters.`,
      "range",
    );
  }

  const alternatives = range
    .split("||")
    .map((alternative) => alternative.trim());
  if (
    alternatives.length > maximumSemVerRangeAlternatives ||
    alternatives.some((alternative) => alternative === "")
  ) {
    return failure(
      alternatives.length > maximumSemVerRangeAlternatives
        ? "LIMIT_EXCEEDED"
        : "INVALID_EXPRESSION",
      alternatives.length > maximumSemVerRangeAlternatives
        ? `Semantic version ranges cannot exceed ${maximumSemVerRangeAlternatives} alternatives.`
        : "Range alternatives cannot be empty.",
      "range",
    );
  }

  const parsed: ComparatorSet[] = [];
  for (const alternative of alternatives) {
    const comparatorSet = parseAlternative(alternative);
    if (!comparatorSet) {
      return failure(
        "INVALID_EXPRESSION",
        "Use strict comparators, whitespace AND, ||, hyphen ranges, ~, ^, partial versions, or x/X/* wildcards.",
        "range",
      );
    }
    parsed.push(comparatorSet);
  }
  return { ok: true, value: parsed };
}

function satisfiesComparator(version: InternalSemVer, value: Comparator) {
  const comparison = compareVersions(version, value.version);
  switch (value.operator) {
    case "<":
      return comparison < 0;
    case "<=":
      return comparison <= 0;
    case "=":
      return comparison === 0;
    case ">=":
      return comparison >= 0;
    case ">":
      return comparison > 0;
  }
}

function sameCore(left: InternalSemVer, right: InternalSemVer) {
  return (
    left.major === right.major &&
    left.minor === right.minor &&
    left.patch === right.patch
  );
}

function satisfiesSet(version: InternalSemVer, values: ComparatorSet) {
  if (!values.every((value) => satisfiesComparator(version, value))) {
    return false;
  }
  if (version.public.prerelease.length === 0) return true;
  return values.some(
    (value) =>
      value.version.public.prerelease.length > 0 &&
      sameCore(version, value.version),
  );
}

export function evaluateSemVer(
  request: SemVerRequest,
): ToolExecutionResult<SemVerResult> {
  if (typeof request !== "object" || request === null || !("mode" in request)) {
    return failure("INVALID_INPUT", "Enter a SemVer request.", "mode");
  }

  if (request.mode === "compare") {
    const left = parseVersion(request.left, "left");
    if (!left.ok) return left;
    const right = parseVersion(request.right, "right");
    if (!right.ok) return right;
    const comparison = compareVersions(left.value, right.value);
    return {
      ok: true,
      value: {
        mode: "compare",
        left: left.value.public,
        right: right.value.public,
        comparison,
        relation:
          comparison < 0 ? "less" : comparison > 0 ? "greater" : "equal",
      },
    };
  }

  if (request.mode === "range") {
    const version = parseVersion(request.version, "version");
    if (!version.ok) return version;
    const range = parseRange(request.range);
    if (!range.ok) return range;
    const matchedAlternative = range.value.findIndex((alternative) =>
      satisfiesSet(version.value, alternative),
    );
    return {
      ok: true,
      value: {
        mode: "range",
        version: version.value.public,
        range: request.range.trim(),
        satisfies: matchedAlternative >= 0,
        matchedAlternative: matchedAlternative >= 0 ? matchedAlternative : null,
      },
    };
  }

  return failure("UNSUPPORTED_VALUE", "Choose compare or range mode.", "mode");
}
