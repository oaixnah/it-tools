import { afterEach, describe, expect, it, vi } from "vitest";

import { promptDiffWorkerExecutor } from "./worker-executor";

class MockWorker {
  static instances: MockWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  request: unknown;
  terminated = false;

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
  vi.unstubAllGlobals();
});

describe("promptDiffWorkerExecutor", () => {
  it("reuses the pre-cached AI development Worker family", async () => {
    vi.stubGlobal("Worker", MockWorker);
    const promise = promptDiffWorkerExecutor.execute({
      task: "prompt-diff",
      left: "old",
      right: "new",
      granularity: "line",
      ignoreWhitespace: false,
      normalizeLineEndings: true,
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
    await expect(promise).resolves.toMatchObject({ ok: false });
    expect(worker.terminated).toBe(true);
  });
});
