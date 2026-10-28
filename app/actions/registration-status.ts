"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import {
  canTransitionRegistrationStatus,
  type RegistrationStatus
} from "@/lib/domain/registration";
import { occupiesRegistrationSeat } from "@/lib/domain/registration-status";
import { getSelectedWorkshopShifts } from "@/lib/domain/workshop-shifts";
import { reopenWorkshopIfSeatReleased } from "@/lib/supabase/registration-counts";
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
    shiftSelectionEnabled?: boolean | null;
    shiftOptions?: unknown;
  } | Array<{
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
    const supabase = createSupabaseAdminClient();

    const { data, error: registrationError } = await supabase
      .from("registrations")
      .select("id,status,workshopId,selectedShift,workshop:workshops(shiftSelectionEnabled,shiftOptions)")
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

    const nextStatus = requestedStatus;
    const releasesSeat = occupiesRegistrationSeat(registration.status) && !occupiesRegistrationSeat(nextStatus);
    let resultMessage: string | undefined;
    const historyNote = note || null;
    const linkedWorkshop = registration.workshop;
    const workshop = Array.isArray(linkedWorkshop) ? linkedWorkshop[0] : linkedWorkshop;

    if (requestedStatus === "confirmed") {
      if (!workshop) {
        return { ok: false, message: "Workshop da inscrição não encontrado." };
      }

      const shifts = getSelectedWorkshopShifts(
        workshop.shiftSelectionEnabled,
        workshop.shiftOptions,
        registration.selectedShift
      );
      if (workshop.shiftSelectionEnabled && !shifts.length) {
        return { ok: false, message: "Escolha um turno disponível antes de confirmar este contato." };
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

    if (releasesSeat) {
      try {
        const reopened = await reopenWorkshopIfSeatReleased(supabase, registration.workshopId);
        resultMessage = reopened
          ? "Vaga liberada. As inscrições do workshop foram reabertas automaticamente."
          : resultMessage ?? "Vaga liberada no limite de inscrições do workshop.";
      } catch (seatError) {
        console.error("[updateRegistrationStatusWithWaitlistAction] seat release failed", seatError);
      }
    }

    revalidatePath("/");
    revalidatePath("/workshops");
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
