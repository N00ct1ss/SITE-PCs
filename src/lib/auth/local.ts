"use client";

import { createLocalStore, newId } from "@/lib/store/local-store";

/**
 * Contas locais: existem apenas neste navegador e não são enviadas a nenhum servidor.
 * A senha é armazenada como hash PBKDF2-SHA256 (120 mil iterações) com sal aleatório.
 * É o modo usado enquanto o Supabase não estiver configurado.
 */

export interface LocalAccount {
  id: string;
  name: string;
  email: string;
  salt: string;
  hash: string;
  createdAt: string;
}

const ITERATIONS = 120_000;

const isAccount = (a: unknown): a is LocalAccount => {
  const x = a as LocalAccount;
  return Boolean(x) && ["id", "name", "email", "salt", "hash", "createdAt"].every((k) => typeof x[k as keyof LocalAccount] === "string");
};

export const accountsStore = createLocalStore<LocalAccount[]>(
  "pcf:v1:accounts",
  (raw) => (Array.isArray(raw) ? raw.filter(isAccount) : []),
  [],
);

export const sessionStore = createLocalStore<{ userId: string } | null>(
  "pcf:v1:session",
  (raw) => (raw && typeof (raw as { userId?: unknown }).userId === "string" ? { userId: (raw as { userId: string }).userId } : null),
  null,
);

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" }, key, 256);
  return toHex(new Uint8Array(bits));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createLocalAccount(name: string, email: string, password: string): Promise<LocalAccount> {
  const normalized = email.trim().toLowerCase();
  if (accountsStore.get().some((a) => a.email === normalized)) throw new Error("Já existe uma conta com este e-mail neste navegador.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const account: LocalAccount = {
    id: newId(),
    name: name.trim(),
    email: normalized,
    salt: toHex(salt),
    hash: await derive(password, salt),
    createdAt: new Date().toISOString(),
  };
  accountsStore.update((list) => [...list, account]);
  sessionStore.set({ userId: account.id });
  return account;
}

export async function signInLocal(email: string, password: string): Promise<LocalAccount> {
  const account = accountsStore.get().find((a) => a.email === email.trim().toLowerCase());
  const hash = account ? await derive(password, fromHex(account.salt)) : await derive(password, new Uint8Array(16));
  if (!account || !timingSafeEqual(hash, account.hash)) throw new Error("E-mail ou senha incorretos.");
  sessionStore.set({ userId: account.id });
  return account;
}

export function signOutLocal() {
  sessionStore.set(null);
}

export function updateLocalAccount(id: string, patch: Partial<Pick<LocalAccount, "name">>) {
  accountsStore.update((list) => list.map((a) => (a.id === id ? { ...a, ...patch } : a)));
}

export function deleteLocalAccount(id: string) {
  accountsStore.update((list) => list.filter((a) => a.id !== id));
  sessionStore.set(null);
}
