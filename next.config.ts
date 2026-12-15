import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createSecurityHeaders } from "./src/lib/security/headers";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const pwaRevision =
  process.env.IT_TOOLS_APP_REVISION ??
  process.env.VERCEL_GIT_COMMIT_SHA ??
  process.env.GITHUB_SHA ??
  process.env.CF_PAGES_COMMIT_SHA ??
  randomUUID();
const securityHeaders = createSecurityHeaders({
  cspMode: process.env.IT_TOOLS_CSP_MODE,
  turnstileEnabled: Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()),
  production: process.env.NODE_ENV === "production",
});

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1"],
  typedRoutes: true,
  experimental: {
    // Next 16.5 defaults to the tsc CLI, which also checks test files.
    useTypeScriptCli: false,
  },
  env: {
    NEXT_PUBLIC_PWA_REVISION: pwaRevision,
  },
  turbopack: {
    root: projectRoot,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/serwist/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
