import { createWorkerToolExecutor } from "../worker-tool-executor";
import type {
  PasswordStrengthRequest,
  PasswordStrengthResult,
} from "@/lib/tools/password-strength/types";

export const passwordStrengthWorkerTimeoutMs = 5_000;

export const passwordStrengthWorkerExecutor = createWorkerToolExecutor<
  PasswordStrengthRequest,
  PasswordStrengthResult
>({
  workerUrl: "/workers/password-strength.worker.js",
  timeoutMs: passwordStrengthWorkerTimeoutMs,
  label: "Password strength analysis",
});
