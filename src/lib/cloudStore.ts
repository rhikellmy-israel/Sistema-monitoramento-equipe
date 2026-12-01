import { supabase } from "./supabase";

const MAX_INLINE_BYTES = 480_000;
const MAX_CHUNK_ITEMS = 1200;
const MAX_CHUNK_BYTES = 650_000;
const CHUNK_READ_BATCH_SIZE = 4;
const LOCAL_STORAGE_MAX_BYTES = 2_000_000;

const IDB_NAME = "slt_app_cache_db";
const IDB_STORE = "kv_store";

export interface ChunkManifest {
  __chunked: true;
  version: number;
  totalCount: number;
  chunkCount: number;
  chunkPrefix: string;
  updatedAt: string;
}

export interface CloudLoadResult<T> {
  data: T;
  fromCloud: boolean;
  cloudMissing?: boolean;
  error?: string;
}

export interface CloudSaveResult {
  ok: boolean;
  error?: string;
}

export type SaveProgressCallback = (completedChunks: number, totalChunks: number) => void;

const keyQueues = new Map<string, Promise<unknown>>();

function enqueueKeyTask<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = keyQueues.get(key) || Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  const tracked = next.finally(() => {
    if (keyQueues.get(key) === tracked) {
      keyQueues.delete(key);
    }
  });
  keyQueues.set(key, tracked);
  return tracked;
}

