import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/**
 * DELETE /api/account — exclusão de conta (LGPD) no modo Supabase.
 * Valida o token do próprio usuário e usa a chave secreta apenas no servidor.
 * Os dados ligados ao usuário são apagados em cascata (supabase/schema.sql).
 */
export async function DELETE(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: "Exclusão online indisponível: Supabase não configurado no servidor." }, { status: 503 });
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
  if (deleteError) return NextResponse.json({ error: "Não foi possível excluir a conta." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
