"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { recordRegistrationCompleted } from "@/lib/audience/server";
import { publicRegistrationSchema, makeProtocol, normalizeEmail, normalizeWhatsapp } from "@/lib/domain/registration";
import { findWorkshopShiftOption, getActiveWorkshopShiftLabels, getSelectedWorkshopShifts, getShiftOccupancyLabels } from "@/lib/domain/workshop-shifts";
import { isRegistrationOpen } from "@/lib/domain/workshop";
import { seatReleasingStatusFilter } from "@/lib/supabase/registration-counts";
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
    selectedShift: String(formData.get("selectedShift") ?? ""),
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
    .select("id,title,slug,status,capacity,registrationOpensAt,registrationClosesAt,registrationLimit,waitlistEnabled,shiftSelectionEnabled,shiftOptions")
    .eq("id", input.workshopId)
    .single();

  if (workshopError || !workshop) return { message: "Workshop não encontrado ou indisponível." };
  const shiftOptions = getActiveWorkshopShiftLabels(workshop.shiftSelectionEnabled, workshop.shiftOptions);
  const selectedShift = input.selectedShift?.trim() ?? "";
  const selectedShiftOption = findWorkshopShiftOption(workshop.shiftSelectionEnabled, workshop.shiftOptions, selectedShift);
  if (workshop.shiftSelectionEnabled && (!selectedShift || !shiftOptions.includes(selectedShift) || !selectedShiftOption)) {
    return { message: "Escolha um turno disponível para continuar." };
  }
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
      .is("archivedAt", null)
      .not("status", "in", seatReleasingStatusFilter),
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
  const selectedShifts = getSelectedWorkshopShifts(workshop.shiftSelectionEnabled, workshop.shiftOptions, selectedShift);
  let capacityReached = selectedShifts.length ? false : confirmedCount >= workshop.capacity;
  for (const shift of selectedShifts) {
    const { count, error } = await supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("workshopId", input.workshopId)
      .in("selectedShift", getShiftOccupancyLabels(shift.label))
      .eq("status", "confirmed")
      .is("archivedAt", null);
    if (error) return { message: "Não foi possível verificar as vagas agora. Tente novamente em alguns minutos." };
    if ((count ?? 0) >= (shift.capacity ?? workshop.capacity)) capacityReached = true;
  }
  if (capacityReached && !workshop.waitlistEnabled) {
    return { message: selectedShiftOption ? "As vagas de um dos turnos selecionados já foram preenchidas." : "As vagas deste workshop já foram preenchidas." };
  }

  const status = capacityReached ? "waitlisted" : "new";

  const protocol = makeProtocol();
  const now = new Date().toISOString();
  const { data: registration, error } = await supabase
    .from("registrations")
    .insert({
      protocol,
      workshopId: input.workshopId,
      selectedShift: workshop.shiftSelectionEnabled ? selectedShift : null,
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

  // Audiência: vincula a inscrição gravada à sessão de navegação, depois da resposta ao aluno.
  // Falha ou coleta desligada não afetam a inscrição nem o protocolo.
  try {
    const audienceCookies = (await cookies()).getAll();
    const registrationId = registration.id;
    after(() =>
      recordRegistrationCompleted({ cookies: audienceCookies, workshopId: workshop.id, registrationId }).catch(() => undefined)
    );
  } catch (audienceError) {
    console.warn("[submitPublicRegistration] audiência indisponível", audienceError);
  }

  redirect(`/inscricao-recebida/${registration.protocol}`);
}
