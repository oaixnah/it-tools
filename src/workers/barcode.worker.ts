import { registerWorkerHandler } from "../lib/workers/handler";
import type { WorkerToolRequest } from "../lib/workers/protocol";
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

registerWorkerHandler(
  "barcode",
  ({ input }: WorkerToolRequest<BarcodeWorkerInput>, { postResponse }) => {
    postResponse(
      isLinearRequest(input)
        ? generateLinearBarcode(input, bwipLinearBarcodeRenderer)
        : isRetailRequest(input)
          ? generateRetailBarcode(input, bwipRetailBarcodeRenderer)
          : generateMatrixBarcode(input, bwipMatrixBarcodeRenderer),
    );
  },
);

export {};
