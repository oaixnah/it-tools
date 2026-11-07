import { afterEach, describe, expect, it, vi } from "vitest";

import { DataDiffWorkerExecutor } from "./worker-executor";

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

describe("DataDiffWorkerExecutor", () => {
  afterEach(() => {
    MockWorker.instances = [];
    vi.unstubAllGlobals();
  });

  it("posts work and resolves the matching response", async () => {
    vi.stubGlobal("Worker", MockWorker);
    vi.stubGlobal("crypto", { randomUUID: () => "diff-id" });
    const executor = new DataDiffWorkerExecutor();
    const promise = executor.execute({
      operation: "compare",
      left: { format: "json", text: "{}" },
      right: { format: "json", text: '{"added":true}' },
    });
    const worker = MockWorker.instances[0];
    expect(worker.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ id: "diff-id" }),
    );

    worker.onmessage?.({
      data: {
        id: "diff-id",
        result: {
          ok: true,
          value: {
            operation: "compare",
            dataDiff: [],
            structureDiff: [],
            patch: [],
            patchText: "[]",
            fileName: "data.patch.json",
            mimeType: "application/json-patch+json",
          },
        },
      },
    } as MessageEvent);

    await expect(promise).resolves.toEqual(
      expect.objectContaining({ ok: true }),
    );
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("cancels active and already-aborted executions", async () => {
    vi.stubGlobal("Worker", MockWorker);
    vi.stubGlobal("crypto", { randomUUID: () => "diff-id" });
    const executor = new DataDiffWorkerExecutor();
    const activeController = new AbortController();
    const active = executor.execute(
      {
        operation: "compare",
        left: { format: "json", text: "{}" },
        right: { format: "json", text: "{}" },
      },
      { signal: activeController.signal },
    );
    activeController.abort();
    await expect(active).resolves.toEqual({
      ok: false,
      error: { code: "CANCELLED", message: "Processing cancelled." },
    });
    expect(MockWorker.instances[0].terminate).toHaveBeenCalledOnce();

    const abortedController = new AbortController();
    abortedController.abort();
    await expect(
      executor.execute(
        {
          operation: "apply",
          base: { format: "json", text: "{}" },
          patchText: "[]",
        },
        { signal: abortedController.signal },
      ),
    ).resolves.toEqual({
      ok: false,
      error: { code: "CANCELLED", message: "Processing cancelled." },
    });
    expect(MockWorker.instances).toHaveLength(1);
  });

  it("maps worker failures to internal errors", async () => {
    vi.stubGlobal("Worker", MockWorker);
    vi.stubGlobal("crypto", { randomUUID: () => "diff-id" });
    const executor = new DataDiffWorkerExecutor();
    const promise = executor.execute({
      operation: "apply",
      base: { format: "json", text: "{}" },
      patchText: "[]",
    });
    MockWorker.instances[0].onerror?.(
      new ErrorEvent("error", { message: "worker failed" }),
    );
    await expect(promise).resolves.toEqual({
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "worker failed" },
    });
  });
});
