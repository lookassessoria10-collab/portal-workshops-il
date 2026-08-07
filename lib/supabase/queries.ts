import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isRegistrationOpen } from "@/lib/domain/workshop";
import type { PublicWorkshop } from "@/lib/supabase/types";

const publicWorkshopSelect = `
  id,title,slug,shortDescription,fullDescription,format,coverUrl,coverStoragePath,coverWidth,coverHeight,coverAlt,startsAt,endsAt,
  registrationOpensAt,registrationClosesAt,capacity,registrationLimit,lastSpotsThreshold,
  waitlistEnabled,publicCapacityEnabled,certificateEnabled,featured,status,scheduleContent,
  targetAudience,prerequisites,participantInstructions,
  category:categories(id,name,slug,colorToken),
  unit:units(id,name,city,state,address),
  venue:venues(id,name,city,state,address,mapsUrl),
  instructors:workshopInstructors(roleLabel,displayOrder,instructor:instructors(id,fullName,jobTitle,specialty,bio,photoUrl,instagramUrl))
`;

export async function getPublicWorkshops(filters?: {
  featured?: boolean;
  search?: string;
  city?: string;
  unit?: string;
  category?: string;
  format?: string;
  month?: string;
  openOnly?: boolean;
}) {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("workshops")
    .select(publicWorkshopSelect)
    .in("status", ["published", "registrationClosed", "soldOut", "completed", "cancelled"])
    .order("startsAt", { ascending: true });

  if (filters?.featured) query = query.eq("featured", true);

  const { data, error } = await query;
  if (error) throw error;
  let workshops = (data ?? []) as unknown as PublicWorkshop[];

  const search = filters?.search?.trim().toLowerCase();
  const city = filters?.city?.trim().toLowerCase();
  const unit = filters?.unit?.trim().toLowerCase();
  const category = filters?.category?.trim().toLowerCase();

  if (search) {
    workshops = workshops.filter((workshop) => {
      const haystack = [
        workshop.title,
        workshop.shortDescription,
        workshop.fullDescription,
        workshop.category?.name,
        workshop.category?.slug,
        workshop.unit?.city,
        workshop.unit?.name,
        workshop.venue?.name,
        ...(workshop.instructors?.map((item) => item.instructor?.fullName) ?? [])
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(search);
    });
  }

  if (city) workshops = workshops.filter((workshop) => workshop.unit?.city?.toLowerCase().includes(city) || workshop.venue?.city?.toLowerCase().includes(city));
  if (unit) workshops = workshops.filter((workshop) => workshop.unit?.name?.toLowerCase().includes(unit));
  if (category) workshops = workshops.filter((workshop) => workshop.category?.slug?.toLowerCase() === category || workshop.category?.name?.toLowerCase().includes(category));
  if (filters?.format) workshops = workshops.filter((workshop) => workshop.format === filters.format);
  if (filters?.month) {
    workshops = workshops.filter((workshop) => {
      const date = new Date(workshop.startsAt);
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      return month === filters.month;
    });
  }
  if (filters?.openOnly) {
    workshops = workshops.filter((workshop) =>
      isRegistrationOpen({
        status: workshop.status as never,
        registrationOpensAt: workshop.registrationOpensAt,
        registrationClosesAt: workshop.registrationClosesAt
      })
    );
  }

  return workshops;
}

export async function getPublicWorkshopBySlug(slug: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("workshops")
    .select(publicWorkshopSelect)
    .eq("slug", slug)
    .in("status", ["published", "registrationClosed", "soldOut", "completed", "cancelled"])
    .single();
  if (error) return null;
  return data as unknown as PublicWorkshop;
}

export async function getPublicFilterOptions() {
  const supabase = await createSupabaseServerClient();
  const [{ data: categories, error: categoriesError }, { data: units, error: unitsError }] = await Promise.all([
    supabase.from("categories").select("name,slug").eq("isActive", true).order("name", { ascending: true }),
    supabase.from("units").select("city").eq("isActive", true).order("city", { ascending: true })
  ]);
  if (categoriesError) throw categoriesError;
  if (unitsError) throw unitsError;

  const cities = Array.from(new Set((units ?? []).map((unit) => unit.city).filter(Boolean)));
  return {
    categories: categories ?? [],
    cities
  };
}

export async function getWorkshopFormFields(workshopId: string) {
  const builtInFieldKeys = [
    "fullName",
    "whatsapp",
    "email",
    "profession",
    "specialty",
    "companyName",
    "relatedUnit",
    "consultantName",
    "instagramProfile",
    "professionalCouncil",
    "councilNumber",
    "city",
    "state",
    "source"
  ];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("formFields")
    .select("*")
    .eq("workshopId", workshopId)
    .eq("isActive", true)
    .not("fieldKey", "in", `(${builtInFieldKeys.join(",")})`)
    .order("displayOrder", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
