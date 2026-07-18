import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PasswordStrengthResult } from "@/lib/tools/password-strength/types";
import {
  passwordStrengthWorkerExecutor,
  passwordStrengthWorkerTimeoutMs,
} from "./worker-executor";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();

  constructor(
    public url: string,
    public options: WorkerOptions,
  ) {
    FakeWorker.instances.push(this);
  }
}

const result: PasswordStrengthResult = {
  score: 2,
  guesses: 1_000_000,
  guessesLog10: 6,
  entropyBits: 19.93,
  crackTimesSeconds: {
    "online-throttled": 36_000_000,
    "online-unthrottled": 100_000,
    "offline-slow": 100,
    "offline-fast": 0.0001,
  },
  patterns: [{ kind: "dictionary", count: 1 }],
  warningKey: "common",
  suggestionKeys: ["anotherWord"],
  calculationTimeMs: 4,
};

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("crypto", { randomUUID: () => "strength-request" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("password strength worker executor", () => {
  it("uses the dedicated worker and returns its sanitized result", async () => {
    const promise = passwordStrengthWorkerExecutor.execute({
      password: "secret",
    });
    const worker = FakeWorker.instances[0]!;

    expect(worker.url).toBe("/workers/password-strength.worker.js");
    expect(worker.options).toEqual({ type: "module" });
    expect(worker.postMessage).toHaveBeenCalledWith({
      id: "strength-request",
      input: { password: "secret" },
    });
    worker.onmessage?.({
      data: { id: "strength-request", result: { ok: true, value: result } },
    } as MessageEvent);
    await expect(promise).resolves.toEqual({ ok: true, value: result });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("terminates cancelled work", async () => {
    const controller = new AbortController();
    const promise = passwordStrengthWorkerExecutor.execute(
      { password: "secret" },
      { signal: controller.signal },
    );
    controller.abort();

    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "CANCELLED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();
  });

  it("terminates work after five seconds", async () => {
    vi.useFakeTimers();
    const promise = passwordStrengthWorkerExecutor.execute({
      password: "secret",
    });
    await vi.advanceTimersByTimeAsync(passwordStrengthWorkerTimeoutMs);

    await expect(promise).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED" },
    });
    expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalledOnce();
  });
});
