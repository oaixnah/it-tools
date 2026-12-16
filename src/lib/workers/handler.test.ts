import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

async function createScope() {
  const scope = {
    onmessage: null as ((event: MessageEvent<unknown>) => unknown) | null,
    postMessage: vi.fn(),
  };
  vi.stubGlobal("self", scope);
  const { registerWorkerHandler } = await import("./handler");
  return { scope, registerWorkerHandler };
}

describe("registerWorkerHandler", () => {
  it("dispatches requests, posts results, and preserves transfer arity", async () => {
    const { scope, registerWorkerHandler } = await createScope();
    const calls: { message: unknown; transfer: Transferable[] | undefined }[] =
      [];
    scope.postMessage.mockImplementation(
      (message: unknown, transfer?: Transferable[]) => {
        calls.push({ message, transfer });
      },
    );

    registerWorkerHandler<{
      id: string;
      input: { task: "one" | "two"; bytes?: Uint8Array };
    }>("sample", ({ input }, { postProgress, postResponse }) => {
      postProgress({ phase: "processing", completed: 0, total: 1 });
      if (input.task === "two") {
        postResponse({ ok: true, value: "transferred" }, [input.bytes!.buffer]);
        return;
      }
      postResponse({ ok: true, value: "plain" });
    });

    expect(scope.onmessage).toBeTypeOf("function");
    await scope.onmessage?.({
      data: { id: "one", input: { task: "one" } },
    } as MessageEvent);
    const bytes = new Uint8Array([1, 2]);
    await scope.onmessage?.({
      data: { id: "two", input: { task: "two", bytes } },
    } as MessageEvent);

    expect(calls[0]).toEqual({
      message: {
        id: "one",
        progress: { phase: "processing", completed: 0, total: 1 },
      },
      transfer: undefined,
    });
    expect(calls[1]).toEqual({
      message: { id: "one", result: { ok: true, value: "plain" } },
      transfer: undefined,
    });
    expect(calls[2]).toEqual({
      message: {
        id: "two",
        progress: { phase: "processing", completed: 0, total: 1 },
      },
      transfer: undefined,
    });
    expect(calls[3]).toEqual({
      message: { id: "two", result: { ok: true, value: "transferred" } },
      transfer: [bytes.buffer],
    });
  });

  it("rejects duplicate handler registration", async () => {
    const { registerWorkerHandler } = await createScope();
    registerWorkerHandler("duplicate", () => undefined);
    expect(() =>
      registerWorkerHandler("duplicate", () => undefined),
    ).toThrowError('Worker handler "duplicate" is already registered.');
  });
});
