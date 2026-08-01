import type {
  GeneratedBarcode,
  LinearBarcodeRequest,
} from "@/lib/tools/barcode/types";
import {
  barcodeWorkerTimeoutMs,
  barcodeWorkerUrl,
} from "@/lib/tools/barcode/transform";
import { createWorkerToolExecutor } from "./worker-tool-executor";

export const linearBarcodeWorkerExecutor = createWorkerToolExecutor<
  LinearBarcodeRequest,
  GeneratedBarcode
>({
  workerUrl: barcodeWorkerUrl,
  timeoutMs: barcodeWorkerTimeoutMs,
  label: "Barcode generation",
});
