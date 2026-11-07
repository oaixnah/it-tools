import { afterEach, describe, expect, it, vi } from "vitest";

import {
  tokenizerWorkerExecutor,
  tokenizerWorkerTimeoutMs,
} from "./worker-executor";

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

describe("tokenizerWorkerExecutor", () => {
  it("uses the dedicated Worker and forwards its result", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const promise = tokenizerWorkerExecutor.execute({
      text: "hello",
      modelId: "gpt-5.6-sol",
    });
    const worker = MockWorker.instances[0]!;
    expect(worker.url).toBe("/workers/ai-development.worker.js");
    const request = worker.request as { id: string };
    worker.onmessage?.({
      data: {
        id: request.id,
        result: {
          ok: false,
          error: { code: "EMPTY_INPUT", message: "example" },
        },
      },
    } as MessageEvent);
    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "EMPTY_INPUT" },
    });
    expect(worker.terminated).toBe(true);
  });

  it("cancels and enforces the 30 second ceiling", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", MockWorker);
    const controller = new AbortController();
    const cancelled = tokenizerWorkerExecutor.execute(
      { text: "hello", modelId: "gpt-5.6-sol" },
      { signal: controller.signal },
    );
    controller.abort();
    await expect(cancelled).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });

    const timedOut = tokenizerWorkerExecutor.execute({
      text: "hello",
      modelId: "gpt-5.6-sol",
    });
    await vi.advanceTimersByTimeAsync(tokenizerWorkerTimeoutMs);
    await expect(timedOut).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
  });
});
