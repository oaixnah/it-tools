import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import {
  bwipLinearBarcodeRenderer,
  bwipRetailBarcodeRenderer,
} from "../lib/tools/barcode/render";
import { generateRetailBarcode } from "../lib/tools/barcode/retail-transform";
import { generateLinearBarcode } from "../lib/tools/barcode/transform";
import type {
  BarcodeWorkerInput,
  GeneratedBarcode,
  LinearBarcodeRequest,
} from "../lib/tools/barcode/types";
import { linearBarcodeSymbologies } from "../lib/tools/barcode/types";

function isLinearRequest(
  input: BarcodeWorkerInput,
): input is LinearBarcodeRequest {
  return linearBarcodeSymbologies.includes(
    input.symbology as LinearBarcodeRequest["symbology"],
  );
}

self.onmessage = (
  event: MessageEvent<WorkerToolRequest<BarcodeWorkerInput>>,
) => {
  const response: WorkerToolResponse<GeneratedBarcode> = {
    id: event.data.id,
    result: isLinearRequest(event.data.input)
      ? generateLinearBarcode(event.data.input, bwipLinearBarcodeRenderer)
      : generateRetailBarcode(event.data.input, bwipRetailBarcodeRenderer),
  };
  self.postMessage(response);
};

export {};
