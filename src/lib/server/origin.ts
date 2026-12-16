export interface TrustedOriginOptions {
  origin: string;
  requireOrigin?: boolean;
  allowMissingFetchSite?: boolean;
}

export function hasTrustedOrigin(
  request: Request,
  policy: string | TrustedOriginOptions,
) {
  const options = typeof policy === "string" ? { origin: policy } : policy;
  const origin = request.headers.get("origin");
  if (!origin) {
    if (options.requireOrigin !== false) return false;
  } else if (origin !== options.origin) {
    return false;
  }
  const fetchSite = request.headers.get("sec-fetch-site");
  if (!fetchSite) return options.allowMissingFetchSite !== false;
  return fetchSite === "same-origin";
}
