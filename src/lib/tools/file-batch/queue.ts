import type { ToolError, ToolExecutionResult, ToolProgress } from "../types";
import {
  defaultFileBatchConcurrency,
  type CreateFileBatchOptions,
  type FileBatchItemProgress,
  type FileBatchItemSnapshot,
  type FileBatchItemStatus,
  type FileBatchLimits,
  type FileBatchOutput,
  type FileBatchProcessor,
  type FileBatchQueue,
  type FileBatchSnapshot,
  type FileBatchStatus,
  fileBatchHardLimits,
  fileBatchSchemaVersion,
  maximumFileBatchConcurrency,
  maximumFileBatchNameBytes,
} from "./types";

interface InternalBatchItem {
  id: string;
  input: FileBatchItemSnapshot["input"];
  file: File | null;
  status: FileBatchItemStatus;
  progress: FileBatchItemProgress;
  output: FileBatchOutput | null;
  outputReleased: boolean;
  error?: ToolError;
}

interface PreparedBatch {
  id: string;
  concurrency: number;
  limits: FileBatchLimits;
  items: InternalBatchItem[];
}

type FileBatchListener = (snapshot: FileBatchSnapshot) => void;

const utf8 = new TextEncoder();
const safeId = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const safeMediaType = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/iu;

function failure(
  code: ToolError["code"],
  message: string,
  path?: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, ...(path ? { path } : {}) } };
}

function isSafeFileName(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const forbidden = Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return (
      character === "/" ||
      character === "\\" ||
      codePoint <= 0x1f ||
      codePoint === 0x7f
    );
  });
  return (
    value.length > 0 &&
    utf8.encode(value).byteLength <= maximumFileBatchNameBytes &&
    !forbidden
  );
}

function normalizeMediaType(value: string) {
  const mediaType = value.trim().toLowerCase();
  return safeMediaType.test(mediaType) ? mediaType : "application/octet-stream";
}

function normalizeLimits(
  requested: Partial<FileBatchLimits> | undefined,
): ToolExecutionResult<FileBatchLimits> {
  const limits = { ...fileBatchHardLimits, ...requested };
  for (const key of Object.keys(fileBatchHardLimits) as Array<
    keyof FileBatchLimits
  >) {
    const value = limits[key];
    if (
      !Number.isSafeInteger(value) ||
      value < 1 ||
      value > fileBatchHardLimits[key]
    ) {
      return failure(
        "INVALID_INPUT",
        `${key} must be a positive safe integer within the platform limit.`,
        `limits.${key}`,
      );
    }
  }
  if (limits.maximumInputBytesPerItem > limits.maximumInputBytesTotal) {
    return failure(
      "INVALID_INPUT",
      "The per-item input limit cannot exceed the total input limit.",
      "limits.maximumInputBytesPerItem",
    );
  }
  if (limits.maximumOutputBytesPerItem > limits.maximumRetainedOutputBytes) {
    return failure(
      "INVALID_INPUT",
      "The per-item output limit cannot exceed the retained output limit.",
      "limits.maximumOutputBytesPerItem",
    );
  }
  return { ok: true, value: limits };
}

