import { maximumArchivePathBytes } from "./types";

const textEncoder = new TextEncoder();

export type ArchivePathProblem = "empty" | "limit" | "unsafe";

export function archivePathProblem(path: unknown): ArchivePathProblem | null {
  if (typeof path !== "string" || path === "") return "empty";
  if (textEncoder.encode(path).byteLength > maximumArchivePathBytes)
    return "limit";
  if (
    path.startsWith("/") ||
    /^[A-Za-z]:/.test(path) ||
    path.includes("\\") ||
    [...path].some((character) => {
      const point = character.codePointAt(0)!;
      return point <= 0x1f || point === 0x7f;
    })
  )
    return "unsafe";
  const segments = path.split("/");
  return segments.some(
    (segment) => segment === "" || segment === "." || segment === "..",
  )
    ? "unsafe"
    : null;
}

export function canonicalArchivePath(path: string) {
  return path.normalize("NFC");
}
