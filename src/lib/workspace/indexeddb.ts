export interface IndexedDbErrorLabels {
  request?: string;
  transaction?: string;
  aborted?: string;
}

export interface IndexedDbDatabaseDefinition {
  name: string;
  version: number;
  upgrade: (database: IDBDatabase) => void;
}

export interface IndexedDbStoreFactory<Store> {
  open: () => Promise<IDBDatabase>;
  create: (database: IDBDatabase) => Store;
  fallback: () => Store;
}

export function requestResult<T>(
  request: IDBRequest<T>,
  labels: IndexedDbErrorLabels = {},
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ??
          new Error(labels.request ?? "IndexedDB request failed."),
      );
  });
}

export function transactionDone(
  transaction: IDBTransaction,
  labels: IndexedDbErrorLabels = {},
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(
        transaction.error ??
          new Error(labels.transaction ?? "IndexedDB transaction failed."),
      );
    transaction.onabort = () =>
      reject(
        transaction.error ??
          new Error(labels.aborted ?? "IndexedDB transaction aborted."),
      );
  });
}

export function openIndexedDbDatabase(
  definition: IndexedDbDatabaseDefinition,
  labels: IndexedDbErrorLabels = {},
): Promise<IDBDatabase> {
  const request = indexedDB.open(definition.name, definition.version);
  request.onupgradeneeded = () => {
    definition.upgrade(request.result);
  };
  return requestResult(request, labels);
}

export async function createIndexedDbStore<Store>(
  factory: IndexedDbStoreFactory<Store>,
): Promise<Store> {
  if (typeof indexedDB === "undefined") return factory.fallback();
  try {
    return factory.create(await factory.open());
  } catch {
    return factory.fallback();
  }
}
