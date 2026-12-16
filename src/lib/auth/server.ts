import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import { Pool } from "pg";

import {
  accountSessionMaximumLifetimeMs,
  type AccountAuthenticationMethod,
} from "@/lib/pro/account-session";
import type { AuthServerConfig } from "./config";
import { createGlobalSingleton } from "@/lib/server/singleton";
import { readAuthServerConfig } from "./config";
import {
  createResendAuthEmailProvider,
  type AuthEmailProvider,
} from "./email-provider";

const seconds = 1_000;

export function resolveAuthenticationMethod(
  path: string | undefined,
): AccountAuthenticationMethod | null {
  if (path === "/magic-link/verify") return "email-magic-link";
  if (path === "/callback/github" || path === "/oauth2/callback/github") {
    return "github-oauth";
  }
  if (path?.includes("passkey") && path.includes("verify")) return "passkey";
  return null;
}

export function createAuthPool(databaseUrl: string) {
  return new Pool({
    connectionString: databaseUrl,
    application_name: "it-tools-auth",
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    max: 5,
  });
}

export function createAuthRuntime(
  config: AuthServerConfig,
  dependencies: {
    pool?: Pool;
    emailProvider?: AuthEmailProvider | null;
  } = {},
) {
  const pool = dependencies.pool ?? createAuthPool(config.databaseUrl);
  const emailProvider =
    dependencies.emailProvider ??
    (config.resend ? createResendAuthEmailProvider(config.resend) : null);
  const plugins = emailProvider
    ? [
        magicLink({
          expiresIn: 5 * 60,
          storeToken: "hashed",
          sendMagicLink: async ({ email, token, url }) => {
            await emailProvider.sendMagicLink({ email, token, url });
          },
        }),
      ]
    : [];

  const auth = betterAuth({
    appName: "IT Tools",
    baseURL: config.baseUrl,
    secret: config.secret,
    database: pool,
    trustedOrigins: [...config.trustedOrigins],
    socialProviders: config.github
      ? {
          github: {
            clientId: config.github.clientId,
            clientSecret: config.github.clientSecret,
          },
        }
      : {},
    user: {
      modelName: "auth_user",
    },
    account: {
      modelName: "auth_account",
      encryptOAuthTokens: true,
      accountLinking: {
        enabled: true,
        trustedProviders: config.github ? ["github"] : [],
      },
    },
    verification: {
      modelName: "auth_verification",
    },
    session: {
      modelName: "auth_session",
      expiresIn: accountSessionMaximumLifetimeMs / seconds,
      disableSessionRefresh: true,
      freshAge: 10 * 60,
      cookieCache: { enabled: false },
      additionalFields: {
        authenticationMethod: {
          type: ["email-magic-link", "github-oauth", "passkey"],
          required: true,
          input: false,
          returned: true,
        },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            const authenticationMethod = resolveAuthenticationMethod(
              context?.path,
            );
            if (!authenticationMethod) return false;
            return { data: { ...session, authenticationMethod } };
          },
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "auth_rate_limit",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/magic-link": { window: 5 * 60, max: 3 },
        "/sign-in/social": { window: 5 * 60, max: 10 },
      },
    },
    advanced: {
      cookiePrefix: "it-tools",
      useSecureCookies: config.baseUrl.startsWith("https://"),
      database: { generateId: "uuid" },
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip", "x-real-ip", "x-forwarded-for"],
      },
    },
    plugins,
    telemetry: { enabled: false },
  });

  return { auth, pool, config };
}

type AuthRuntime = ReturnType<typeof createAuthRuntime>;

declare global {
  var itToolsAuthRuntime: AuthRuntime | undefined;
}

const authRuntimeSingleton =
  createGlobalSingleton<AuthRuntime>("itToolsAuthRuntime");

export function getAuthRuntime(): AuthRuntime | null {
  const config = readAuthServerConfig();
  if (!config || (!config.resend && !config.github)) return null;
  return authRuntimeSingleton.getOrCreate(() => createAuthRuntime(config));
}
