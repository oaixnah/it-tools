export const contentSecurityPolicyModes = [
  "report-only",
  "enforce",
  "off",
] as const;

export type ContentSecurityPolicyMode =
  (typeof contentSecurityPolicyModes)[number];

export interface SecurityHeaderOptions {
  cspMode?: string | null;
  turnstileEnabled?: boolean;
  production?: boolean;
}

export interface SecurityHeader {
  key: string;
  value: string;
}

const turnstileOrigin = "https://challenges.cloudflare.com";

const permissionsPolicy = [
  "accelerometer=()",
  "bluetooth=()",
  "camera=()",
  "clipboard-read=(self)",
  "clipboard-write=(self)",
  "fullscreen=(self)",
  "geolocation=()",
  "gyroscope=()",
  "hid=()",
  "magnetometer=()",
  "microphone=()",
  "payment=()",
  "serial=()",
  "usb=()",
].join(", ");

export function readContentSecurityPolicyMode(
  value: string | null | undefined,
): ContentSecurityPolicyMode {
  const normalized = value?.trim() ?? "";
  if (!normalized) return "report-only";
  if (
    contentSecurityPolicyModes.includes(normalized as ContentSecurityPolicyMode)
  ) {
    return normalized as ContentSecurityPolicyMode;
  }
  throw new Error(
    `IT_TOOLS_CSP_MODE must be one of: ${contentSecurityPolicyModes.join(", ")}.`,
  );
}

export function buildContentSecurityPolicy(turnstileEnabled: boolean) {
  const turnstileSource = turnstileEnabled ? ` ${turnstileOrigin}` : "";
  const frameSource = turnstileEnabled ? turnstileOrigin : "'none'";

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'${turnstileSource}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' blob: data:${turnstileSource}`,
    "worker-src 'self' blob:",
    `frame-src ${frameSource}`,
    "manifest-src 'self'",
    "media-src 'self' blob: data:",
  ].join("; ");
}

export function createSecurityHeaders({
  cspMode,
  turnstileEnabled = false,
  production = false,
}: SecurityHeaderOptions = {}): SecurityHeader[] {
  const mode = readContentSecurityPolicyMode(cspMode);
  const headers: SecurityHeader[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: permissionsPolicy },
  ];

  if (mode !== "off") {
    headers.push({
      key:
        mode === "enforce"
          ? "Content-Security-Policy"
          : "Content-Security-Policy-Report-Only",
      value: buildContentSecurityPolicy(turnstileEnabled),
    });
  }

  if (production) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000",
    });
  }

  return headers;
}
