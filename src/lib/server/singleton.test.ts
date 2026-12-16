import { afterEach, describe, expect, it, vi } from "vitest";

import { createGlobalSingleton } from "./singleton";

const key = "itToolsServerSingletonTest";

afterEach(() => {
  delete (globalThis as Record<string, unknown>)[key];
});

describe("global singleton factory", () => {
  it("creates once and reuses the cached value", () => {
    const create = vi.fn(() => ({ id: 1 }));
    const singleton = createGlobalSingleton<{ id: number }>(key);
    expect(singleton.getOrCreate(create)).toEqual({ id: 1 });
    expect(singleton.getOrCreate(create)).toEqual({ id: 1 });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("does not cache null values", () => {
    let ready = false;
    const singleton = createGlobalSingleton<{ id: number }>(key);
    const create = () => (ready ? { id: 2 } : null);
    expect(singleton.getOrCreate(create)).toBeNull();
    ready = true;
    expect(singleton.getOrCreate(create)).toEqual({ id: 2 });
  });

  it("supports resetting the cached value", () => {
    let count = 0;
    const create = () => ({ id: ++count });
    const singleton = createGlobalSingleton<{ id: number }>(key);
    expect(singleton.getOrCreate(create)).toEqual({ id: 1 });
    singleton.reset();
    expect(singleton.getOrCreate(create)).toEqual({ id: 2 });
  });

  it("reuses an existing global value", () => {
    (globalThis as Record<string, unknown>)[key] = { id: 9 };
    const create = vi.fn(() => ({ id: 1 }));
    const singleton = createGlobalSingleton<{ id: number }>(key);
    expect(singleton.getOrCreate(create)).toEqual({ id: 9 });
    expect(create).not.toHaveBeenCalled();
  });
});