function isChunkManifest(val: unknown): val is ChunkManifest {
  return (
    Boolean(val) &&
    typeof val === "object" &&
    !Array.isArray(val) &&
    (val as ChunkManifest).__chunked === true &&
    typeof (val as ChunkManifest).chunkCount === "number" &&
    typeof (val as ChunkManifest).chunkPrefix === "string"
  );
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdb<T>(key: string): Promise<T | undefined> {
  const db = await openIdb();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function writeIdb(key: string, value: unknown): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readLocalCache<T>(key: string, fallback: T): Promise<T> {
  const idbVal = await readIdb<T>(key);
  if (idbVal !== undefined) return idbVal;
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore corrupt cache
  }
  return fallback;
}

export async function writeLocalCache(key: string, value: unknown, precomputedJson?: string): Promise<void> {
  await writeIdb(key, value);
  try {
    const serialized = precomputedJson ?? JSON.stringify(value);
    if (serialized.length <= LOCAL_STORAGE_MAX_BYTES) {
      localStorage.setItem(key, serialized);
    } else {
      // Remove stale smaller snapshot so outdated localStorage never masks cloud data
      localStorage.removeItem(key);
    }
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

function splitArrayIntoSafeChunks<T>(items: T[]): T[][] {
  const chunks: T[][] = [];
  let current: T[] = [];
  let currentBytes = 2; // []

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const itemBytes = JSON.stringify(item).length + 1;
    if (
      current.length > 0 &&
      (current.length >= MAX_CHUNK_ITEMS || currentBytes + itemBytes > MAX_CHUNK_BYTES)
    ) {
      chunks.push(current);
      current = [];
      currentBytes = 2;
    }
    current.push(item);
    currentBytes += itemBytes;
  }

  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

async function upsertRowWithRetry(rowKey: string, rowValue: unknown, maxRetries = 2): Promise<CloudSaveResult> {
  let lastError = "Erro desconhecido ao salvar na nuvem.";
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const { error } = await supabase
        .from("app_store")
        .upsert({ key: rowKey, value: rowValue }, { onConflict: "key" });

      if (!error) {
        return { ok: true };
      }
      lastError = error.message || String(error.code || "Supabase upsert error");
    } catch (err: any) {
      lastError = err?.message || String(err);
    }

    if (attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    }
  }
  return { ok: false, error: lastError };
}

async function cleanupOrphanChunks(baseKey: string, keepChunkCount: number): Promise<void> {
  try {
    const prefix = `${baseKey}__chunk_`;
    const { data, error } = await supabase
      .from("app_store")
      .select("key")
      .like("key", `${prefix}%`);

    if (error || !Array.isArray(data) || data.length === 0) return;

    const obsoleteKeys = data
      .map((row: any) => String(row.key))
      .filter((k) => {
        const idx = Number(k.slice(prefix.length));
        return Number.isFinite(idx) && idx >= keepChunkCount;
      });

    if (obsoleteKeys.length > 0) {
      await supabase.from("app_store").delete().in("key", obsoleteKeys);
    }
  } catch (err) {
    console.warn(`[cloudStore] Falha ao limpar chunks antigos de ${baseKey}:`, err);
  }
}

export function saveToCloud(
  key: string,
  value: unknown,
  onProgress?: SaveProgressCallback
): Promise<CloudSaveResult> {
  return enqueueKeyTask(key, async () => {
    const isLargeArrayCandidate = Array.isArray(value) && value.length > 0;
    let shouldChunk = false;
    let inlineJson: string | undefined;

    if (isLargeArrayCandidate) {
      if (value.length > MAX_CHUNK_ITEMS) {
        shouldChunk = true;
      } else {
        inlineJson = JSON.stringify(value);
        if (inlineJson.length > MAX_INLINE_BYTES) {
          shouldChunk = true;
        }
      }
    }

    if (!shouldChunk) {
      onProgress?.(0, 1);
      const res = await upsertRowWithRetry(key, value);
      if (!res.ok) {
        console.error(`[cloudStore] Erro salvando ${key}:`, res.error);
        return res;
      }
      onProgress?.(1, 1);
      void writeLocalCache(key, value, inlineJson);
      void cleanupOrphanChunks(key, 0);
      return { ok: true };
    }

    const chunks = splitArrayIntoSafeChunks(value as unknown[]);
    const prefix = `${key}__chunk_`;

    for (let i = 0; i < chunks.length; i++) {
      const chunkRes = await upsertRowWithRetry(`${prefix}${i}`, chunks[i]);
      if (!chunkRes.ok) {
        console.error(`[cloudStore] Falha no lote ${i + 1}/${chunks.length} de ${key}:`, chunkRes.error);
        return {
          ok: false,
          error: `Falha ao salvar lote ${i + 1}/${chunks.length}: ${chunkRes.error}`,
        };
      }
      onProgress?.(i + 1, chunks.length);
    }

    const manifest: ChunkManifest = {
      __chunked: true,
      version: 2,
      totalCount: (value as unknown[]).length,
      chunkCount: chunks.length,
      chunkPrefix: prefix,
      updatedAt: new Date().toISOString(),
    };

    const manifestRes = await upsertRowWithRetry(key, manifest);
    if (!manifestRes.ok) {
      console.error(`[cloudStore] Erro salvando manifesto ${key}:`, manifestRes.error);
      return manifestRes;
    }

    void writeLocalCache(key, value);
    void cleanupOrphanChunks(key, chunks.length);
    return { ok: true };
  });
}

export async function loadFromCloud<T>(key: string, defaultValue: T): Promise<CloudLoadResult<T>> {
  const localFallback = await readLocalCache<T>(key, defaultValue);

  try {
    const { data, error } = await supabase
      .from("app_store")
      .select("value")
      .eq("key", key)
      .maybeSingle();

    if (error) {
      console.error(`[cloudStore] Erro buscando ${key} da nuvem:`, error.message);
      return { data: localFallback, fromCloud: false, error: error.message };
    }

    if (!data || data.value === null || data.value === undefined) {
      return { data: localFallback, fromCloud: true, cloudMissing: true };
    }

    const parsed = typeof data.value === "string" ? JSON.parse(data.value) : data.value;

    if (isChunkManifest(parsed)) {
      if (parsed.chunkCount === 0) {
        const emptyVal = ([] as unknown) as T;
        await writeLocalCache(key, emptyVal);
        return { data: emptyVal, fromCloud: true };
      }

      const chunkMap = new Map<number, unknown[]>();
      const allKeys = Array.from({ length: parsed.chunkCount }, (_, i) => `${parsed.chunkPrefix}${i}`);

      for (let i = 0; i < allKeys.length; i += CHUNK_READ_BATCH_SIZE) {
        const batchKeys = allKeys.slice(i, i + CHUNK_READ_BATCH_SIZE);
        const { data: rows, error: batchErr } = await supabase
          .from("app_store")
          .select("key, value")
          .in("key", batchKeys);

        if (batchErr || !Array.isArray(rows)) {
          const msg = batchErr?.message || `Falha ao carregar lotes de ${key}`;
          console.error(`[cloudStore] ${msg}`);
          return { data: localFallback, fromCloud: false, error: msg };
        }

        for (const row of rows) {
          const idx = Number(String(row.key).slice(parsed.chunkPrefix.length));
          const chunkVal = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
          if (Number.isFinite(idx) && Array.isArray(chunkVal)) {
            chunkMap.set(idx, chunkVal);
          }
        }
      }

      const merged: unknown[] = [];
      for (let i = 0; i < parsed.chunkCount; i++) {
        const part = chunkMap.get(i);
        if (!part) {
          const msg = `Lote ${i} de ${key} ausente na nuvem.`;
          console.error(`[cloudStore] ${msg}`);
          return { data: localFallback, fromCloud: false, error: msg };
        }
        merged.push(...part);
      }

      await writeLocalCache(key, merged);
      return { data: (merged as unknown) as T, fromCloud: true };
    }

    await writeLocalCache(key, parsed);
    return { data: parsed as T, fromCloud: true };
  } catch (err: any) {
    const msg = err?.message || String(err);
    console.error(`[cloudStore] Exceção buscando ${key} da nuvem:`, msg);
    return { data: localFallback, fromCloud: false, error: msg };
  }
}
