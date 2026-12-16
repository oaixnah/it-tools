export interface GlobalSingleton<T> {
  getOrCreate(create: () => T | null): T | null;
  reset(): void;
}

function globalSlot() {
  return globalThis as unknown as Record<string, unknown>;
}

export function createGlobalSingleton<T>(key: string): GlobalSingleton<T> {
  return {
    getOrCreate(create) {
      const slot = globalSlot();
      const existing = slot[key] as T | undefined;
      if (existing) return existing;
      const created = create();
      slot[key] = created ?? undefined;
      return created;
    },
    reset() {
      globalSlot()[key] = undefined;
    },
  };
}
