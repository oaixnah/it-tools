import { createWorkerToolExecutor } from "../worker-tool-executor";
import type {
  PasswordStrengthRequest,
  PasswordStrengthResult,
} from "@/lib/tools/password-strength/types";

export const passwordStrengthWorkerTimeoutMs = 5_000;

export const passwordStrengthWorkerExecutor = createWorkerToolExecutor<
  PasswordStrengthRequest,
  PasswordStrengthResult
>({ worker: "password-strength" });
