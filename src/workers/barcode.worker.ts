import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import { bwipLinearBarcodeRenderer } from "../lib/tools/barcode/render";
import { generateLinearBarcode } from "../lib/tools/barcode/transform";
import type {
  GeneratedBarcode,
  LinearBarcodeRequest,
} from "../lib/tools/barcode/types";

self.onmessage = (
  event: MessageEvent<WorkerToolRequest<LinearBarcodeRequest>>,
) => {
  const response: WorkerToolResponse<GeneratedBarcode> = {
    id: event.data.id,
    result: generateLinearBarcode(event.data.input, bwipLinearBarcodeRenderer),
  };
  self.postMessage(response);
};

export {};
