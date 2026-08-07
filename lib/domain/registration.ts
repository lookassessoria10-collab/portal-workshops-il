import { z } from "zod";

export type RegistrationStatus =
  | "new"
  | "awaitingContact"
  | "contacted"
  | "awaitingResponse"
  | "confirmed"
  | "waitlisted"
  | "cancelledByParticipant"
  | "cancelledByTeam"
  | "present"
  | "absent"
  | "invalid";

export type FieldType =
  | "shortText"
  | "longText"
  | "email"
  | "phone"
  | "number"
  | "date"
  | "singleChoice"
  | "multipleChoice"
  | "select"
  | "checkbox"
  | "heading"
  | "paragraph";

export const publicRegistrationSchema = z.object({
  workshopId: z.string().uuid(),
  fullName: z.string().trim().min(3, "Informe o nome completo."),
  whatsapp: z.string().trim().min(10, "Informe o WhatsApp com DDD."),
  email: z.string().trim().email("Informe um e-mail válido.").optional().or(z.literal("")),
  profession: z.string().trim().min(2, "Informe sua profissão."),
  specialty: z.string().trim().optional(),
  companyName: z.string().trim().optional(),
  relatedUnit: z.string().trim().optional(),
  consultantName: z.string().trim().optional(),
  instagramProfile: z.string().trim().optional(),
  professionalCouncil: z.string().trim().optional(),
  councilNumber: z.string().trim().optional(),
  city: z.string().trim().min(2, "Informe a cidade."),
  state: z.string().trim().min(2, "Informe o estado."),
  source: z.string().trim().optional(),
  privacyAccepted: z.literal(true, {
    message: "Aceite a política de privacidade para continuar."
  }),
  marketingAccepted: z.boolean().optional(),
  honeypot: z.string().max(0, "Envio bloqueado.").optional(),
  answers: z.record(z.string(), z.unknown()).default({})
});

export function normalizeWhatsapp(input: string, defaultCountryCode = "55") {
  const digits = input.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith(defaultCountryCode) && digits.length >= 12) return `+${digits}`;
  if (digits.length === 10 || digits.length === 11) return `+${defaultCountryCode}${digits}`;
  if (digits.length > 11 && !digits.startsWith(defaultCountryCode)) return `+${digits}`;
  return `+${defaultCountryCode}${digits}`;
}

export function normalizeEmail(email?: string | null) {
  return email?.trim().toLowerCase() || null;
}

export function makeProtocol(now = new Date(), randomPart = Math.random().toString(36).slice(2, 7)) {
  const datePart = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    String(now.getUTCDate()).padStart(2, "0")
  ].join("");
  return `IL-${datePart}-${randomPart.toUpperCase()}`;
}

export function canTransitionRegistrationStatus(from: RegistrationStatus, to: RegistrationStatus) {
  if (from === to) return true;
  if (["cancelledByParticipant", "cancelledByTeam", "invalid"].includes(from)) {
    return to === "new";
  }
  if (from === "present") return to === "absent";
  return true;
}

export function canConfirmWithinCapacity(args: {
  confirmedCount: number;
  capacity: number;
  override?: boolean;
}) {
  return args.override || args.confirmedCount < args.capacity;
}

export function shouldWaitlist(args: {
  receivedCount: number;
  registrationLimit: number | null;
  waitlistEnabled: boolean;
}) {
  if (!args.registrationLimit) return false;
  return args.receivedCount >= args.registrationLimit && args.waitlistEnabled;
}
