import type { MetadataRoute } from "next";
import { getPublicWorkshops } from "@/lib/supabase/queries";
import type { PublicWorkshop } from "@/lib/supabase/types";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  let workshops: PublicWorkshop[] = [];
  try {
    workshops = await getPublicWorkshops();
  } catch {
    workshops = [];
  }
  return [
    { url: `${baseUrl}/`, lastModified: new Date() },
    { url: `${baseUrl}/politica-de-privacidade`, lastModified: new Date() },
    { url: `${baseUrl}/educacao`, lastModified: new Date() },
    ...workshops.map((workshop) => ({
      url: `${baseUrl}/workshops/${workshop.slug}`,
      lastModified: new Date(workshop.startsAt)
    }))
  ];
}
