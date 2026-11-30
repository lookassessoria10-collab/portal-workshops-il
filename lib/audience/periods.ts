// Períodos do relatório de audiência, sempre em datas de calendário de America/Bahia.
// Datas são strings "AAAA-MM-DD"; a aritmética usa UTC só para contar dias, sem fuso.

export const AUDIENCE_TIMEZONE = "America/Bahia";
export const MAX_RANGE_DAYS = 1100;

export const periodPresets = ["7d", "30d", "week", "month", "prev-month", "custom"] as const;
export type PeriodPreset = (typeof periodPresets)[number];
export type Grain = "day" | "week" | "month";

export const periodPresetLabels: Record<PeriodPreset, string> = {
  "7d": "Últimos 7 dias",
  "30d": "Últimos 30 dias",
  week: "Esta semana",
  month: "Este mês",
  "prev-month": "Mês anterior",
  custom: "Intervalo personalizado"
};

export type ResolvedPeriod = {
  preset: PeriodPreset;
  label: string;
  start: string;
  end: string;
  requestedEnd: string;
  days: number;
  inProgress: boolean;
  previousStart: string;
  previousEnd: string;
  today: string;
  error?: string;
};

const isoPattern = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !isoPattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function dateInTimeZone(instant: Date, timeZone = AUDIENCE_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function toUtc(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}

export function addDays(iso: string, amount: number) {
  const date = toUtc(iso);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string) {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

export function startOfWeek(iso: string) {
  const weekday = toUtc(iso).getUTCDay(); // 0 = domingo
  return addDays(iso, weekday === 0 ? -6 : 1 - weekday);
}

export function startOfMonth(iso: string) {
  return `${iso.slice(0, 7)}-01`;
}

export function endOfMonth(iso: string) {
  const date = toUtc(startOfMonth(iso));
  date.setUTCMonth(date.getUTCMonth() + 1);
  date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

export function resolveAudiencePeriod(args: {
  preset?: string | null;
  start?: string | null;
  end?: string | null;
  now?: Date;
}): ResolvedPeriod {
  const today = dateInTimeZone(args.now ?? new Date());
  const preset = (periodPresets as readonly string[]).includes(args.preset ?? "") ? (args.preset as PeriodPreset) : "30d";
  let start: string;
  let requestedEnd: string;
  let error: string | undefined;

  switch (preset) {
    case "7d":
      start = addDays(today, -6);
      requestedEnd = today;
      break;
    case "week":
      start = startOfWeek(today);
      requestedEnd = addDays(start, 6);
      break;
    case "month":
      start = startOfMonth(today);
      requestedEnd = endOfMonth(today);
      break;
    case "prev-month": {
      const previousMonthDay = addDays(startOfMonth(today), -1);
      start = startOfMonth(previousMonthDay);
      requestedEnd = endOfMonth(previousMonthDay);
      break;
    }
    case "custom": {
      const validStart = isIsoDate(args.start) ? args.start : null;
      const validEnd = isIsoDate(args.end) ? args.end : null;
      if (!validStart || !validEnd || validEnd < validStart) {
        error = "Informe datas de início e fim válidas. Mostrando os últimos 30 dias.";
        start = addDays(today, -29);
        requestedEnd = today;
      } else if (validStart > today) {
        error = "O início está no futuro. Mostrando os últimos 30 dias.";
        start = addDays(today, -29);
        requestedEnd = today;
      } else if (diffDays(validStart, validEnd) + 1 > MAX_RANGE_DAYS) {
        error = `O intervalo máximo é de ${MAX_RANGE_DAYS} dias. O início foi ajustado.`;
        requestedEnd = validEnd;
        start = addDays(validEnd, -(MAX_RANGE_DAYS - 1));
      } else {
        start = validStart;
        requestedEnd = validEnd;
      }
      break;
    }
    default:
      start = addDays(today, -29);
      requestedEnd = today;
  }

  const end = requestedEnd > today ? today : requestedEnd;
  const days = diffDays(start, end) + 1;
  const previousEnd = addDays(start, -1);
  const previousStart = addDays(previousEnd, -(days - 1));

  return {
    preset,
    label: periodPresetLabels[preset],
    start,
    end,
    requestedEnd,
    days,
    inProgress: requestedEnd >= today,
    previousStart,
    previousEnd,
    today,
    error
  };
}

export function defaultGrain(days: number): Grain {
  if (days <= 45) return "day";
  if (days <= 200) return "week";
  return "month";
}

export function parseGrain(value: unknown, days: number): Grain {
  return value === "day" || value === "week" || value === "month" ? value : defaultGrain(days);
}

export function formatIsoDate(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

export function formatIsoRange(start: string, end: string) {
  return start === end ? formatIsoDate(start) : `${formatIsoDate(start)} a ${formatIsoDate(end)}`;
}
