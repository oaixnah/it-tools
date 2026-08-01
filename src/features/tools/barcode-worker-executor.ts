import type {
  GeneratedBarcode,
  GeneratedRetailBarcode,
  LinearBarcodeRequest,
  RetailBarcodeRequest,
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

export const retailBarcodeWorkerExecutor = createWorkerToolExecutor<
  RetailBarcodeRequest,
  GeneratedRetailBarcode
>({
  workerUrl: barcodeWorkerUrl,
  timeoutMs: barcodeWorkerTimeoutMs,
  label: "Retail barcode generation",
});
