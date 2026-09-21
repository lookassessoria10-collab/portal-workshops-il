"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import {
  canConfirmWithinCapacity,
  canTransitionRegistrationStatus,
  type RegistrationStatus
} from "@/lib/domain/registration";
import { getSelectedWorkshopShifts, getShiftOccupancyLabels } from "@/lib/domain/workshop-shifts";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

type RegistrationStatusActionResult =
  | { ok: true; status: RegistrationStatus; message?: string }
  | { ok: false; status?: RegistrationStatus; message: string };

type RegistrationWithWorkshop = {
  id: string;
  status: RegistrationStatus;
  workshopId: string;
  selectedShift: string | null;
  workshop: {
    capacity: number;
    waitlistEnabled?: boolean | null;
    shiftSelectionEnabled?: boolean | null;
    shiftOptions?: unknown;
  } | Array<{
    capacity: number;
    waitlistEnabled?: boolean | null;
    shiftSelectionEnabled?: boolean | null;
    shiftOptions?: unknown;
  }> | null;
};

const cancelledStatuses = new Set<RegistrationStatus>([
  "cancelledByParticipant",
  "cancelledByTeam",
  "absent"
]);

export async function updateRegistrationStatusWithWaitlistAction(
  formData: FormData
): Promise<RegistrationStatusActionResult> {
  try {
    const profile = await requireProfile("manageRegistrations");
    const registrationId = String(formData.get("registrationId") ?? "");
    const requestedStatus = String(formData.get("status") ?? "") as RegistrationStatus;
    const note = String(formData.get("note") ?? "").trim();
    const override = formData.get("overrideCapacity") === "on";
    const supabase = createSupabaseAdminClient();

    const { data, error: registrationError } = await supabase
      .from("registrations")
      .select("id,status,workshopId,selectedShift,workshop:workshops(capacity,waitlistEnabled,shiftSelectionEnabled,shiftOptions)")
      .eq("id", registrationId)
      .is("archivedAt", null)
      .single();

    if (registrationError || !data) {
      return { ok: false, message: "Inscrição não encontrada." };
    }

    const registration = data as RegistrationWithWorkshop;
    if (!canTransitionRegistrationStatus(registration.status, requestedStatus)) {
      return {
        ok: false,
        message: "Essa inscrição precisa ser reaberta como Nova antes de seguir para outra etapa."
      };
    }

    let nextStatus = requestedStatus;
    let resultMessage: string | undefined;
    let historyNote = note || null;
    const linkedWorkshop = registration.workshop;
    const workshop = Array.isArray(linkedWorkshop) ? linkedWorkshop[0] : linkedWorkshop;

    if (requestedStatus === "confirmed") {
      if (!workshop?.capacity) {
        return { ok: false, message: "Capacidade do workshop não encontrada." };
      }

      const shifts = getSelectedWorkshopShifts(
        workshop.shiftSelectionEnabled,
        workshop.shiftOptions,
        registration.selectedShift
      );
      if (workshop.shiftSelectionEnabled && !shifts.length) {
        return { ok: false, message: "Escolha um turno disponível antes de confirmar este contato." };
      }

      for (const shift of shifts.length ? shifts : [null]) {
        let query = supabase.from("registrations")
          .select("id", { count: "exact", head: true })
          .eq("workshopId", registration.workshopId)
          .eq("status", "confirmed")
          .is("archivedAt", null)
          .neq("id", registrationId);
        if (shift) query = query.in("selectedShift", getShiftOccupancyLabels(shift.label));

        const { count, error } = await query;
        if (error) {
          console.error("[updateRegistrationStatusWithWaitlistAction] capacity check failed", error);
          return { ok: false, message: "Não foi possível verificar as vagas agora. Tente novamente." };
        }

        const capacity = shift?.capacity ?? workshop.capacity;
        if (!canConfirmWithinCapacity({ confirmedCount: count ?? 0, capacity, override })) {
          const capacityMessage = shift
            ? `A capacidade de confirmados para o turno ${shift.label} foi atingida.`
            : "A capacidade de confirmados foi atingida.";

          if (workshop.waitlistEnabled) {
            nextStatus = "waitlisted";
            resultMessage = `${capacityMessage} O contato foi movido para a Lista de espera.`;
            historyNote = note ? `${note} | ${capacityMessage}` : capacityMessage;
            break;
          }

          return {
            ok: false,
            message: `${capacityMessage} Ative a lista de espera no workshop ou libere uma vaga antes de confirmar.`
          };
        }
      }
    }

    if (registration.status === "confirmed" && cancelledStatuses.has(nextStatus)) {
      resultMessage = "Vaga liberada. Confira a Lista de espera para chamar o próximo contato.";
    }

    const { error: updateError } = await supabase.from("registrations").update({
      status: nextStatus,
      checkedInAt: nextStatus === "present" ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString()
    }).eq("id", registrationId);
    if (updateError) {
      console.error("[updateRegistrationStatusWithWaitlistAction] update failed", updateError);
      return { ok: false, message: "Não foi possível alterar a situação do contato. Tente novamente." };
    }

    const { error: historyError } = await supabase.from("registrationStatusHistory").insert({
      registrationId,
      previousStatus: registration.status,
      newStatus: nextStatus,
      note: historyNote,
      changedBy: profile.id
    });
    if (historyError) {
      console.error("[updateRegistrationStatusWithWaitlistAction] history failed", historyError);
      return { ok: false, message: "A situação foi alterada, mas o histórico não foi salvo. Atualize a página antes de continuar." };
    }

    revalidatePath("/painel");
    revalidatePath("/painel/inscricoes");
    revalidatePath("/painel/workshops");
    revalidatePath(`/painel/workshops/${registration.workshopId}`);

    return { ok: true, status: nextStatus, message: resultMessage };
  } catch (error) {
    console.error("[updateRegistrationStatusWithWaitlistAction] failed", error);
    return { ok: false, message: "Não foi possível alterar a situação do contato. Tente novamente." };
  }
}
