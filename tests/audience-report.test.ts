import { describe, expect, it } from "vitest";
import { buildAudienceCsv, csvCell } from "@/lib/audience/csv";
import { resolveAudiencePeriod } from "@/lib/audience/periods";
import type { AudienceFilters } from "@/lib/audience/report";
import {
  analyzeCoverage,
  channelShares,
  compareValues,
  detailConversion,
  formatComparison,
  mostVisitedWorkshop,
  type AudienceTotals,
  type RawAudienceReport,
  type WorkshopRow
} from "@/lib/audience/report-model";
import { buildAudienceView } from "@/lib/audience/view";

const now = new Date("2026-11-30T18:00:00Z");

function totals(overrides: Partial<AudienceTotals> = {}): AudienceTotals {
  return {
    start: "2026-11-01",
    end: "2026-11-30",
    views: 0,
    detailViews: 0,
    sessions: 0,
    uniqueVisitors: 0,
    registrations: 0,
    registrationsPortal: 0,
    registrationsPanel: 0,
    confirmations: 0,
    currentlyConfirmedWithoutHistory: 0,
    ...overrides
  };
}

function workshop(overrides: Partial<WorkshopRow> = {}): WorkshopRow {
  return {
    workshopId: "6f1c2b4e-1d2a-4c3b-9a8e-1234567890ab",
    title: "Harmonização Facial",
    slug: "harmonizacao",
    startsAt: "2026-12-12T12:00:00Z",
    status: "published",
    detailViews: 0,
    formViews: 0,
    detailVisitors: 0,
    registrations: 0,
    registrationsPortal: 0,
    registrationsPanel: 0,
    confirmations: 0,
    sessionsWithDetail: 0,
    sessionsDetailFormStarted: 0,
    sessionsDetailCompleted: 0,
    completedWithoutDetail: 0,
    unattributedPortalRegistrations: 0,
    ...overrides
  };
}

function filters(preset = "month", workshopId: string | null = null): AudienceFilters {
  return {
    period: resolveAudiencePeriod({ preset, now }),
    workshopId,
    grain: "day",
    environment: "production",
    collectionEnabled: true
  };
}

function report(overrides: Partial<RawAudienceReport> = {}): RawAudienceReport {
  return {
    environment: "production",
    grain: "day",
    generatedAt: "2026-11-30T18:00:00Z",
    coverage: [{ startedAt: "2026-11-10T13:00:00Z", endedAt: null, lastEventAt: "2026-11-30T17:00:00Z" }],
    totals: totals(),
    previousTotals: totals({ start: "2026-10-02", end: "2026-10-31" }),
    series: [],
    workshops: [],
    channels: [],
    campaigns: [],
    ...overrides
  };
}

describe("cobertura da medição", () => {
  const coverage = [{ startedAt: "2026-11-10T13:00:00Z", endedAt: null, lastEventAt: null }];

  it("diferencia período medido, parcial e sem medição", () => {
    expect(analyzeCoverage(coverage, "2026-11-10", "2026-11-30").state).toBe("measured");
    const partial = analyzeCoverage(coverage, "2026-11-01", "2026-11-30");
    expect(partial).toMatchObject({ state: "partial", measuredDays: 21, totalDays: 30, firstMeasuredDay: "2026-11-10" });
    expect(analyzeCoverage(coverage, "2026-10-01", "2026-10-31").state).toBe("not_measured");
    expect(analyzeCoverage([], "2026-11-01", "2026-11-30").state).toBe("not_measured");
  });

  it("período com coleta encerrada e reaberta mostra a lacuna", () => {
    const withGap = [
      { startedAt: "2026-11-01T12:00:00Z", endedAt: "2026-11-05T12:00:00Z", lastEventAt: null },
      { startedAt: "2026-11-20T12:00:00Z", endedAt: null, lastEventAt: null }
    ];
    expect(analyzeCoverage(withGap, "2026-11-01", "2026-11-30").measuredDays).toBe(5 + 11);
  });
});

