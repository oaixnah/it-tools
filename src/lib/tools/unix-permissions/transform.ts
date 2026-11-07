import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

import type {
  UnixPermissionBits,
  UnixPermissionClass,
  UnixPermissionsRequest,
  UnixPermissionsResult,
} from "./types";

export const maximumUnixModeLength = 16;
export const maximumUnixPermissionExpressionLength = 128;
export const maximumUnixPermissionClauseCount = 32;

const permissionMask = 0o7777;
const ownerMask = 0o4700;
const groupMask = 0o2070;
const otherMask = 0o1007;

type PermissionTarget = "u" | "g" | "o";
type PermissionOperator = "+" | "-" | "=";

interface PermissionClause {
  targets: PermissionTarget[];
  operator: PermissionOperator;
  permissions: string;
}

function failure<Output>(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<Output> {
  return { ok: false, error: { code, message, path } };
}

function classBits(mode: number, shift: number): UnixPermissionClass {
  const bits = (mode >> shift) & 0o7;
  return {
    read: (bits & 0o4) !== 0,
    write: (bits & 0o2) !== 0,
    execute: (bits & 0o1) !== 0,
  };
}

function describeMode(mode: number): UnixPermissionBits {
  return {
    owner: classBits(mode, 6),
    group: classBits(mode, 3),
    other: classBits(mode, 0),
    setuid: (mode & 0o4000) !== 0,
    setgid: (mode & 0o2000) !== 0,
    sticky: (mode & 0o1000) !== 0,
  };
}

function executeCharacter(
  execute: boolean,
  special: boolean,
  enabled: string,
  disabled: string,
): string {
  if (!special) return execute ? "x" : "-";
  return execute ? enabled : disabled;
}

function formatSymbolic(permissions: UnixPermissionBits): string {
  const formatClass = (value: UnixPermissionClass, execute: string): string =>
    `${value.read ? "r" : "-"}${value.write ? "w" : "-"}${execute}`;

  return [
    formatClass(
      permissions.owner,
      executeCharacter(permissions.owner.execute, permissions.setuid, "s", "S"),
    ),
    formatClass(
      permissions.group,
      executeCharacter(permissions.group.execute, permissions.setgid, "s", "S"),
    ),
    formatClass(
      permissions.other,
      executeCharacter(permissions.other.execute, permissions.sticky, "t", "T"),
    ),
  ].join("");
}

function result(
  mode: number,
  requestMode: UnixPermissionsRequest["mode"],
): UnixPermissionsResult {
  const octal = mode.toString(8).padStart(4, "0");
  const permissions = describeMode(mode);
  return {
    mode: requestMode,
    octal,
    symbolic: formatSymbolic(permissions),
    chmod: `chmod ${octal}`,
    permissions,
  };
}

function parseSymbolic(input: string): number | null {
  if (!/^[r-][w-][xSs-][r-][w-][xSs-][r-][w-][xTt-]$/u.test(input)) {
    return null;
  }

  let mode = 0;
  const positions = [
    { offset: 0, read: 0o400, write: 0o200, execute: 0o100 },
    { offset: 3, read: 0o040, write: 0o020, execute: 0o010 },
    { offset: 6, read: 0o004, write: 0o002, execute: 0o001 },
  ] as const;

  for (const position of positions) {
    if (input[position.offset] === "r") mode |= position.read;
    if (input[position.offset + 1] === "w") mode |= position.write;
    const execute = input[position.offset + 2]!;
    if (execute === "x" || execute === "s" || execute === "t") {
      mode |= position.execute;
    }
  }

  if (input[2] === "s" || input[2] === "S") mode |= 0o4000;
  if (input[5] === "s" || input[5] === "S") mode |= 0o2000;
  if (input[8] === "t" || input[8] === "T") mode |= 0o1000;
  return mode;
}

function parseMode(value: unknown, path: string): ToolExecutionResult<number> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a Unix permission mode.", path);
  }

  const input = value.trim();
  if (input.length > maximumUnixModeLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Permission modes cannot exceed ${maximumUnixModeLength} characters.`,
      path,
    );
  }

  if (/^[0-7]{3,4}$/u.test(input)) {
    return { ok: true, value: Number.parseInt(input, 8) };
  }

  const symbolic = parseSymbolic(input);
  if (symbolic !== null) return { ok: true, value: symbolic };

  return failure(
    "INVALID_INPUT",
    "Enter a three- or four-digit octal mode or a nine-character symbolic mode.",
    path,
  );
}

function parseTargets(value: string): PermissionTarget[] | null {
  if (value === "a") return ["u", "g", "o"];
  if (value.includes("a")) return null;

  const targets = [...value] as PermissionTarget[];
  if (
    targets.length === 0 ||
    targets.some((target) => !["u", "g", "o"].includes(target)) ||
    new Set(targets).size !== targets.length
  ) {
    return null;
  }
  return targets;
}

function parseClause(
  value: string,
  index: number,
): ToolExecutionResult<PermissionClause> {
  const match = /^([ugoa]+)([+=-])([rwxst]*)$/u.exec(value);
  if (!match) {
    return failure(
      "INVALID_EXPRESSION",
      "Use an explicit u, g, o, or a target followed by +, -, or = and rwxst permissions.",
      `expression[${index}]`,
    );
  }

  const targets = parseTargets(match[1]!);
  if (!targets) {
    return failure(
      "INVALID_EXPRESSION",
      "Permission targets cannot repeat or combine a with u, g, or o.",
      `expression[${index}]`,
    );
  }

  const operator = match[2] as PermissionOperator;
  const permissions = match[3]!;
  if (permissions === "" && operator !== "=") {
    return failure(
      "INVALID_EXPRESSION",
      "The + and - operators require at least one permission.",
      `expression[${index}]`,
    );
  }
  if (new Set(permissions).size !== permissions.length) {
    return failure(
      "INVALID_EXPRESSION",
      "Permissions cannot repeat within a clause.",
      `expression[${index}]`,
    );
  }
  if (permissions.includes("s") && !targets.some((target) => target !== "o")) {
    return failure(
      "INVALID_EXPRESSION",
      "The s permission requires the u or g target.",
      `expression[${index}]`,
    );
  }
  if (permissions.includes("t") && !targets.includes("o")) {
    return failure(
      "INVALID_EXPRESSION",
      "The t permission requires the o or a target.",
      `expression[${index}]`,
    );
  }

  return { ok: true, value: { targets, operator, permissions } };
}

function parseExpression(
  value: unknown,
): ToolExecutionResult<PermissionClause[]> {
  if (typeof value !== "string" || value.trim() === "") {
    return failure(
      "EMPTY_INPUT",
      "Enter a chmod permission expression.",
      "expression",
    );
  }

  const input = value.trim();
  if (input.length > maximumUnixPermissionExpressionLength) {
    return failure(
      "LIMIT_EXCEEDED",
      `Permission expressions cannot exceed ${maximumUnixPermissionExpressionLength} characters.`,
      "expression",
    );
  }

  const clauses = input.split(",");
  if (clauses.length > maximumUnixPermissionClauseCount) {
    return failure(
      "LIMIT_EXCEEDED",
      `Permission expressions cannot exceed ${maximumUnixPermissionClauseCount} clauses.`,
      "expression",
    );
  }

  const parsed: PermissionClause[] = [];
  for (const [index, clause] of clauses.entries()) {
    const result = parseClause(clause, index);
    if (!result.ok) return result;
    parsed.push(result.value);
  }
  return { ok: true, value: parsed };
}

function targetMask(target: PermissionTarget): number {
  if (target === "u") return ownerMask;
  if (target === "g") return groupMask;
  return otherMask;
}

function clauseBits(clause: PermissionClause): number {
  let bits = 0;
  for (const target of clause.targets) {
    const shift = target === "u" ? 6 : target === "g" ? 3 : 0;
    if (clause.permissions.includes("r")) bits |= 0o4 << shift;
    if (clause.permissions.includes("w")) bits |= 0o2 << shift;
    if (clause.permissions.includes("x")) bits |= 0o1 << shift;
    if (clause.permissions.includes("s") && target === "u") bits |= 0o4000;
    if (clause.permissions.includes("s") && target === "g") bits |= 0o2000;
    if (clause.permissions.includes("t") && target === "o") bits |= 0o1000;
  }
  return bits;
}

function applyClause(mode: number, clause: PermissionClause): number {
  const bits = clauseBits(clause);
  if (clause.operator === "+") return mode | bits;
  if (clause.operator === "-") return mode & ~bits;

  const cleared = clause.targets.reduce(
    (value, target) => value & ~targetMask(target),
    mode,
  );
  return cleared | bits;
}

export function calculateUnixPermissions(
  request: UnixPermissionsRequest,
): ToolExecutionResult<UnixPermissionsResult> {
  if (typeof request !== "object" || request === null || !("mode" in request)) {
    return failure("INVALID_INPUT", "Enter a permission request.", "mode");
  }

  if (request.mode === "convert") {
    const parsed = parseMode(request.input, "input");
    return parsed.ok
      ? { ok: true, value: result(parsed.value, request.mode) }
      : parsed;
  }

  if (request.mode === "apply") {
    const base = parseMode(request.base, "base");
    if (!base.ok) return base;
    const expression = parseExpression(request.expression);
    if (!expression.ok) return expression;
    const mode = expression.value.reduce(applyClause, base.value);
    return {
      ok: true,
      value: result(mode & permissionMask, request.mode),
    };
  }

  return failure("UNSUPPORTED_VALUE", "Choose convert or apply mode.", "mode");
}
