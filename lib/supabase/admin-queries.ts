import { getShiftOccupancyLabels } from "@/lib/domain/workshop-shifts";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getWorkshopRegistrationCounts } from "@/lib/supabase/registration-counts";

export async function getDashboardData() {
  const supabase = createSupabaseAdminClient();
  const now = new Date().toISOString();
  const [workshops, newRegistrations, confirmed, waitlisted] = await Promise.all([
    supabase.from("workshops").select("id,title,startsAt,status,capacity").gte("startsAt", now).order("startsAt").limit(6),
    supabase.from("registrations").select("id", { count: "exact", head: true }).in("status", ["new", "awaitingContact"]).is("archivedAt", null),
    supabase.from("registrations").select("id", { count: "exact", head: true }).eq("status", "confirmed").is("archivedAt", null),
    supabase.from("registrations").select("id", { count: "exact", head: true }).eq("status", "waitlisted").is("archivedAt", null)
  ]);
  return {
    workshops: workshops.data ?? [],
    pendingContacts: newRegistrations.count ?? 0,
    confirmed: confirmed.count ?? 0,
    waitlisted: waitlisted.count ?? 0
  };
}

export async function getAdminWorkshops() {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("workshops")
    .select("id,title,slug,status,startsAt,capacity,registrationLimit,shiftSelectionEnabled,shiftOptions,unitName,locationName,unit:units(name,city)")
    .neq("status", "archived")
    .order("startsAt", { ascending: false });
  if (error) throw error;
  const workshops = data ?? [];
  const counts = await getWorkshopRegistrationCounts(workshops.map((workshop) => workshop.id));
  return workshops.map((workshop) => ({
    ...workshop,
    ...(counts.get(workshop.id) ?? { receivedCount: 0, confirmedCount: 0 })
  }));
}

export async function getAdminRegistrationList(workshopId?: string, searchTerm?: string, selectedShift?: string, status?: string) {
  const supabase = createSupabaseAdminClient();
  let query = supabase
    .from("registrations")
    .select("id,protocol,fullName,whatsapp,email,profession,city,state,selectedShift,status,source,lastContactAt,checkedInAt,createdAt,workshop:workshops(id,title,startsAt,locationName,unitName,venue:venues(name,address),shiftSelectionEnabled,shiftOptions)")
    .is("archivedAt", null)
    .order("createdAt", { ascending: false })
    .limit(1000);
  if (workshopId) query = query.eq("workshopId", workshopId);
  if (selectedShift) query = query.in("selectedShift", getShiftOccupancyLabels(selectedShift));
  if (status) query = query.eq("status", status);
  const normalizedSearch = searchTerm?.trim().replace(/[%_]/g, "") ?? "";
  if (normalizedSearch) {
    const phoneDigits = normalizedSearch.replace(/\D/g, "");
    query = phoneDigits.length >= 3
      ? query.ilike("normalizedWhatsapp", `%${phoneDigits}%`)
      : query.ilike("fullName", `%${normalizedSearch}%`);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getAuxiliaryData() {
  const supabase = createSupabaseAdminClient();
  const categories = await supabase.from("categories").select("id,name").eq("isActive", true).order("name");
  return {
    categories: categories.data ?? []
  };
}
