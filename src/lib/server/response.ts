import { NextResponse } from "next/server";

export interface ResponseOptions {
  headers?: HeadersInit;
  retryAfterSeconds?: number;
}

function privateHeaders(headers?: HeadersInit, retryAfterSeconds?: number) {
  const result = new Headers();
  result.set("Cache-Control", "private, no-store, max-age=0");
  if (headers) {
    for (const [key, value] of new Headers(headers)) result.set(key, value);
  }
  if (retryAfterSeconds) {
    result.set("Retry-After", String(retryAfterSeconds));
  }
  return result;
}

export function jsonResponse<T>(
  body: T,
  status: number,
  headers?: HeadersInit,
) {
  return NextResponse.json(body, { status, headers });
}

export function emptyResponse(status: number, headers?: HeadersInit) {
  return new Response(null, { status, headers });
}

export function privateJsonResponse<T>(
  body: T,
  status: number,
  options: ResponseOptions = {},
) {
  return NextResponse.json(body, {
    status,
    headers: privateHeaders(options.headers, options.retryAfterSeconds),
  });
}

export function privateEmptyResponse(
  status: number,
  options: ResponseOptions = {},
) {
  return new NextResponse(null, {
    status,
    headers: privateHeaders(options?.headers, options?.retryAfterSeconds),
  });
}
