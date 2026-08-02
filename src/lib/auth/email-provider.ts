import { createHash } from "node:crypto";

const authEmailTimeoutMs = 10_000;

export interface AuthEmailMessage {
  email: string;
  url: string;
  token: string;
}

export interface AuthEmailProvider {
  sendMagicLink(message: AuthEmailMessage): Promise<void>;
}

export function createResendAuthEmailProvider(
  config: { apiKey: string; fromEmail: string },
  fetcher: typeof fetch = fetch,
): AuthEmailProvider {
  return {
    async sendMagicLink({ email, url, token }) {
      const idempotencyKey = createHash("sha256")
        .update(`it-tools-magic-link:${token}`)
        .digest("hex");
      const response = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          from: config.fromEmail,
          to: [email],
          subject: "Sign in to IT Tools",
          text: [
            "Use this one-time link to sign in to IT Tools:",
            "",
            url,
            "",
            "This link expires in 5 minutes. If you did not request it, you can ignore this email.",
          ].join("\n"),
        }),
        signal: AbortSignal.timeout(authEmailTimeoutMs),
      });
      if (!response.ok) throw new Error("AUTH_EMAIL_DELIVERY_FAILED");
    },
  };
}
