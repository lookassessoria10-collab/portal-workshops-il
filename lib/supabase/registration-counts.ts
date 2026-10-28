import { seatReleasingRegistrationStatuses } from "@/lib/domain/registration-status";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export type WorkshopRegistrationCount = {
  receivedCount: number;
  confirmedCount: number;
};

type WorkshopCountRow = {
  id: string;
  registrations: Array<{ count: number }> | { count: number } | null;
};

type SupabaseAdminClient = ReturnType<typeof createSupabaseAdminClient>;

// Filtro PostgREST para ignorar quem não irá comparecer, cancelados e inválidos.
export const seatReleasingStatusFilter = `(${seatReleasingRegistrationStatuses.join(",")})`;

export async function getWorkshopRegistrationCounts(workshopIds: string[]) {
  const counts = new Map<string, WorkshopRegistrationCount>();
  const uniqueIds = Array.from(new Set(workshopIds.filter(Boolean)));

  for (const id of uniqueIds) {
    counts.set(id, { receivedCount: 0, confirmedCount: 0 });
  }
  if (uniqueIds.length === 0) return counts;

  const supabase = createSupabaseAdminClient();
  const [receivedResult, confirmedResult] = await Promise.all([
    supabase
      .from("workshops")
      .select("id,registrations(count)")
      .in("id", uniqueIds)
      .is("registrations.archivedAt", null)
      .not("registrations.status", "in", seatReleasingStatusFilter),
    supabase
      .from("workshops")
      .select("id,registrations(count)")
      .in("id", uniqueIds)
      .eq("registrations.status", "confirmed")
      .is("registrations.archivedAt", null)
  ]);

  if (receivedResult.error) throw receivedResult.error;
  if (confirmedResult.error) throw confirmedResult.error;

  for (const row of receivedResult.data as unknown as WorkshopCountRow[]) {
    const current = counts.get(row.id) ?? { receivedCount: 0, confirmedCount: 0 };
    counts.set(row.id, { ...current, receivedCount: readEmbeddedCount(row.registrations) });
  }
  for (const row of confirmedResult.data as unknown as WorkshopCountRow[]) {
    const current = counts.get(row.id) ?? { receivedCount: 0, confirmedCount: 0 };
    counts.set(row.id, { ...current, confirmedCount: readEmbeddedCount(row.registrations) });
  }

  return counts;
}

export async function countSeatOccupyingRegistrations(supabase: SupabaseAdminClient, workshopId: string) {
  const { count, error } = await supabase
    .from("registrations")
    .select("id", { count: "exact", head: true })
    .eq("workshopId", workshopId)
    .is("archivedAt", null)
    .not("status", "in", seatReleasingStatusFilter);
  if (error) throw error;
  return count ?? 0;
}

// Reabre as inscrições quando um inscrito libera a vaga de um workshop que foi
// fechado automaticamente por ter atingido o limite de inscrições.
export async function reopenWorkshopIfSeatReleased(supabase: SupabaseAdminClient, workshopId: string) {
  const { data: workshop, error } = await supabase
    .from("workshops")
    .select("id,slug,status,registrationLimit,registrationClosesAt")
    .eq("id", workshopId)
    .single();
  if (error || !workshop) return false;
  if (workshop.status !== "registrationClosed" || !workshop.registrationLimit) return false;
  if (workshop.registrationClosesAt && new Date(workshop.registrationClosesAt) < new Date()) return false;

  const occupiedCount = await countSeatOccupyingRegistrations(supabase, workshopId);
  // Só reabre se o limite estava atingido antes desta liberação (fechamento automático).
  if (occupiedCount >= workshop.registrationLimit || occupiedCount + 1 < workshop.registrationLimit) return false;

  const { error: reopenError } = await supabase
    .from("workshops")
    .update({ status: "published", updatedAt: new Date().toISOString() })
    .eq("id", workshopId)
    .eq("status", "registrationClosed");
  if (reopenError) {
    console.error("[reopenWorkshopIfSeatReleased] failed to reopen registrations", reopenError);
    return false;
  }
  return true;
}

function readEmbeddedCount(value: WorkshopCountRow["registrations"]) {
  if (Array.isArray(value)) return Number(value[0]?.count ?? 0);
  return Number(value?.count ?? 0);
}
