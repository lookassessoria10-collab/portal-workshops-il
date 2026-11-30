import { requireProfile } from "@/lib/auth";
import { audienceCsvFileName, buildAudienceCsv } from "@/lib/audience/csv";
import { fetchAudienceReport, parseAudienceFilters } from "@/lib/audience/report";
import { buildAudienceView } from "@/lib/audience/view";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Exporta o resumo agregado de audiência com os mesmos filtros da tela. Sem dados de participantes.
export async function GET(request: Request) {
  const profile = await requireProfile("readReports");
  const url = new URL(request.url);
  const filters = parseAudienceFilters(Object.fromEntries(url.searchParams.entries()));

  let raw;
  try {
    raw = await fetchAudienceReport(filters);
  } catch (error) {
    console.error("[audiencia/exportar]", error);
    return new Response("Os dados de audiência estão temporariamente indisponíveis. Tente novamente em alguns minutos.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }

  const workshopTitle = filters.workshopId
    ? raw.workshops.find((item) => item.workshopId === filters.workshopId)?.title ?? null
    : null;
  const view = buildAudienceView(raw, filters, workshopTitle);
  const csv = buildAudienceCsv(raw, view, filters);

  try {
    await createSupabaseAdminClient().from("auditLogs").insert({
      actorId: profile.id,
      action: "audienceReportExported",
      entityType: "portalAudience",
      newData: {
        start: filters.period.start,
        end: filters.period.end,
        workshopId: filters.workshopId,
        environment: filters.environment
      }
    });
  } catch {
    // O registro de auditoria não bloqueia a exportação.
  }

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${audienceCsvFileName(filters)}"`,
      "Cache-Control": "no-store"
    }
  });
}
