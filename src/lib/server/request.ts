import { utf8ByteLength } from "@/lib/shared/bytes";

const jsonContentType = "application/json";

export function hasJsonContentType(
  headers: Headers,
  mode: "exact" | "prefix" = "exact",
) {
  const value = headers.get("content-type");
  if (mode === "prefix") return value?.startsWith(jsonContentType) ?? false;
  return value?.split(";", 1)[0] === jsonContentType;
}

export function declaredContentLength(headers: Headers) {
  return Number(headers.get("content-length") ?? 0);
}

export async function readBoundedTextBody(
  request: Request,
  maximumBytes: number,
) {
  const contentLength = declaredContentLength(request.headers);
  if (
    !Number.isSafeInteger(contentLength) ||
    contentLength < 0 ||
    contentLength > maximumBytes
  ) {
    return null;
  }
  const body = await request.text();
  return utf8ByteLength(body) > maximumBytes ? null : body;
}

export async function readJsonBody(
  request: Request,
  maximumBytes: number,
): Promise<unknown | null> {
  if (!hasJsonContentType(request.headers)) return null;
  const body = await readBoundedTextBody(request, maximumBytes);
  if (body === null) return null;
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return null;
  }
}

export type BoundedBytesResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; reason: "read-failed" | "too-large" };

export async function readBoundedBytes(
  request: Request,
  maximumBytes: number,
): Promise<BoundedBytesResult> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await request.arrayBuffer());
  } catch {
    return { ok: false, reason: "read-failed" };
  }
  return bytes.byteLength > maximumBytes
    ? { ok: false, reason: "too-large" }
    : { ok: true, bytes };
}

export function readBearerToken(headers: Headers) {
  const authorization = headers.get("authorization") ?? "";
  return authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : null;
}
