const publicGetPaths = new Set([
  "/api/auth/magic-link/verify",
  "/api/auth/callback/github",
  "/api/auth/oauth2/callback/github",
  "/api/auth/error",
]);

const publicPostPaths = new Set([
  "/api/auth/sign-in/magic-link",
  "/api/auth/sign-in/social",
  "/api/auth/sign-out",
  "/api/auth/revoke-sessions",
]);

export function isPublicAuthRoute(method: string, pathname: string) {
  if (method === "GET") return publicGetPaths.has(pathname);
  if (method === "POST") return publicPostPaths.has(pathname);
  return false;
}

export function withPrivateNoStore(response: Response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
