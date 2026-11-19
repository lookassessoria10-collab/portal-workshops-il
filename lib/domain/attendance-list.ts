import type { RegistrationStatus } from "@/lib/domain/registration-status";

// Situações que entram na lista de presença impressa.
// "confirmados": quem confirmou participação (ou já fez check-in).
// "ativos": todos que ainda ocupam vaga, para quando a confirmação não foi concluída.
export const attendanceListScopes = {
  confirmados: {
    label: "Somente confirmados",
    statuses: ["confirmed", "present"] as RegistrationStatus[]
  },
  ativos: {
    label: "Todos os inscritos ativos",
    statuses: [
      "new",
      "awaitingContact",
      "contacted",
      "awaitingResponse",
      "confirmed",
      "waitlisted",
      "present",
      "absent"
    ] as RegistrationStatus[]
  }
} as const;

export type AttendanceListScope = keyof typeof attendanceListScopes;

export function parseAttendanceListScope(value?: string | null): AttendanceListScope {
  return value === "ativos" ? "ativos" : "confirmados";
}

// Mostra o WhatsApp salvo (ex.: +5571987179108) no formato "(71) 98717-9108".
export function formatWhatsappForList(value?: string | null) {
  if (!value) return "";
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2);
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return value;
}

export function sortByName<T extends { fullName: string | null }>(items: T[]) {
  return items
    .slice()
    .sort((left, right) => (left.fullName ?? "").localeCompare(right.fullName ?? "", "pt-BR", { sensitivity: "base" }));
}

// O formulário salva o horário digitado como UTC; ler em UTC mostra a mesma data do portal.
export function formatAttendanceDate(value?: string | null) {
  if (!value) return "Data a confirmar";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Data a confirmar";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function attendanceFileName(slugOrTitle: string, shift?: string | null) {
  const base = [slugOrTitle, shift].filter(Boolean).join("-");
  const safe = base
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `lista-presenca-${safe || "workshop"}`;
}
