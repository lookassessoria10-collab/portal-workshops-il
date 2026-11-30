// Datas dos anúncios sempre no horário de Salvador (America/Bahia, UTC-3 sem horário de verão).

const localPattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

// "2026-12-01T08:00" (campo datetime-local) -> instante ISO correspondente em Salvador.
export function bahiaLocalToIso(value: unknown) {
  if (typeof value !== "string") return null;
  const match = value.trim().match(localPattern);
  if (!match) return null;
  const date = new Date(`${value.trim()}:00-03:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

// Instante ISO -> valor para o campo datetime-local, no horário de Salvador.
export function isoToBahiaLocal(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bahia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function formatBahiaDateTime(value: string | null | undefined) {
  if (!value) return "Sem data de término";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}
