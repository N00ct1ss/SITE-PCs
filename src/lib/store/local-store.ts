"use client";

import { useSyncExternalStore } from "react";

/**
 * Store persistido em localStorage, com validação na leitura, sincronização entre
 * abas e fallback seguro quando o armazenamento não está disponível.
 */
export interface LocalStore<T> {
  key: string;
  get(): T;
  set(next: T): void;
  update(fn: (current: T) => T): void;
  subscribe(listener: () => void): () => void;
  getServerSnapshot(): T;
}

export function createLocalStore<T>(key: string, parse: (raw: unknown) => T, initial: T, migrate?: () => T | null): LocalStore<T> {
  let cache: T | undefined;
  const listeners = new Set<() => void>();

  const read = (): T => {
    if (cache !== undefined) return cache;
    if (typeof window === "undefined") return initial;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) cache = parse(JSON.parse(raw));
      else cache = migrate?.() ?? initial;
    } catch {
      cache = initial;
    }
    return cache;
  };

  const write = (next: T) => {
    cache = next;
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Armazenamento indisponível (modo privado, cota): mantém em memória.
    }
    listeners.forEach((l) => l());
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== key) return;
    cache = undefined;
    listeners.forEach((l) => l());
  };

  return {
    key,
    get: read,
    set: write,
    update: (fn) => write(fn(read())),
    subscribe(listener) {
      if (!listeners.size && typeof window !== "undefined") window.addEventListener("storage", onStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size && typeof window !== "undefined") window.removeEventListener("storage", onStorage);
      };
    },
    getServerSnapshot: () => initial,
  };
}

export function useLocalStore<T>(store: LocalStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

export function asStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
