export interface CacheRequestDescriptor {
  method: string;
  sameOrigin: boolean;
  pathname: string;
  hasAuthorization?: boolean;
}

export function isCacheableAppRequest({
  method,
  sameOrigin,
  pathname,
  hasAuthorization = false,
}: CacheRequestDescriptor) {
  return (
    method === "GET" &&
    sameOrigin &&
    !hasAuthorization &&
    !pathname.startsWith("/api/") &&
    pathname !== "/api"
  );
}

export function isStaticAppAsset(pathname: string) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/workers/") ||
    pathname.endsWith(".webmanifest")
  );
}
