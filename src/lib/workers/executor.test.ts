import { afterEach, describe, expect, it, vi } from "vitest";

import {
  executeWorkerTask,
  workerCompleteProgress,
  workerProcessingProgress,
} from "./executor";

class MockWorker {
  static instances: MockWorker[] = [];
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  terminated = false;
  request: unknown;
  transfers: Transferable[] | undefined;
  postMessageCalls = 0;

  constructor(
    public url: string,
    public options?: WorkerOptions,
  ) {
    MockWorker.instances.push(this);
  }

  postMessage(request: unknown, transfers?: Transferable[]) {
    this.postMessageCalls += 1;
    this.request = request;
    this.transfers = transfers;
  }

  terminate() {
    this.terminated = true;
  }
}

afterEach(() => {
  MockWorker.instances = [];
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("executeWorkerTask", () => {
  it("uses manifest URL, module options, default envelope, and progress", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const onProgress = vi.fn();
    const pending = executeWorkerTask<string, string>(
      "input",
      { onProgress },
      {
        worker: "regex",
        initialProgress: workerProcessingProgress,
        completeProgress: workerCompleteProgress,
      },
    );
    const worker = MockWorker.instances[0]!;
    const request = worker.request as { id: string; input: string };
    expect(worker.url).toBe("/workers/regex.worker.js");
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.postMessageCalls).toBe(1);
    expect(request.id.length).toBeGreaterThan(0);
    expect(request.input).toBe("input");

    worker.onmessage?.({
      data: { id: "other", progress: { phase: "ignored" } },
    } as MessageEvent);
    worker.onmessage?.({
      data: {
        id: request.id,
        progress: { phase: "processing", completed: 1, total: 2 },
      },
    } as MessageEvent);
    worker.onmessage?.({
      data: { id: request.id, result: { ok: true, value: "done" } },
    } as MessageEvent);

    expect(await pending).toEqual({ ok: true, value: "done" });
    expect(worker.terminated).toBe(true);
    expect(onProgress.mock.calls.map(([progress]) => progress)).toEqual([
      workerProcessingProgress,
      { phase: "processing", completed: 1, total: 2 },
      workerCompleteProgress,
    ]);
  });

  it("supports custom requests, optional progress, and transfer arity", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const onProgress = vi.fn();
    const pending = executeWorkerTask<
      { bytes: Uint8Array; phase: string },
      string
    >(
      { bytes: new Uint8Array([1]), phase: "reading" },
      { onProgress },
      {
        worker: "code-format",
        request: (input, id) => ({ id, custom: input.phase }),
        initialProgress: (input) => ({
          phase: input.phase,
          completed: 0,
          total: 1,
        }),
        transfers: (input) => [input.bytes.buffer],
      },
    );
    const worker = MockWorker.instances[0]!;
    const request = worker.request as { id: string; custom: string };
    expect(request.custom).toBe("reading");
    expect(worker.postMessageCalls).toBe(1);
    expect(worker.transfers).toHaveLength(1);
    expect(onProgress).toHaveBeenCalledWith({
      phase: "reading",
      completed: 0,
      total: 1,
    });

    worker.onmessage?.({
      data: { id: request.id, result: { ok: true, value: "ok" } },
    } as MessageEvent);
    expect(await pending).toEqual({ ok: true, value: "ok" });
    expect(onProgress).toHaveBeenCalledTimes(1);
  });

  it("passes explicit empty transfer arrays as the second postMessage argument", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const pending = executeWorkerTask<string, string>(
      "input",
      {},
      {
        worker: "data-diff",
        transfers: () => [],
      },
    );
    const worker = MockWorker.instances[0]!;
    expect(worker.postMessageCalls).toBe(1);
    expect(worker.transfers).toEqual([]);
    const request = worker.request as { id: string };
    worker.onmessage?.({
      data: { id: request.id, result: { ok: true, value: "ok" } },
    } as MessageEvent);
    expect(await pending).toEqual({ ok: true, value: "ok" });
  });

  it("leaves postMessage single-argument when transfers return undefined", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const pending = executeWorkerTask<string, string>(
      "input",
      {},
      {
        worker: "data-diff",
        transfers: () => undefined,
      },
    );
    const worker = MockWorker.instances[0]!;
    expect(worker.postMessageCalls).toBe(1);
    expect(worker.transfers).toBeUndefined();
    const request = worker.request as { id: string };
    worker.onmessage?.({
      data: { id: request.id, result: { ok: true, value: "ok" } },
    } as MessageEvent);
    expect(await pending).toEqual({ ok: true, value: "ok" });
  });

  it("maps worker errors and optional paths", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const fallbackPending = executeWorkerTask<string, string>(
      "input",
      {},
      {
        worker: "data-diff",
        workerError: { fallback: "Data worker unavailable." },
      },
    );
    MockWorker.instances[0]!.onerror?.({
      message: "",
    } as ErrorEvent);
    expect(await fallbackPending).toEqual({
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Data worker unavailable." },
    });

    const mappedPending = executeWorkerTask<string, string>(
      "input",
      {},
      {
        worker: "schema",
        workerError: {
          fallback: "ignored",
          path: "worker",
          mapMessage: (message) => `mapped:${message}`,
        },
      },
    );
    MockWorker.instances[1]!.onerror?.({ message: "boom" } as ErrorEvent);
    expect(await mappedPending).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "mapped:boom",
        path: "worker",
      },
    });
  });

  it("enforces manifest timeouts with label-derived messages and paths", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", MockWorker);
    const pending = executeWorkerTask<string, string>(
      "input",
      {},
      {
        worker: "code-format",
      },
    );
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await pending).toEqual({
      ok: false,
      error: {
        code: "LIMIT_EXCEEDED",
        message: "Code formatting exceeded the safe execution time.",
      },
    });
    expect(MockWorker.instances[0]?.terminated).toBe(true);
  });

  it("supports custom timeout code, message, and path", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", MockWorker);
    const pending = executeWorkerTask<string, string>(
      "input",
      {},
      {
        worker: "text",
        timeoutCode: "INTERNAL_ERROR",
        timeoutPath: "timeout",
        timeoutMessage: (label) => `${label} timed out.`,
      },
    );
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await pending).toEqual({
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "The text worker timed out.",
        path: "timeout",
      },
    });
  });

  it("disables timeout for null-timeout profiles and timeout:false", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", MockWorker);

    const nullTimeout = executeWorkerTask<string, string>(
      "input",
      {},
      {
        worker: "data-diff",
      },
    );
    const disabledTimeout = executeWorkerTask<string, string>(
      "input",
      {},
      {
        worker: "markdown",
        timeout: false,
      },
    );
    await vi.advanceTimersByTimeAsync(60_000);
    expect(MockWorker.instances.every((worker) => !worker.terminated)).toBe(
      true,
    );

    for (const worker of MockWorker.instances) {
      const request = worker.request as { id: string };
      worker.onmessage?.({
        data: { id: request.id, result: { ok: true, value: "ok" } },
      } as MessageEvent);
    }
    expect(await nullTimeout).toEqual({ ok: true, value: "ok" });
    expect(await disabledTimeout).toEqual({ ok: true, value: "ok" });
  });

  it("returns CANCELLED before spawning and terminates active workers on abort", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const preAborted = new AbortController();
    preAborted.abort();
    expect(
      await executeWorkerTask<string, string>(
        "input",
        { signal: preAborted.signal },
        { worker: "regex" },
      ),
    ).toEqual({
      ok: false,
      error: { code: "CANCELLED", message: "Processing cancelled." },
    });
    expect(MockWorker.instances).toHaveLength(0);

    const controller = new AbortController();
    const pending = executeWorkerTask<string, string>(
      "input",
      { signal: controller.signal },
      { worker: "regex" },
    );
    controller.abort();
    expect(await pending).toEqual({
      ok: false,
      error: { code: "CANCELLED", message: "Processing cancelled." },
    });
    expect(MockWorker.instances[0]?.terminated).toBe(true);
  });
});
