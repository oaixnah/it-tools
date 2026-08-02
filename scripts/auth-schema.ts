import { createAuthRuntime } from "../src/lib/auth/server";
import { readAuthServerConfig } from "../src/lib/auth/config";

const config = readAuthServerConfig();

if (!config) {
  throw new Error("Valid authentication schema environment is required.");
}

export const auth = createAuthRuntime(config, { emailProvider: null }).auth;
