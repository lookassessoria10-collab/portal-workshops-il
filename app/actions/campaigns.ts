"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { type CampaignTemplate, validateCampaignContent } from "@/lib/domain/campaigns";

export async function listCampaignsAction(): Promise<{ templates: CampaignTemplate[]; error?: string }> {
  await requireProfile("openWhatsapp");
  const { data, error } = await createSupabaseAdminClient().from("messageTemplates")
    .select("id,name,eventType,content,updatedAt").eq("isActive", true).order("name");
  if (error) return { templates: [], error: "Não foi possível carregar os modelos salvos. Os modelos padrão continuam disponíveis. Tente atualizar a página." };
  return { templates: data ?? [] };
}

export async function saveCampaignAction(formData: FormData) {
  await requireProfile("manageSettings");
  const parsed = z.object({
    id: z.string().uuid().or(z.literal("")),
    name: z.string().trim().min(2).max(100),
    content: z.string().trim().min(1).max(4000),
    updatedAt: z.string()
  }).safeParse(Object.fromEntries(["id", "name", "content", "updatedAt"].map((key) => [key, String(formData.get(key) ?? "")])));
  if (!parsed.success) return { ok: false as const, message: "Informe um nome de 2 a 100 caracteres e uma mensagem de até 4.000 caracteres." };
  const invalid = validateCampaignContent(parsed.data.content);
  if (invalid) return { ok: false as const, message: invalid };
  const { id, name, content, updatedAt } = parsed.data;
  const supabase = createSupabaseAdminClient();
  const values = { name, content, updatedAt: new Date().toISOString() };
  const query = id
    ? supabase.from("messageTemplates").update(values).eq("id", id).eq("updatedAt", updatedAt).eq("isActive", true)
    : supabase.from("messageTemplates").insert({ ...values, eventType: "campaign", isActive: true, isDefault: false });
  const { data, error } = await query.select("id,name,eventType,content,updatedAt").maybeSingle();
  if (error) return { ok: false as const, message: "Não foi possível salvar. Seu texto foi mantido; tente novamente." };
  if (!data) return { ok: false as const, message: "Este modelo foi alterado por outra pessoa. Atualize a página antes de editar novamente." };
  revalidatePath("/painel/inscricoes");
  return { ok: true as const, template: data as CampaignTemplate, message: "Modelo salvo. Ele já está selecionado nesta tela." };
}
