"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  accountsStore,
  createLocalAccount,
  deleteLocalAccount,
  sessionStore,
  signInLocal,
  signOutLocal,
  updateLocalAccount,
} from "@/lib/auth/local";
import { useLocalStore } from "@/lib/store/local-store";
import { clearLocalData } from "@/lib/store";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

export type AuthMode = "local" | "supabase";
export type AuthStatus = "loading" | "authenticated" | "anonymous";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthResult {
  ok: boolean;
  message?: string;
}

interface AuthApi {
  mode: AuthMode;
  status: AuthStatus;
  user: AuthUser | null;
  signUp(input: { name: string; email: string; password: string }): Promise<AuthResult>;
  signIn(input: { email: string; password: string }): Promise<AuthResult>;
  signOut(): Promise<void>;
  updateName(name: string): Promise<AuthResult>;
  deleteAccount(): Promise<AuthResult>;
}

const AuthContext = createContext<AuthApi | null>(null);

const message = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir. Tente novamente.");

function useLocalAuth(): AuthApi {
  const session = useLocalStore(sessionStore);
  const accounts = useLocalStore(accountsStore);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const account = session ? accounts.find((a) => a.id === session.userId) : undefined;
  const user = account ? { id: account.id, name: account.name, email: account.email, createdAt: account.createdAt } : null;

  return {
    mode: "local",
    status: !hydrated ? "loading" : user ? "authenticated" : "anonymous",
    user,
    async signUp({ name, email, password }) {
      try {
        await createLocalAccount(name, email, password);
        return { ok: true };
      } catch (e) {
        return { ok: false, message: message(e) };
      }
    },
    async signIn({ email, password }) {
      try {
        await signInLocal(email, password);
        return { ok: true };
      } catch (e) {
        return { ok: false, message: message(e) };
      }
    },
    async signOut() {
      signOutLocal();
    },
    async updateName(name) {
      if (!user) return { ok: false, message: "Sessão expirada." };
      updateLocalAccount(user.id, { name: name.trim() });
      return { ok: true };
    },
    async deleteAccount() {
      if (!user) return { ok: false, message: "Sessão expirada." };
      deleteLocalAccount(user.id);
      clearLocalData();
      return { ok: true };
    },
  };
}

function useSupabaseAuth(): AuthApi {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    const apply = (session: Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"]) => {
      if (session?.user) {
        const u = session.user;
        setUser({
          id: u.id,
          email: u.email ?? "",
          name: typeof u.user_metadata?.name === "string" ? u.user_metadata.name : (u.email ?? "").split("@")[0],
          createdAt: u.created_at,
        });
        setToken(session.access_token);
        setStatus("authenticated");
      } else {
        setUser(null);
        setToken(null);
        setStatus("anonymous");
      }
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session)).catch(() => setStatus("anonymous"));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session));
    return () => data.subscription.unsubscribe();
  }, []);

  const supabase = getSupabase();
  return {
    mode: "supabase",
    status,
    user,
    async signUp({ name, email, password }) {
      if (!supabase) return { ok: false, message: "Supabase não configurado." };
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { name: name.trim() } },
      });
      if (error) return { ok: false, message: error.message };
      if (!data.session) return { ok: true, message: "Enviamos um e-mail de confirmação. Confirme para entrar." };
      return { ok: true };
    },
    async signIn({ email, password }) {
      if (!supabase) return { ok: false, message: "Supabase não configurado." };
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      return error ? { ok: false, message: "E-mail ou senha incorretos." } : { ok: true };
    },
    async signOut() {
      await supabase?.auth.signOut();
    },
    async updateName(name) {
      if (!supabase) return { ok: false, message: "Supabase não configurado." };
      const { error } = await supabase.auth.updateUser({ data: { name: name.trim() } });
      if (error) return { ok: false, message: error.message };
      setUser((u) => (u ? { ...u, name: name.trim() } : u));
      return { ok: true };
    },
    async deleteAccount() {
      if (!token) return { ok: false, message: "Sessão expirada." };
      try {
        const res = await fetch("/api/account", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          return { ok: false, message: body.error ?? "Não foi possível excluir a conta." };
        }
        await supabase?.auth.signOut();
        clearLocalData();
        return { ok: true };
      } catch {
        return { ok: false, message: "Servidor indisponível. Tente novamente." };
      }
    },
  };
}

function LocalAuthProvider({ children }: { children: ReactNode }) {
  const api = useLocalAuth();
  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

function SupabaseAuthProvider({ children }: { children: ReactNode }) {
  const api = useSupabaseAuth();
  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return isSupabaseConfigured() ? (
    <SupabaseAuthProvider>{children}</SupabaseAuthProvider>
  ) : (
    <LocalAuthProvider>{children}</LocalAuthProvider>
  );
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>.");
  return ctx;
}
