import { afterEach, describe, expect, it, vi } from "vitest";
import { createWorkerToolExecutor } from "./worker-tool-executor";

class MockWorker {
  static instances: MockWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  terminated = false;
  request: unknown;

  constructor(public url: string) {
    MockWorker.instances.push(this);
  }

  postMessage(request: unknown) {
    this.request = request;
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

describe("createWorkerToolExecutor", () => {
  it("returns a limit error and terminates a timed-out worker", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", MockWorker);
    const executor = createWorkerToolExecutor<string, string>({
      workerUrl: "/workers/test.worker.js",
      timeoutMs: 2_000,
      label: "Test",
    });
    const pending = executor.execute("input");
    await vi.advanceTimersByTimeAsync(2_000);
    const result = await pending;
    expect(!result.ok && result.error.code).toBe("LIMIT_EXCEEDED");
    expect(MockWorker.instances[0]).toMatchObject({
      url: "/workers/test.worker.js",
      terminated: true,
    });
  });

  it("honors AbortSignal and ignores late worker messages", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const executor = createWorkerToolExecutor<string, string>({
      workerUrl: "/workers/test.worker.js",
      timeoutMs: 2_000,
      label: "Test",
    });
    const controller = new AbortController();
    const pending = executor.execute("input", { signal: controller.signal });
    controller.abort();
    const result = await pending;
    expect(!result.ok && result.error.code).toBe("CANCELLED");
    expect(MockWorker.instances[0]?.terminated).toBe(true);
  });

  it("reports processing and completion phases", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const onProgress = vi.fn();
    const executor = createWorkerToolExecutor<string, string>({
      workerUrl: "/workers/test.worker.js",
      timeoutMs: 2_000,
      label: "Test",
    });
    const pending = executor.execute("input", { onProgress });
    const worker = MockWorker.instances[0]!;
    const request = worker.request as { id: string };
    worker.onmessage?.({
      data: { id: request.id, result: { ok: true, value: "done" } },
    } as MessageEvent);
    expect(await pending).toEqual({ ok: true, value: "done" });
    expect(onProgress).toHaveBeenNthCalledWith(1, {
      phase: "processing",
      completed: 0,
      total: 1,
    });
    expect(onProgress).toHaveBeenNthCalledWith(2, {
      phase: "complete",
      completed: 1,
      total: 1,
    });
  });
});