describe("comparação com o período anterior", () => {
  it("usa porcentagem com base positiva e diferença absoluta com base zero", () => {
    expect(compareValues(110, 100, true, "")).toMatchObject({ kind: "percent", percent: 10, diff: 10 });
    expect(compareValues(5, 0, true, "")).toEqual({ kind: "absolute", previous: 0, diff: 5 });
    expect(formatComparison(compareValues(5, 0, true, ""))).toBe("Alta de 5 (anterior: 0)");
    expect(formatComparison(compareValues(117, 130, true, ""))).toBe("Queda de 10% (13 a menos; anterior: 130)");
  });

  it("não compara audiência sem cobertura comparável", () => {
    const view = buildAudienceView(report({ totals: totals({ views: 50, sessions: 20 }) }), filters(), null);
    const views = view.metrics.find((metric) => metric.key === "views")!;
    expect(views.state).toBe("partial");
    expect(views.comparison.kind).toBe("none");
    const registrations = view.metrics.find((metric) => metric.key === "registrations")!;
    expect(registrations.comparison.kind).not.toBe("none");
  });

  it("período anterior à medição exibe sem medição, nunca zero", () => {
    const view = buildAudienceView(
      report({ totals: totals({ start: "2026-10-01", end: "2026-10-31", registrations: 130, confirmations: 43 }) }),
      filters("prev-month"),
      null
    );
    expect(view.coverage.state).toBe("not_measured");
    expect(view.metrics.find((metric) => metric.key === "uniqueVisitors")!.state).toBe("not_measured");
    expect(view.metrics.find((metric) => metric.key === "registrations")).toMatchObject({ state: "measured", value: 130 });
    expect(view.coverageNote).toContain("10/11/2026");
  });
});

describe("conversão e destaques", () => {
  const coverage = analyzeCoverage([{ startedAt: "2026-11-01T12:00:00Z", endedAt: null, lastEventAt: null }], "2026-11-01", "2026-11-30");

  it("calcula a taxa do detalhe somente com sessões que abriram o detalhe", () => {
    const result = detailConversion(workshop({ sessionsWithDetail: 40, sessionsDetailCompleted: 6, completedWithoutDetail: 3 }), coverage);
    expect(result).toEqual({ kind: "rate", rate: 0.15, numerator: 6, denominator: 40 });
  });

  it("explica quando não há dados suficientes", () => {
    expect(detailConversion(workshop({ sessionsWithDetail: 0, completedWithoutDetail: 2 }), coverage)).toEqual({
      kind: "unavailable",
      reason: "Nenhuma sessão abriu o detalhe"
    });
    const none = analyzeCoverage([], "2026-11-01", "2026-11-30");
    expect(detailConversion(workshop({ sessionsWithDetail: 10 }), none).kind).toBe("unavailable");
  });

  it("aponta o workshop mais visitado e mantém a origem não identificada visível", () => {
    const top = mostVisitedWorkshop([
      workshop({ workshopId: "a", title: "A", detailViews: 10 }),
      workshop({ workshopId: "b", title: "B", detailViews: 30 })
    ]);
    expect(top?.title).toBe("B");
    expect(mostVisitedWorkshop([workshop()])).toBeNull();
    const shares = channelShares([{ channel: "whatsapp", sessions: 3 }, { channel: "search", sessions: 1 }]);
    expect(shares.total).toBe(4);
    expect(shares.rows.find((row) => row.channel === "unidentified")).toMatchObject({ sessions: 0, share: 0 });
  });
});

describe("CSV do resumo", () => {
  it("protege células e escapa separadores", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell('diz "olá"')).toBe('"diz ""olá"""');
    expect(csvCell(null)).toBe("");
  });

  it("separa o total das linhas por workshop, usa BOM e marca períodos sem medição", () => {
    const raw = report({
      totals: totals({ start: "2026-10-01", end: "2026-10-31", registrations: 12, registrationsPortal: 10, registrationsPanel: 2, confirmations: 5 }),
      workshops: [workshop({ title: "Preenchedores; turma A", registrations: 12, registrationsPanel: 2, confirmations: 5, status: "archived" })]
    });
    const currentFilters = filters("prev-month");
    const csv = buildAudienceCsv(raw, buildAudienceView(raw, currentFilters, null), currentFilters);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain("\r\n");
    expect(csv).toContain("TOTAL DO PERÍODO (não somar com as linhas por workshop)");
    expect(csv).toContain("Visitantes únicos estimados;Sem medição");
    expect(csv).toContain("Inscrições recebidas;12");
    expect(csv).toContain('"Preenchedores; turma A";12/12/2026;Arquivado;Sem medição');
    expect(csv).toContain("Sem medição de audiência neste período");
    expect(csv).not.toMatch(/@|whatsapp\s*\+55|protocolo/i);
    expect(csv.indexOf("TOTAL DO PERÍODO")).toBeLessThan(csv.indexOf("RESULTADOS POR WORKSHOP"));
  });
});
