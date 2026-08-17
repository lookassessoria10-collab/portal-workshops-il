import { createSupabaseAdminClient } from "@/lib/supabase/server";

export type WorkshopRegistrationCount = {
  receivedCount: number;
  confirmedCount: number;
};

type WorkshopCountRow = {
  id: string;
  registrations: Array<{ count: number }> | { count: number } | null;
};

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
      .is("registrations.archivedAt", null),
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

function readEmbeddedCount(value: WorkshopCountRow["registrations"]) {
  if (Array.isArray(value)) return Number(value[0]?.count ?? 0);
  return Number(value?.count ?? 0);
}