function prepareBatch(
  files: readonly File[],
  options: CreateFileBatchOptions,
): ToolExecutionResult<PreparedBatch> {
  if (!Array.isArray(files))
    return failure("INVALID_INPUT", "Files must be an array.", "files");
  if (!options || typeof options !== "object" || Array.isArray(options)) {
    return failure(
      "INVALID_INPUT",
      "Batch options must be an object.",
      "options",
    );
  }
  if (files.length === 0)
    return failure("EMPTY_INPUT", "Add at least one file.", "files");

  const limitsResult = normalizeLimits(options.limits);
  if (!limitsResult.ok) return limitsResult;
  const limits = limitsResult.value;
  if (files.length > limits.maximumItems) {
    return failure(
      "LIMIT_EXCEEDED",
      `A batch can contain at most ${limits.maximumItems} files.`,
      "files",
    );
  }

  const concurrency = options.concurrency ?? defaultFileBatchConcurrency;
  if (
    !Number.isSafeInteger(concurrency) ||
    concurrency < 1 ||
    concurrency > maximumFileBatchConcurrency
  ) {
    return failure(
      "INVALID_INPUT",
      `Concurrency must be an integer from 1 to ${maximumFileBatchConcurrency}.`,
      "concurrency",
    );
  }

  if (
    options.createId !== undefined &&
    typeof options.createId !== "function"
  ) {
    return failure("INVALID_INPUT", "createId must be a function.", "createId");
  }
  const createId = options.createId ?? (() => crypto.randomUUID());
  const usedIds = new Set<string>();
  function nextId(path: string) {
    let id: string;
    try {
      id = createId();
    } catch {
      return failure("INTERNAL_ERROR", "Could not create a batch ID.", path);
    }
    if (!safeId.test(id) || usedIds.has(id)) {
      return failure(
        "INVALID_INPUT",
        "Generated batch IDs must be unique safe identifiers.",
        path,
      );
    }
    usedIds.add(id);
    return { ok: true as const, value: id };
  }

  const batchId = nextId("id");
  if (!batchId.ok) return batchId;
  let totalBytes = 0;
  const items: InternalBatchItem[] = [];
  for (const [index, file] of files.entries()) {
    const path = `files.${index}`;
    if (!(file instanceof File)) {
      return failure("INVALID_INPUT", "Every batch item must be a File.", path);
    }
    if (!isSafeFileName(file.name)) {
      return failure(
        "INVALID_INPUT",
        `File names must be 1–${maximumFileBatchNameBytes} UTF-8 bytes without paths or control characters.`,
        `${path}.name`,
      );
    }
    if (file.size > limits.maximumInputBytesPerItem) {
      return failure(
        "LIMIT_EXCEEDED",
        "A file exceeds the per-item input limit.",
        `${path}.size`,
      );
    }
    totalBytes += file.size;
    if (totalBytes > limits.maximumInputBytesTotal) {
      return failure(
        "LIMIT_EXCEEDED",
        "The files exceed the total input limit.",
        "files",
      );
    }
    const itemId = nextId(`${path}.id`);
    if (!itemId.ok) return itemId;
    items.push({
      id: itemId.value,
      input: {
        fileName: file.name,
        mediaType: normalizeMediaType(file.type),
        bytes: file.size,
      },
      file,
      status: "queued",
      progress: { phase: "queued", completed: 0, total: 1, ratio: 0 },
      output: null,
      outputReleased: false,
    });
  }
  return {
    ok: true,
    value: { id: batchId.value, concurrency, limits, items },
  };
}

function validateOutput(
  output: FileBatchOutput,
  maximumBytes: number,
): ToolExecutionResult<FileBatchOutput> {
  if (!(output?.blob instanceof Blob)) {
    return failure(
      "INVALID_INPUT",
      "The batch processor returned an invalid Blob.",
      "output.blob",
    );
  }
  if (!isSafeFileName(output.fileName)) {
    return failure(
      "INVALID_INPUT",
      "The batch processor returned an unsafe file name.",
      "output.fileName",
    );
  }
  if (typeof output.mediaType !== "string") {
    return failure(
      "INVALID_INPUT",
      "The batch processor returned an invalid media type.",
      "output.mediaType",
    );
  }
  const mediaType = output.mediaType.trim().toLowerCase();
  if (!safeMediaType.test(mediaType)) {
    return failure(
      "INVALID_INPUT",
      "The batch processor returned an invalid media type.",
      "output.mediaType",
    );
  }
  if (output.blob.size > maximumBytes) {
    return failure(
      "LIMIT_EXCEEDED",
      "The result exceeds the per-item output limit.",
      "output.blob",
    );
  }
  return {
    ok: true,
    value: { blob: output.blob, fileName: output.fileName, mediaType },
  };
}

function cancelledError(): ToolError {
  return {
    code: "CANCELLED",
    message: "The batch item was cancelled.",
    path: "item",
  };
}

class InMemoryFileBatch implements FileBatchQueue {
  readonly #id: string;
  readonly #concurrency: number;
  readonly #limits: FileBatchLimits;
  readonly #items: InternalBatchItem[];
  readonly #processor: FileBatchProcessor;
  readonly #controllers = new Map<string, AbortController>();
  readonly #listeners = new Set<FileBatchListener>();
  #started = false;
  #disposed = false;
  #runPromise: Promise<FileBatchSnapshot> | null = null;

