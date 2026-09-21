"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { makeProtocol, normalizeEmail, normalizeWhatsapp } from "@/lib/domain/registration";
import { findWorkshopShiftOption } from "@/lib/domain/workshop-shifts";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export type AdminAssistedRegistrationState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
};

const adminAssistedRegistrationSchema = z.object({
  workshopId: z.string().uuid("Selecione um workshop."),
  selectedShift: z.string().trim().optional(),
  status: z.enum(["new", "confirmed", "waitlisted"]),
  fullName: z.string().trim().min(3, "Informe o nome completo."),
  whatsapp: z.string().trim().min(10, "Informe o WhatsApp com DDD."),
  email: z.string().trim().email("Informe um e-mail válido.").optional().or(z.literal("")),
  profession: z.string().trim().min(2, "Informe a profissão."),
  city: z.string().trim().min(2, "Informe a cidade."),
  state: z.string().trim().min(2, "Informe o estado.")
});

export async function createAdminAssistedRegistrationAction(
  _previous: AdminAssistedRegistrationState,
  formData: FormData
): Promise<AdminAssistedRegistrationState> {
  const profile = await requireProfile("manageRegistrations");
  const parsed = adminAssistedRegistrationSchema.safeParse({
    workshopId: formData.get("workshopId"),
    selectedShift: String(formData.get("selectedShift") ?? ""),
    status: formData.get("status") || "new",
    fullName: formData.get("fullName"),
    whatsapp: formData.get("whatsapp"),
    email: formData.get("email"),
    profession: formData.get("profession"),
    city: formData.get("city"),
    state: formData.get("state")
  });

  if (!parsed.success) {
    return {
      message: "Revise os campos indicados para cadastrar a inscrição.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const input = parsed.data;
  const supabase = createSupabaseAdminClient();
  const { data: workshop, error: workshopError } = await supabase
    .from("workshops")
    .select("id,title,status,shiftSelectionEnabled,shiftOptions")
    .eq("id", input.workshopId)
    .single();

  if (workshopError || !workshop || workshop.status === "archived") {
    return { message: "Workshop não encontrado ou indisponível para inscrição." };
  }

  const selectedShift = input.selectedShift?.trim() ?? "";
  const shift = workshop.shiftSelectionEnabled
    ? findWorkshopShiftOption(workshop.shiftSelectionEnabled, workshop.shiftOptions, selectedShift)
    : null;
  if (workshop.shiftSelectionEnabled && !shift) {
    return {
      message: "Escolha um turno disponível para cadastrar esta inscrição.",
      fieldErrors: { selectedShift: ["Escolha um turno disponível."] }
    };
  }

  const normalizedWhatsapp = normalizeWhatsapp(input.whatsapp);
  const { data: duplicate, error: duplicateError } = await supabase
    .from("registrations")
    .select("id")
    .eq("workshopId", input.workshopId)
    .eq("normalizedWhatsapp", normalizedWhatsapp)
    .is("archivedAt", null)
    .maybeSingle();

  if (duplicateError) {
    console.error("[createAdminAssistedRegistrationAction] duplicate check failed", duplicateError);
    return { message: "Não foi possível verificar duplicidade agora. Tente novamente." };
  }
  if (duplicate) {
    return { message: "Já existe uma inscrição ativa para este WhatsApp neste workshop." };
  }

  const now = new Date().toISOString();
  const protocol = makeProtocol();
  const { data: registration, error: insertError } = await supabase
    .from("registrations")
    .insert({
      protocol,
      workshopId: input.workshopId,
      selectedShift: workshop.shiftSelectionEnabled ? shift?.label ?? null : null,
      fullName: input.fullName,
      whatsapp: input.whatsapp,
      normalizedWhatsapp,
      email: input.email || null,
      normalizedEmail: normalizeEmail(input.email),
      profession: input.profession,
      city: input.city,
      state: input.state,
      status: input.status,
      source: "admin",
      privacyAcceptedAt: now,
      marketingAcceptedAt: null
    })
    .select("id,protocol")
    .single();

  if (insertError || !registration) {
    if (insertError?.code === "23505") return { message: "Já existe uma inscrição ativa com estes dados." };
    console.error("[createAdminAssistedRegistrationAction] insert failed", insertError);
    return { message: "Não foi possível cadastrar a inscrição agora. Tente novamente." };
  }

  const { error: historyError } = await supabase.from("registrationStatusHistory").insert({
    registrationId: registration.id,
    previousStatus: null,
    newStatus: input.status,
    note: "Inscrição criada manualmente pelo painel administrativo.",
    changedBy: profile.id
  });
  if (historyError) console.warn("[createAdminAssistedRegistrationAction] history failed", historyError);

  revalidatePath("/painel");
  revalidatePath("/painel/inscricoes");
  revalidatePath("/painel/workshops");
  revalidatePath(`/painel/workshops/${input.workshopId}`);

  return {
    ok: true,
    message: `Inscrição ${registration.protocol} cadastrada em ${workshop.title}.`
  };
}
