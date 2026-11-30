import type { RegistrationStatus } from "@/lib/domain/registration-status";

// Quem entra na lista de presença: participação confirmada (ou check-in já feito).
export const confirmedAttendanceStatuses: RegistrationStatus[] = ["confirmed", "present"];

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

// Divide os nomes entre as páginas A4: a primeira tem o cabeçalho do workshop,
// as seguintes só repetem o cabeçalho da tabela. O bloco de "presenças não
// listadas" + assinaturas vai junto da última página se couber, senão numa página nova.
export function paginateAttendance(
  total: number,
  { firstPageRows = 20, otherPageRows = 25, blankSectionRows = 11 } = {}
) {
  const pages: Array<{ start: number; end: number }> = [];
  let start = 0;
  do {
    const capacity = pages.length === 0 ? firstPageRows : otherPageRows;
    const end = Math.min(total, start + capacity);
    pages.push({ start, end });
    start = end;
  } while (start < total);

  const lastPage = pages[pages.length - 1];
  const lastCapacity = pages.length === 1 ? firstPageRows : otherPageRows;
  // Página vazia (nenhum confirmado) ainda mostra uma linha de aviso.
  const usedRows = Math.max(1, lastPage.end - lastPage.start);
  return { pages, blankSectionOnNewPage: lastCapacity - usedRows < blankSectionRows };
}
