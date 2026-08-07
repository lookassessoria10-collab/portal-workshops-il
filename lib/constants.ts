export const appTimezone = process.env.APP_TIMEZONE || "America/Bahia";

export const publicWorkshopStatuses = [
  "published",
  "registrationClosed",
  "soldOut",
  "inProgress",
  "completed",
  "cancelled"
] as const;

export const registrationStatuses = [
  "new",
  "awaitingContact",
  "contacted",
  "awaitingResponse",
  "confirmed",
  "waitlisted",
  "cancelledByParticipant",
  "cancelledByTeam",
  "present",
  "absent",
  "invalid"
] as const;

export const roleLabels: Record<string, string> = {
  admin: "Administrador",
  editor: "Editor",
  support: "Atendimento",
  readOnly: "Leitura"
};

export const defaultMessageVariables = [
  "nomeCompleto",
  "primeiroNome",
  "tituloWorkshop",
  "data",
  "horario",
  "local",
  "endereco",
  "protocolo",
  "nomeColaborador"
] as const;
