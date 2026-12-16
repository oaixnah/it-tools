import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { analyzePasswordStrength } from "../lib/tools/password-strength/transform";
import type { PasswordStrengthRequest } from "../lib/tools/password-strength/types";

registerWorkerHandler(
  "password-strength",
  ({ input }: WorkerToolRequest<PasswordStrengthRequest>, { postResponse }) => {
    postResponse(analyzePasswordStrength(input));
  },
);

export {};
