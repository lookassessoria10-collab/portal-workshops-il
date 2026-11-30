// Resumo de audiência em CSV para planilhas (Excel/Google Planilhas em português):
// separador ";", UTF-8 com BOM e quebras CRLF. Somente dados agregados, sem participantes.
import { audienceChannelLabels, type AudienceChannel } from "@/lib/audience/classify";
import { formatIsoDate } from "@/lib/audience/periods";
import type { AudienceFilters } from "@/lib/audience/report";
import {
  channelShares,
  detailConversion,
  formatComparison,
  formatEventDate,
  formatPercent,
  workshopDisplayName,
  workshopStatusLabels,
  type MeasureState,
  type RawAudienceReport
} from "@/lib/audience/report-model";
import type { AudienceView } from "@/lib/audience/view";

const SEP = ";";

export function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : String(value);
  // Evita que a planilha interprete o texto como fórmula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[";\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

function row(...cells: unknown[]) {
  return cells.map(csvCell).join(SEP);
}

export function stateValue(value: number, state: MeasureState) {
  if (state === "not_measured") return "Sem medição";
  if (state === "unavailable") return "Indisponível";
  return value;
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Bahia",
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(iso));
}

export function buildAudienceCsv(raw: RawAudienceReport, view: AudienceView, filters: AudienceFilters) {
  const lines: string[] = [];
  const { period } = filters;
  const audienceState = view.coverage.state;

  lines.push(row("Resumo de audiência do portal de workshops — IL Distribuidora"));
  lines.push(row("Período", `${view.rangeLabel} (${view.periodLabel}${view.inProgress ? ", em andamento" : ""})`));
  lines.push(row("Fuso horário", "America/Bahia"));
  lines.push(row("Workshop", view.workshopLabel));
  lines.push(row("Ambiente", view.environmentLabel));
  lines.push(row("Gerado em", formatDateTime(raw.generatedAt)));
  lines.push(
    row(
      "Fontes",
      "Audiência: contador próprio do portal (Supabase, metodologia il-audience-v1). Inscrições e confirmações: cadastro de inscrições e histórico de situação (Supabase)."
    )
  );
  lines.push(
    row(
      "Cobertura da audiência",
      view.coverage.coverageStartDay
        ? `Medição desde ${formatIsoDate(view.coverage.coverageStartDay)}; neste período: ${view.coverage.measuredDays} de ${view.coverage.totalDays} dias medidos`
        : "Sem medição registrada neste ambiente"
    )
  );
  lines.push(row("Comparação", `Período anterior de mesma duração: ${formatIsoDate(period.previousStart)} a ${formatIsoDate(period.previousEnd)}`));
  lines.push(
    row(
      "Observações",
      "Visualizações de página não são impressões de anúncio. Visitantes únicos são navegadores distintos estimados (uma pessoa pode usar mais de um aparelho). Sem medição significa ausência de coleta, não zero."
    )
  );
  lines.push("");

  lines.push(row("TOTAL DO PERÍODO (não somar com as linhas por workshop)"));
  lines.push(row("Indicador", "Valor", "Comparação com o período anterior", "Observação"));
  for (const metric of view.metrics) {
    lines.push(row(metric.label, stateValue(metric.value, metric.state), formatComparison(metric.comparison), metric.note ?? ""));
  }
  if (view.legacyConfirmedNote) lines.push(row("Inscrições do período atualmente confirmadas", raw.totals.currentlyConfirmedWithoutHistory, "", view.legacyConfirmedNote));
  if (view.topWorkshop) lines.push(row("Workshop mais visitado", workshopDisplayName(view.topWorkshop), "", `${view.topWorkshop.detailViews} visualizações do detalhe`));
  lines.push("");

  lines.push(row("RESULTADOS POR WORKSHOP (cada linha é independente; um visitante pode aparecer em mais de um workshop)"));
  lines.push(
    row(
      "Workshop",
      "Data do evento",
      "Situação",
      "Visitantes do detalhe (estimados)",
      "Visualizações do detalhe",
      "Sessões com detalhe",
      "Sessões com detalhe que iniciaram o formulário",
      "Sessões com detalhe que concluíram a inscrição",
      "Taxa de conversão do detalhe",
      "Inscrições recebidas",
      "Inscrições pela equipe",
      "Inscrições do portal sem vínculo de sessão",
      "Confirmações no período"
    )
  );
  for (const item of raw.workshops) {
    const conversion = detailConversion(item, view.coverage);
    lines.push(
      row(
        workshopDisplayName(item),
        formatEventDate(item.startsAt),
        item.status ? workshopStatusLabels[item.status] ?? item.status : "Removido",
        stateValue(item.detailVisitors, audienceState),
        stateValue(item.detailViews, audienceState),
        stateValue(item.sessionsWithDetail, audienceState),
        stateValue(item.sessionsDetailFormStarted, audienceState),
        stateValue(item.sessionsDetailCompleted, audienceState),
        conversion.kind === "rate" ? formatPercent(conversion.rate) : conversion.reason,
        item.registrations,
        item.registrationsPanel,
        audienceState === "not_measured" ? "Sem medição" : item.unattributedPortalRegistrations,
        item.confirmations
      )
    );
  }
  if (!raw.workshops.length) lines.push(row("Nenhuma atividade de workshop no período"));
  lines.push("");

  lines.push(row("ORIGEM DO TRÁFEGO (unidade: sessões)"));
  if (audienceState === "not_measured") {
    lines.push(row("Sem medição de audiência neste período"));
  } else {
    const shares = channelShares(raw.channels);
    lines.push(row("Canal", "Sessões", "Participação"));
    for (const item of shares.rows) {
      lines.push(row(audienceChannelLabels[item.channel as AudienceChannel] ?? item.channel, item.sessions, formatPercent(item.share)));
    }
    lines.push(row("Total de sessões", shares.total, shares.total ? "100%" : "0%"));
    if (raw.campaigns.length) {
      lines.push("");
      lines.push(row("CAMPANHAS (unidade: sessões)"));
      lines.push(row("utm_source", "utm_medium", "utm_campaign", "Sessões", "Participação no total"));
      for (const campaign of raw.campaigns) {
        lines.push(
          row(campaign.source ?? "", campaign.medium ?? "", campaign.campaign ?? "", campaign.sessions, formatPercent(shares.total ? campaign.sessions / shares.total : 0))
        );
      }
    }
  }

  return `﻿${lines.join("\r\n")}\r\n`;
}

export function audienceCsvFileName(filters: AudienceFilters) {
  return `audiencia-portal-il_${filters.period.start}_a_${filters.period.end}${filters.workshopId ? "_workshop" : ""}.csv`;
}
