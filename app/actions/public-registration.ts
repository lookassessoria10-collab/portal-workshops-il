"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { publicRegistrationSchema, makeProtocol, normalizeEmail, normalizeWhatsapp } from "@/lib/domain/registration";
import { isRegistrationOpen } from "@/lib/domain/workshop";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export type PublicRegistrationState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function submitPublicRegistration(
  _previous: PublicRegistrationState,
  formData: FormData
): Promise<PublicRegistrationState> {
  const rawAnswers: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("answer:")) {
      rawAnswers[key.replace("answer:", "")] = String(value);
    }
  }

  const parsed = publicRegistrationSchema.safeParse({
    workshopId: formData.get("workshopId"),
    fullName: formData.get("fullName"),
    whatsapp: formData.get("whatsapp"),
    email: formData.get("email"),
    profession: formData.get("profession"),
    specialty: formData.get("specialty"),
    companyName: formData.get("companyName"),
    instagramProfile: formData.get("instagramProfile"),
    city: formData.get("city"),
    state: formData.get("state"),
    source: formData.get("source"),
    privacyAccepted: formData.get("privacyAccepted") === "on",
    marketingAccepted: formData.get("marketingAccepted") === "on",
    honeypot: formData.get("companyWebsite") ?? "",
    answers: rawAnswers
  });

  if (!parsed.success) {
    return {
      message: "Revise os campos indicados para continuar.",
      fieldErrors: parsed.error.flatten().fieldErrors
    };
  }

  const supabase = createSupabaseAdminClient();
  const input = parsed.data;
  const normalizedWhatsapp = normalizeWhatsapp(input.whatsapp);
  const normalizedEmail = normalizeEmail(input.email);

  const { data: workshop, error: workshopError } = await supabase
    .from("workshops")
    .select("id,title,slug,status,capacity,registrationOpensAt,registrationClosesAt,registrationLimit,waitlistEnabled")
    .eq("id", input.workshopId)
    .single();

  if (workshopError || !workshop) return { message: "Workshop não encontrado ou indisponível." };
  if (
    !isRegistrationOpen({
      status: workshop.status,
      registrationOpensAt: workshop.registrationOpensAt,
      registrationClosesAt: workshop.registrationClosesAt
    })
  ) {
    return { message: "As inscrições para este workshop não estão abertas." };
  }

  const { data: duplicate } = await supabase
    .from("registrations")
    .select("id")
    .eq("workshopId", input.workshopId)
    .eq("normalizedWhatsapp", normalizedWhatsapp)
    .is("archivedAt", null)
    .maybeSingle();

  if (duplicate) {
    return { message: "Já existe uma inscrição ativa para este WhatsApp neste workshop." };
  }

  const [receivedResult, confirmedResult] = await Promise.all([
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("workshopId", input.workshopId)
      .is("archivedAt", null),
    supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("workshopId", input.workshopId)
      .eq("status", "confirmed")
      .is("archivedAt", null)
  ]);
  if (receivedResult.error || confirmedResult.error) {
    return { message: "Não foi possível verificar as vagas agora. Tente novamente em alguns minutos." };
  }

  const receivedCount = receivedResult.count ?? 0;
  const confirmedCount = confirmedResult.count ?? 0;
  if (workshop.registrationLimit && receivedCount >= workshop.registrationLimit) {
    return { message: "O limite de inscrições foi atingido para este workshop." };
  }
  if (confirmedCount >= workshop.capacity && !workshop.waitlistEnabled) {
    return { message: "As vagas deste workshop já foram preenchidas." };
  }

  const status = confirmedCount >= workshop.capacity ? "waitlisted" : "new";

  const protocol = makeProtocol();
  const now = new Date().toISOString();
  const { data: registration, error } = await supabase
    .from("registrations")
    .insert({
      protocol,
      workshopId: input.workshopId,
      fullName: input.fullName,
      whatsapp: input.whatsapp,
      normalizedWhatsapp,
      email: input.email || null,
      normalizedEmail,
      profession: input.profession,
      specialty: input.specialty || null,
      companyName: input.companyName || null,
      instagramProfile: input.instagramProfile || null,
      city: input.city,
      state: input.state,
      status,
      source: input.source || "portal",
      privacyAcceptedAt: now,
      marketingAcceptedAt: input.marketingAccepted ? now : null
    })
    .select("id,protocol")
    .single();

  if (error || !registration) {
    if (error?.code === "23505") return { message: "Já existe uma inscrição ativa para estes dados." };
    return { message: "Não foi possível concluir a inscrição agora. Tente novamente em alguns minutos." };
  }

  const answerRows = Object.entries(input.answers)
    .filter(([, answer]) => answer !== "" && answer !== null && answer !== undefined)
    .map(([fieldId, answer]) => ({
      registrationId: registration.id,
      formFieldId: fieldId,
      answerText: typeof answer === "string" ? answer : null,
      answerJson: typeof answer === "string" ? null : answer
    }));
  if (answerRows.length) await supabase.from("registrationAnswers").insert(answerRows);

  await supabase.from("registrationStatusHistory").insert({
    registrationId: registration.id,
    previousStatus: null,
    newStatus: status,
    note: "Inscrição criada pelo formulário público."
  });

  if (workshop.registrationLimit && receivedCount + 1 >= workshop.registrationLimit) {
    const { error: closeError } = await supabase
      .from("workshops")
      .update({
        status: "registrationClosed",
        updatedAt: new Date().toISOString()
      })
      .eq("id", workshop.id);
    if (closeError) console.error("[submitPublicRegistration] failed to close registrations", closeError);
  }

  revalidatePath("/");
  revalidatePath("/workshops");
  revalidatePath(`/workshops/${workshop.slug}`);

  redirect(`/inscricao-recebida/${registration.protocol}`);
}
