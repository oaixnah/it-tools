import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { analyzePasswordStrength } from "../lib/tools/password-strength/transform";
import type {
  PasswordStrengthRequest,
  PasswordStrengthResult,
} from "../lib/tools/password-strength/types";

self.onmessage = (
  event: MessageEvent<WorkerToolRequest<PasswordStrengthRequest>>,
) => {
  const response: WorkerToolResponse<PasswordStrengthResult> = {
    id: event.data.id,
    result: analyzePasswordStrength(event.data.input),
  };
  self.postMessage(response);
};

export {};
