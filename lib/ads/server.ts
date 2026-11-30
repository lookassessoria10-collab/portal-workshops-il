import { AUDIENCE_RATE_LIMIT_PER_MINUTE, type AudienceEnvironment } from "@/lib/audience/config";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { selectAdsForPage, type AdPlacement, type PublicAd } from "@/lib/ads/placements";

const publicAdColumns =
  "id,advertiser,kind,placement,headline,body,ctaLabel,targetUrl,imageUrl,imageAlt,workshopId,weight";

// Anúncios no ar para os espaços de uma página, já sorteados por peso.
// Qualquer falha (inclusive a migração 006 ainda não aplicada) resulta em espaços vazios:
// a página continua funcionando normalmente, sem anúncio.
export async function getPageAds(
  placements: AdPlacement[],
  options: { workshopId?: string | null } = {}
): Promise<Partial<Record<AdPlacement, PublicAd[]>>> {
  try {
    const supabase = createSupabaseAdminClient();
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from("adCampaigns")
      .select(publicAdColumns)
      .in("placement", placements)
      .eq("status", "active")
      .lte("startsAt", now)
      .or(`endsAt.is.null,endsAt.gt."${now}"`)
      .limit(200);
    if (error) {
      if (error.code !== "42P01" && error.code !== "PGRST205") console.warn("[ads] anúncios indisponíveis", error.code, error.message);
      return {};
    }
    const ads = (data ?? []) as unknown as PublicAd[];
    return Object.fromEntries(
      placements.map((placement) => [placement, selectAdsForPage(ads, placement, { workshopId: options.workshopId })])
    );
  } catch (error) {
    console.warn("[ads] anúncios indisponíveis", error instanceof Error ? error.message : error);
    return {};
  }
}

export async function getAdTarget(adId: string) {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("adCampaigns")
      .select("id,status,targetUrl")
      .eq("id", adId)
      .maybeSingle();
    if (error || !data) return null;
    return data as { id: string; status: string; targetUrl: string };
  } catch {
    return null;
  }
}

export async function recordAdEvent(input: {
  eventId: string;
  environment: AudienceEnvironment;
  adId: string;
  type: "impression" | "click";
  rateKey: string | null;
}) {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.rpc("record_ad_event", {
      p_event_id: input.eventId,
      p_environment: input.environment,
      p_ad_id: input.adId,
      p_event_type: input.type,
      p_rate_key: input.rateKey,
      p_rate_limit: AUDIENCE_RATE_LIMIT_PER_MINUTE
    });
    if (error) {
      console.warn("[ads] registro indisponível", error.code, error.message);
      return "error";
    }
    return String(data);
  } catch {
    return "error";
  }
}
