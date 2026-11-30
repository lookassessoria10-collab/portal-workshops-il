import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { getAudienceEnvironment, isAudienceCollectionEnabled, type AudienceEnvironment } from "@/lib/audience/config";
import { isUuid } from "@/lib/audience/classify";
import { parseGrain, resolveAudiencePeriod, type Grain, type ResolvedPeriod } from "@/lib/audience/periods";
import type { RawAudienceReport } from "@/lib/audience/report-model";

export type AudienceFilters = {
  period: ResolvedPeriod;
  workshopId: string | null;
  grain: Grain;
  environment: AudienceEnvironment;
  collectionEnabled: boolean;
};

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function parseAudienceFilters(params: Params, now = new Date()): AudienceFilters {
  const period = resolveAudiencePeriod({
    preset: first(params.periodo),
    start: first(params.inicio),
    end: first(params.fim),
    now
  });
  const workshop = first(params.workshop);
  return {
    period,
    workshopId: isUuid(workshop) ? workshop : null,
    grain: parseGrain(first(params.agrupar), period.days),
    environment: getAudienceEnvironment(),
    collectionEnabled: isAudienceCollectionEnabled()
  };
}

export function audienceFilterQuery(filters: AudienceFilters, overrides: Record<string, string | null> = {}) {
  const query = new URLSearchParams();
  query.set("periodo", filters.period.preset);
  if (filters.period.preset === "custom") {
    query.set("inicio", filters.period.start);
    query.set("fim", filters.period.requestedEnd);
  }
  if (filters.workshopId) query.set("workshop", filters.workshopId);
  query.set("agrupar", filters.grain);
  for (const [key, value] of Object.entries(overrides)) {
    if (value === null) query.delete(key);
    else query.set(key, value);
  }
  return query.toString();
}

// Agregação toda no banco (uma chamada). A função confere se quem chama é perfil interno.
export async function fetchAudienceReport(filters: AudienceFilters): Promise<RawAudienceReport> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("portal_audience_report", {
    p_environment: filters.environment,
    p_start: filters.period.start,
    p_end: filters.period.end,
    p_workshop_id: filters.workshopId,
    p_grain: filters.grain,
    p_previous_start: filters.period.previousStart,
    p_previous_end: filters.period.previousEnd
  });
  if (error) throw new Error(`Relatório de audiência indisponível: ${error.message}`);
  return data as RawAudienceReport;
}

export type WorkshopOption = { id: string; title: string; startsAt: string; status: string };

export async function fetchWorkshopOptions(): Promise<WorkshopOption[]> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("workshops")
    .select("id,title,startsAt,status")
    .neq("status", "draft")
    .order("startsAt", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as WorkshopOption[];
}
