import { describe, expect, it } from "vitest";
import {
  dateInTimeZone,
  defaultGrain,
  endOfMonth,
  resolveAudiencePeriod,
  startOfWeek
} from "@/lib/audience/periods";

describe("datas em America/Bahia", () => {
  it("atividade às 23h50 de 31/10 em Salvador pertence a outubro, mesmo já sendo 1/11 em UTC", () => {
    expect(dateInTimeZone(new Date("2026-11-01T02:50:00Z"))).toBe("2026-10-31");
    expect(dateInTimeZone(new Date("2026-11-01T03:05:00Z"))).toBe("2026-11-01");
  });

  it("virada do ano e do mês", () => {
    expect(dateInTimeZone(new Date("2027-01-01T02:59:59Z"))).toBe("2026-12-31");
    expect(endOfMonth("2026-02-10")).toBe("2026-02-28");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(startOfWeek("2026-11-30")).toBe("2026-11-30");
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30");
  });
});

describe("filtros de período", () => {
  // 30/11/2026 às 22h em Salvador = 01/12/2026 01h UTC.
  const now = new Date("2026-12-01T01:00:00Z");

  it("últimos 7 e 30 dias terminam hoje e estão em andamento", () => {
    const seven = resolveAudiencePeriod({ preset: "7d", now });
    expect(seven).toMatchObject({ start: "2026-11-24", end: "2026-11-30", days: 7, inProgress: true });
    expect(seven.previousStart).toBe("2026-11-17");
    expect(seven.previousEnd).toBe("2026-11-23");
    const thirty = resolveAudiencePeriod({ preset: "30d", now });
    expect(thirty).toMatchObject({ start: "2026-11-01", end: "2026-11-30", days: 30 });
  });

  it("esta semana começa na segunda-feira e é cortada em hoje", () => {
    const week = resolveAudiencePeriod({ preset: "week", now: new Date("2026-12-03T15:00:00Z") });
    expect(week).toMatchObject({ start: "2026-11-30", end: "2026-12-03", requestedEnd: "2026-12-06", days: 4, inProgress: true });
    expect(week.previousStart).toBe("2026-11-26");
    expect(week.previousEnd).toBe("2026-11-29");
  });

  it("este mês e mês anterior", () => {
    const month = resolveAudiencePeriod({ preset: "month", now });
    expect(month).toMatchObject({ start: "2026-11-01", end: "2026-11-30", requestedEnd: "2026-11-30", inProgress: true });
    const previous = resolveAudiencePeriod({ preset: "prev-month", now });
    expect(previous).toMatchObject({ start: "2026-10-01", end: "2026-10-31", days: 31, inProgress: false });
    expect(previous.previousStart).toBe("2026-08-31");
    expect(previous.previousEnd).toBe("2026-09-30");
  });

  it("intervalo personalizado valida datas e não avança para o futuro", () => {
    const custom = resolveAudiencePeriod({ preset: "custom", start: "2026-09-01", end: "2026-12-31", now });
    expect(custom).toMatchObject({ start: "2026-09-01", end: "2026-11-30", inProgress: true });
    const invalid = resolveAudiencePeriod({ preset: "custom", start: "2026-13-01", end: "2026-10-01", now });
    expect(invalid.error).toBeTruthy();
    expect(invalid.days).toBe(30);
    const reversed = resolveAudiencePeriod({ preset: "custom", start: "2026-10-10", end: "2026-10-01", now });
    expect(reversed.error).toBeTruthy();
  });

  it("valor desconhecido volta para os últimos 30 dias", () => {
    expect(resolveAudiencePeriod({ preset: "qualquer", now }).preset).toBe("30d");
  });

  it("agrupamento padrão por tamanho do período", () => {
    expect(defaultGrain(7)).toBe("day");
    expect(defaultGrain(90)).toBe("week");
    expect(defaultGrain(365)).toBe("month");
  });
});
