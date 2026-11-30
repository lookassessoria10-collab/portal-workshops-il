import { getAudienceEnvironment } from "@/lib/audience/config";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import type { AdKind, AdPlacement } from "@/lib/ads/placements";

export type AdminAd = {
  id: string;
  name: string;
  advertiser: string;
  kind: AdKind;
  placement: AdPlacement;
  headline: string | null;
  body: string | null;
  ctaLabel: string | null;
  targetUrl: string;
  imageUrl: string | null;
  imageAlt: string | null;
  workshopId: string | null;
  startsAt: string;
  endsAt: string | null;
  status: "active" | "paused" | "archived";
  weight: number;
  createdAt: string;
};

const adminColumns =
  "id,name,advertiser,kind,placement,headline,body,ctaLabel,targetUrl,imageUrl,imageAlt,workshopId,startsAt,endsAt,status,weight,createdAt";

// "unavailable" = estrutura de anúncios ainda não instalada (migração 006) ou consulta falhou.
export async function listAdminAds(): Promise<{ ads: AdminAd[]; unavailable: boolean }> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.from("adCampaigns").select(adminColumns).order("createdAt", { ascending: false }).limit(500);
    if (error) return { ads: [], unavailable: true };
    return { ads: (data ?? []) as AdminAd[], unavailable: false };
  } catch {
    return { ads: [], unavailable: true };
  }
}

export async function getAdminAd(id: string) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.from("adCampaigns").select(adminColumns).eq("id", id).maybeSingle();
  if (error) return null;
  return (data as AdminAd | null) ?? null;
}

export async function getAdPerformance(start: string, end: string) {
  const result = new Map<string, { impressions: number; clicks: number }>();
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("ad_performance_report", {
      p_environment: getAudienceEnvironment(),
      p_start: start,
      p_end: end
    });
    if (error) return { stats: result, unavailable: true };
    for (const row of (data ?? []) as Array<{ adId: string; impressions: number; clicks: number }>) {
      result.set(row.adId, { impressions: Number(row.impressions), clicks: Number(row.clicks) });
    }
    return { stats: result, unavailable: false };
  } catch {
    return { stats: result, unavailable: true };
  }
}

export async function listWorkshopOptionsForAds() {
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("workshops")
    .select("id,title,startsAt,status")
    .not("status", "in", "(draft,archived)")
    .order("startsAt", { ascending: false })
    .limit(200);
  return (data ?? []).map((workshop) => ({
    id: workshop.id as string,
    label: `${workshop.title} · ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", dateStyle: "short" }).format(new Date(workshop.startsAt as string))}`
  }));
}
