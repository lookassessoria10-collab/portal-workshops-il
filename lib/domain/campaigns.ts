import { renderMessageTemplate } from "./whatsapp";

export type CampaignTemplate = {
  id: string;
  name: string;
  eventType: string;
  content: string;
  updatedAt?: string;
};

export const campaignVariables = [
  "primeiroNome", "nomeCompleto", "tituloWorkshop", "data", "horario",
  "local", "endereco", "protocolo", "nomeColaborador", "turno",
  "aviso", "motivo", "novoHorario"
] as const;

export const campaignDetails = [
  { key: "aviso", label: "Texto do aviso" },
  { key: "motivo", label: "Motivo do cancelamento" },
  { key: "novoHorario", label: "Nova data e horário" }
] as const;

export const builtinCampaigns: CampaignTemplate[] = [
  { id: "builtin:confirmation", name: "Confirmação (mensagem atual)", eventType: "firstContact",
    content: "Olá, {primeiroNome}. Tudo bem? Aqui é da IL Distribuidora. Recebemos sua inscrição no workshop {tituloWorkshop}, que acontecerá em {data}, às {horario}, em {local}. Estamos entrando em contato para confirmar sua participação. Você poderá comparecer?" },
  { id: "builtin:reminder", name: "Lembrete", eventType: "reminder",
    content: "Olá, {primeiroNome}! Aqui é da IL Distribuidora. Lembramos que o workshop {tituloWorkshop} acontecerá em {data}, às {horario}, em {local}. Turno: {turno}. Esperamos você!" },
  { id: "builtin:notice", name: "Aviso", eventType: "notice",
    content: "Olá, {primeiroNome}! Temos um aviso sobre o workshop {tituloWorkshop}:\n\n{aviso}\n\nEquipe IL Distribuidora." },
  { id: "builtin:cancellation", name: "Cancelamento", eventType: "workshopCancellation",
    content: "Olá, {primeiroNome}. Informamos que o workshop {tituloWorkshop}, previsto para {data}, foi cancelado. Motivo: {motivo}. Agradecemos a compreensão. Equipe IL Distribuidora." },
  { id: "builtin:reschedule", name: "Mudança de horário", eventType: "reschedule",
    content: "Olá, {primeiroNome}! O workshop {tituloWorkshop} teve uma alteração. Nova data e horário: {novoHorario}. Local: {local}. Você poderá comparecer? Equipe IL Distribuidora." }
];

export const defaultCampaignId = builtinCampaigns[0].id;

export function validateCampaignContent(content: string) {
  if (!content.trim()) return "Escreva a mensagem da campanha.";
  if (content.length > 4000) return "A mensagem deve ter no máximo 4.000 caracteres.";
  const unknown = [...content.matchAll(/\{([^{}]+)\}/g)]
    .map((match) => match[1])
    .filter((key) => !(campaignVariables as readonly string[]).includes(key));
  return unknown.length ? `Campos não reconhecidos: ${[...new Set(unknown)].join(", ")}.` : null;
}

export function missingCampaignDetails(content: string, details: Record<string, string>) {
  return campaignDetails.filter(({ key }) => content.includes(`{${key}}`) && !details[key]?.trim());
}

// The workshop form saves datetime-local values without an offset, so the database keeps the
// typed wall-clock time as UTC. Reading it in UTC shows the same date and time as the portal.
const workshopDateFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long" });
const workshopTimeFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" });

export function renderCampaignMessage(content: string, args: {
  fullName: string; workshopTitle: string; startsAt: string;
  venueName?: string | null; unitName?: string | null; address?: string | null; protocol: string;
  collaboratorName?: string | null; selectedShift?: string | null;
}, details: Record<string, string> = {}) {
  const date = new Date(args.startsAt);
  const validDate = !Number.isNaN(date.getTime());
  return renderMessageTemplate(content, {
    primeiroNome: args.fullName.trim().split(/\s+/)[0],
    nomeCompleto: args.fullName,
    tituloWorkshop: args.workshopTitle,
    data: validDate ? workshopDateFormat.format(date) : "data a confirmar",
    horario: validDate ? workshopTimeFormat.format(date) : "horário a confirmar",
    // Same "local - unidade" text the public workshop pages show.
    local: [args.venueName, args.unitName].filter(Boolean).join(" - ") || "local informado no portal",
    endereco: args.address || args.venueName || "endereço informado no portal",
    protocolo: args.protocol,
    nomeColaborador: args.collaboratorName || "Equipe IL Distribuidora",
    turno: args.selectedShift || "conforme programação",
    aviso: details.aviso?.trim(), motivo: details.motivo?.trim(), novoHorario: details.novoHorario?.trim()
  });
}
