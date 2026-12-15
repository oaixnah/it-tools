import { afterEach, describe, expect, it, vi } from "vitest";
import { TextWorkerExecutor, textWorkerTimeoutMs } from "./worker-executor";

class MockWorker {
  static instances: MockWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    MockWorker.instances.push(this);
  }
}

describe("TextWorkerExecutor", () => {
  afterEach(() => {
    MockWorker.instances = [];
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("resolves matching responses and terminates the worker", async () => {
    vi.stubGlobal("Worker", MockWorker);
    vi.stubGlobal("crypto", { randomUUID: () => "text-id" });
    const promise = new TextWorkerExecutor().execute({
      kind: "case",
      text: "Ada",
      mode: "lowercase",
    });
    const worker = MockWorker.instances[0];
    worker.onmessage?.({
      data: {
        id: "text-id",
        result: { ok: true, value: { kind: "text", text: "ada" } },
      },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({
      ok: true,
      value: { kind: "text", text: "ada" },
    });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels active and already aborted requests", async () => {
    vi.stubGlobal("Worker", MockWorker);
    vi.stubGlobal("crypto", { randomUUID: () => "text-id" });
    const executor = new TextWorkerExecutor();
    const activeController = new AbortController();
    const active = executor.execute(
      { kind: "case", text: "Ada", mode: "uppercase" },
      { signal: activeController.signal },
    );
    activeController.abort();
    await expect(active).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    const abortedController = new AbortController();
    abortedController.abort();
    await expect(
      executor.execute(
        { kind: "statistics", text: "Ada", locale: "en" },
        { signal: abortedController.signal },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "CANCELLED" } });
    expect(MockWorker.instances).toHaveLength(1);
  });

  it("times out stalled workers and terminates them", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", MockWorker);
    vi.stubGlobal("crypto", { randomUUID: () => "text-id" });
    const promise = new TextWorkerExecutor().execute({
      kind: "case",
      text: "Ada",
      mode: "lowercase",
    });

    vi.advanceTimersByTime(textWorkerTimeoutMs);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR" },
    });
    expect(MockWorker.instances[0]?.terminate).toHaveBeenCalledOnce();
  });
});
