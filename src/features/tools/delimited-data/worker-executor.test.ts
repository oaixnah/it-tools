import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { executeDelimited } from "@/lib/tools/delimited-data/transform";
import type {
  DelimitedWorkerRequest,
  DelimitedWorkerResponse,
} from "./worker-messages";
import { DelimitedWorkerExecutor } from "./worker-executor";

class MockWorker {
  static instances: MockWorker[] = [];
  static respond = true;

  onmessage: ((event: MessageEvent<DelimitedWorkerResponse>) => void) | null =
    null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  terminate = vi.fn();

  constructor() {
    MockWorker.instances.push(this);
  }

  postMessage(request: DelimitedWorkerRequest) {
    if (!MockWorker.respond) return;
    queueMicrotask(() => {
      this.onmessage?.(
        new MessageEvent("message", {
          data: {
            id: request.id,
            result: executeDelimited(request.input),
          } satisfies DelimitedWorkerResponse,
        }),
      );
    });
  }
}

describe("DelimitedWorkerExecutor", () => {
  beforeEach(() => {
    MockWorker.instances = [];
    MockWorker.respond = true;
    vi.stubGlobal("Worker", MockWorker);
    vi.stubGlobal("crypto", { randomUUID: () => "request-id" });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("passes a large parse request through the worker contract", async () => {
    const rows = Array.from(
      { length: 20_000 },
      (_, index) => `row-${index},${index}`,
    );
    const result = await new DelimitedWorkerExecutor().execute({
      kind: "parse",
      text: `name,value\n${rows.join("\n")}\n`,
      format: "csv",
      hasHeader: true,
    });

    expect(result.ok).toBe(true);
    if (result.ok && result.value.kind === "dataset") {
      expect(result.value.dataset.rows).toHaveLength(20_000);
      expect(result.value.dataset.rows[19_999]).toEqual(["row-19999", "19999"]);
    }
    expect(MockWorker.instances[0].terminate).toHaveBeenCalledOnce();
  });

  it("terminates an active worker when the request is cancelled", async () => {
    MockWorker.respond = false;
    const controller = new AbortController();
    const execution = new DelimitedWorkerExecutor().execute(
      {
        kind: "parse",
        text: "name\nAda\n",
        format: "csv",
        hasHeader: true,
      },
      { signal: controller.signal },
    );

    controller.abort();
    await expect(execution).resolves.toEqual({
      ok: false,
      error: { code: "CANCELLED", message: "Processing cancelled." },
    });
    expect(MockWorker.instances[0].terminate).toHaveBeenCalledOnce();
  });
});
