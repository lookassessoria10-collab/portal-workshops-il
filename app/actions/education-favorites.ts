"use server";

// Favoritos do aluno. Grava com o cliente DO USUÁRIO: a RLS só permite a própria linha e
// somente para experiências publicadas que ele pode ver.
import { revalidatePath } from "next/cache";
import { requireEducationStudent } from "@/lib/education/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function setFavoriteAction(experienceId: string, favorite: boolean): Promise<{ ok: boolean }> {
  if (typeof experienceId !== "string" || !UUID.test(experienceId) || typeof favorite !== "boolean") return { ok: false };
  const context = await requireEducationStudent();
  const supabase = await createSupabaseServerClient();
  const table = supabase.from("educationFavorites");
  const { error } = favorite
    ? await table.insert({ userId: context.userId, experienceId })
    : await table.delete().eq("userId", context.userId).eq("experienceId", experienceId);
  // 23505: já era favorita (dois cliques ou outra aba) — o resultado desejado já existe.
  if (error && !(favorite && error.code === "23505")) return { ok: false };
  revalidatePath("/educacao", "layout");
  return { ok: true };
}
