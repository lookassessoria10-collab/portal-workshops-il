import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getWorkshopRegistrationCounts } from "@/lib/supabase/registration-counts";

export async function getDashboardData() {
  const supabase = createSupabaseAdminClient();
  const now = new Date().toISOString();
  const [workshops, newRegistrations, confirmed, waitlisted] = await Promise.all([
    supabase.from("workshops").select("id,title,startsAt,status,capacity").gte("startsAt", now).order("startsAt").limit(6),
    supabase.from("registrations").select("id", { count: "exact", head: true }).in("status", ["new", "awaitingContact"]),
    supabase.from("registrations").select("id", { count: "exact", head: true }).eq("status", "confirmed"),
    supabase.from("registrations").select("id", { count: "exact", head: true }).eq("status", "waitlisted")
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
    .select("id,title,slug,status,startsAt,capacity,registrationLimit,unitName,locationName,unit:units(name,city)")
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

export async function getAdminRegistrationList(workshopId?: string) {
  const supabase = createSupabaseAdminClient();
  let query = supabase
    .from("registrations")
    .select("id,protocol,fullName,whatsapp,email,profession,city,status,source,lastContactAt,checkedInAt,createdAt,workshop:workshops(id,title)")
    .order("createdAt", { ascending: false })
    .limit(100);
  if (workshopId) query = query.eq("workshopId", workshopId);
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
