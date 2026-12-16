import type {
  GeneratedBarcode,
  GeneratedMatrixBarcode,
  GeneratedRetailBarcode,
  LinearBarcodeRequest,
  MatrixBarcodeRequest,
  RetailBarcodeRequest,
} from "@/lib/tools/barcode/types";
import { createWorkerToolExecutor } from "./worker-tool-executor";

export const linearBarcodeWorkerExecutor = createWorkerToolExecutor<
  LinearBarcodeRequest,
  GeneratedBarcode
>({ worker: "barcode-linear" });

export const retailBarcodeWorkerExecutor = createWorkerToolExecutor<
  RetailBarcodeRequest,
  GeneratedRetailBarcode
>({ worker: "barcode-retail" });

export const matrixBarcodeWorkerExecutor = createWorkerToolExecutor<
  MatrixBarcodeRequest,
  GeneratedMatrixBarcode
>({ worker: "barcode-matrix" });
