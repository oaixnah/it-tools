import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
import { executeSerialization } from "../lib/tools/serialization/transform";
import type { SerializationRequest } from "../lib/tools/serialization/types";

registerWorkerHandler(
  "serialization",
  async (
    { input }: WorkerToolRequest<SerializationRequest>,
    { postResponse },
  ) => {
    postResponse(await executeSerialization(input));
  },
);

export {};