  constructor(prepared: PreparedBatch, processor: FileBatchProcessor) {
    this.#id = prepared.id;
    this.#concurrency = prepared.concurrency;
    this.#limits = prepared.limits;
    this.#items = prepared.items;
    this.#processor = processor;
  }

  getSnapshot(): FileBatchSnapshot {
    const counts: Record<FileBatchItemStatus, number> = {
      queued: 0,
      running: 0,
      succeeded: 0,
      failed: 0,
      cancelled: 0,
    };
    let retainedOutputBytes = 0;
    let progressUnits = 0;
    const items = this.#items.map((item): FileBatchItemSnapshot => {
      counts[item.status] += 1;
      retainedOutputBytes += item.output?.blob.size ?? 0;
      progressUnits +=
        item.status === "queued" || item.status === "running"
          ? item.progress.ratio
          : 1;
      return {
        id: item.id,
        input: { ...item.input },
        status: item.status,
        progress: { ...item.progress },
        output: item.output ? { ...item.output } : null,
        outputReleased: item.outputReleased,
        ...(item.error ? { error: { ...item.error } } : {}),
      };
    });
    const settled = counts.succeeded + counts.failed + counts.cancelled;
    return {
      schemaVersion: fileBatchSchemaVersion,
      id: this.#id,
      status: this.#status(counts),
      disposed: this.#disposed,
      concurrency: this.#concurrency,
      limits: { ...this.#limits },
      items,
      summary: {
        ...counts,
        settled,
        total: items.length,
        inputBytes: items.reduce((sum, item) => sum + item.input.bytes, 0),
        retainedOutputBytes,
        progress: items.length ? progressUnits / items.length : 0,
      },
    };
  }

  subscribe(listener: FileBatchListener) {
    if (this.#disposed) return () => {};
    this.#listeners.add(listener);
    this.#callListener(listener, this.getSnapshot());
    return () => this.#listeners.delete(listener);
  }

  run() {
    if (this.#runPromise) return this.#runPromise;
    if (this.#disposed) return Promise.resolve(this.getSnapshot());
    this.#started = true;
    this.#notify();
    this.#runPromise = Promise.all(
      Array.from({ length: this.#concurrency }, () => this.#runWorker()),
    ).then(() => this.getSnapshot());
    return this.#runPromise;
  }

  cancelItem(id: string) {
    if (this.#disposed) return false;
    const item = this.#items.find((candidate) => candidate.id === id);
    if (!item || (item.status !== "queued" && item.status !== "running"))
      return false;
    item.status = "cancelled";
    item.error = cancelledError();
    if (item.file && !this.#controllers.has(id)) item.file = null;
    this.#controllers.get(id)?.abort();
    this.#notify();
    return true;
  }

  cancelAll() {
    if (this.#disposed) return false;
    let changed = false;
    for (const item of this.#items) {
      if (item.status !== "queued" && item.status !== "running") continue;
      item.status = "cancelled";
      item.error = cancelledError();
      if (item.file && !this.#controllers.has(item.id)) item.file = null;
      this.#controllers.get(item.id)?.abort();
      changed = true;
    }
    if (changed) this.#notify();
    return changed;
  }

  releaseResult(id: string) {
    if (this.#disposed) return false;
    const item = this.#items.find((candidate) => candidate.id === id);
    if (!item?.output) return false;
    item.output = null;
    item.outputReleased = true;
    this.#notify();
    return true;
  }

  releaseAllResults() {
    if (this.#disposed) return 0;
    let released = 0;
    for (const item of this.#items) {
      if (!item.output) continue;
      item.output = null;
      item.outputReleased = true;
      released += 1;
    }
    if (released) this.#notify();
    return released;
  }

  dispose() {
    if (this.#disposed) return false;
    for (const item of this.#items) {
      if (item.status === "queued" || item.status === "running") {
        item.status = "cancelled";
        item.error = cancelledError();
      }
      item.file = null;
      if (item.output) item.outputReleased = true;
      item.output = null;
    }
    for (const controller of this.#controllers.values()) controller.abort();
    this.#disposed = true;
    this.#notify();
    this.#listeners.clear();
    return true;
  }

  #status(counts: Record<FileBatchItemStatus, number>): FileBatchStatus {
    if (!this.#started && counts.queued > 0) return "idle";
    if (counts.queued > 0 || counts.running > 0) return "running";
    if (counts.cancelled === this.#items.length) return "cancelled";
    return "completed";
  }

  async #runWorker() {
    while (!this.#disposed) {
      const item = this.#items.find(
        (candidate) => candidate.status === "queued",
      );
      if (!item) return;
      const file = item.file;
      if (!file) {
        item.status = "failed";
        item.error = {
          code: "INTERNAL_ERROR",
          message: "The batch input is no longer available.",
          path: "file",
        };
        this.#notify();
        continue;
      }
      const controller = new AbortController();
      this.#controllers.set(item.id, controller);
      item.status = "running";
      item.progress = { phase: "processing", completed: 0, total: 1, ratio: 0 };
      this.#notify();
      try {
        const result = await this.#processor(file, {
          signal: controller.signal,
          reportProgress: (progress) => this.#reportProgress(item, progress),
        });
        if (this.#disposed || controller.signal.aborted) {
          item.status = "cancelled";
          item.error = cancelledError();
          continue;
        }
        if (!result.ok) {
          if (result.error.code === "CANCELLED") {
            item.status = "cancelled";
            item.error = cancelledError();
          } else {
            item.status = "failed";
            item.error = { ...result.error };
          }
          continue;
        }
        const output = validateOutput(
          result.value,
          this.#limits.maximumOutputBytesPerItem,
        );
        if (!output.ok) {
          item.status = "failed";
          item.error = output.error;
          continue;
        }
        const retainedBytes = this.#items.reduce(
          (sum, candidate) => sum + (candidate.output?.blob.size ?? 0),
          0,
        );
        if (
          retainedBytes + output.value.blob.size >
          this.#limits.maximumRetainedOutputBytes
        ) {
          item.status = "failed";
          item.error = {
            code: "LIMIT_EXCEEDED",
            message: "The batch exceeds the retained output limit.",
            path: "output",
          };
          continue;
        }
        item.output = output.value;
        item.status = "succeeded";
        item.progress = { phase: "complete", completed: 1, total: 1, ratio: 1 };
      } catch {
        if (controller.signal.aborted) {
          item.status = "cancelled";
          item.error = cancelledError();
        } else {
          item.status = "failed";
          item.error = {
            code: "INTERNAL_ERROR",
            message: "The batch processor failed unexpectedly.",
            path: "processor",
          };
        }
      } finally {
        item.file = null;
        this.#controllers.delete(item.id);
        this.#notify();
      }
    }
  }

  #reportProgress(item: InternalBatchItem, progress: ToolProgress) {
    if (item.status !== "running") return;
    const completed = Number.isFinite(progress.completed)
      ? Math.max(0, progress.completed)
      : 0;
    const total =
      progress.total !== undefined &&
      Number.isFinite(progress.total) &&
      progress.total > 0
        ? progress.total
        : Math.max(1, completed);
    const ratio = Math.min(1, completed / total);
    if (ratio < item.progress.ratio) return;
    const phase = progress.phase.trim();
    item.progress = {
      phase: phase && phase.length <= 64 ? phase : item.progress.phase,
      completed: Math.min(completed, total),
      total,
      ratio,
    };
    this.#notify();
  }

  #notify() {
    if (!this.#listeners.size) return;
    for (const listener of this.#listeners)
      this.#callListener(listener, this.getSnapshot());
  }

  #callListener(listener: FileBatchListener, snapshot: FileBatchSnapshot) {
    try {
      listener(snapshot);
    } catch {
      // A view listener cannot interrupt the in-memory task queue.
    }
  }
}

export function createInMemoryFileBatch(
  files: readonly File[],
  processor: FileBatchProcessor,
  options: CreateFileBatchOptions = {},
): ToolExecutionResult<FileBatchQueue> {
  if (typeof processor !== "function")
    return failure(
      "INVALID_INPUT",
      "A batch processor is required.",
      "processor",
    );
  const prepared = prepareBatch(files, options);
  if (!prepared.ok) return prepared;
  return { ok: true, value: new InMemoryFileBatch(prepared.value, processor) };
}
