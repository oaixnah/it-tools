import type {
  WorkerToolRequest,
  WorkerToolResponse,
} from "../features/tools/worker-tool-executor";
import {
  bwipLinearBarcodeRenderer,
  bwipMatrixBarcodeRenderer,
  bwipRetailBarcodeRenderer,
} from "../lib/tools/barcode/render";
import { generateMatrixBarcode } from "../lib/tools/barcode/matrix-transform";
import { generateRetailBarcode } from "../lib/tools/barcode/retail-transform";
import { generateLinearBarcode } from "../lib/tools/barcode/transform";
import type {
  BarcodeWorkerInput,
  GeneratedBarcode,
  LinearBarcodeRequest,
  RetailBarcodeRequest,
} from "../lib/tools/barcode/types";
import {
  linearBarcodeSymbologies,
  retailBarcodeSymbologies,
} from "../lib/tools/barcode/types";

function isLinearRequest(
  input: BarcodeWorkerInput,
): input is LinearBarcodeRequest {
  return linearBarcodeSymbologies.includes(
    input.symbology as LinearBarcodeRequest["symbology"],
  );
}

function isRetailRequest(
  input: BarcodeWorkerInput,
): input is RetailBarcodeRequest {
  return retailBarcodeSymbologies.includes(
    input.symbology as RetailBarcodeRequest["symbology"],
  );
}

self.onmessage = (
  event: MessageEvent<WorkerToolRequest<BarcodeWorkerInput>>,
) => {
  const response: WorkerToolResponse<GeneratedBarcode> = {
    id: event.data.id,
    result: isLinearRequest(event.data.input)
      ? generateLinearBarcode(event.data.input, bwipLinearBarcodeRenderer)
      : isRetailRequest(event.data.input)
        ? generateRetailBarcode(event.data.input, bwipRetailBarcodeRenderer)
        : generateMatrixBarcode(event.data.input, bwipMatrixBarcodeRenderer),
  };
  self.postMessage(response);
};

export {};
