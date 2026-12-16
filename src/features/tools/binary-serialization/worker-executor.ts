import type {
  SerializationRequest,
  SerializationResponse,
} from "@/lib/tools/serialization/types";
import { createWorkerToolExecutor } from "../worker-tool-executor";

export const serializationWorkerExecutor = createWorkerToolExecutor<
  SerializationRequest,
  SerializationResponse
>({ worker: "serialization" });
