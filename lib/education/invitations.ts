// Tokens de convite: 32 bytes aleatórios (256 bits) em base64url. O banco guarda apenas o
// SHA-256 em hexadecimal; o token em claro aparece uma única vez para a equipe (link).
// O hash é o mesmo calculado em SQL: encode(sha256(convert_to(token, 'UTF8')), 'hex').
import { createHash, randomBytes } from "node:crypto";

export const INVITATION_TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

export function generateInvitationToken() {
  return randomBytes(INVITATION_TOKEN_BYTES).toString("base64url");
}

export function normalizeInvitationToken(raw: unknown) {
  if (typeof raw !== "string") return null;
  const token = raw.trim();
  return TOKEN_PATTERN.test(token) ? token : null;
}

export function hashInvitationToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function buildInvitationUrl(siteUrl: string, token: string) {
  const base = siteUrl.replace(/\/$/, "");
  return `${base}/educacao/convite?token=${encodeURIComponent(token)}`;
}

export type RedeemStatus =
  | "ok"
  | "invalid"
  | "unavailable"
  | "alreadyRedeemed"
  | "rateLimited"
  | "profileRequired"
  | "unauthenticated";

const redeemStatuses: readonly RedeemStatus[] = ["ok", "invalid", "unavailable", "alreadyRedeemed", "rateLimited", "profileRequired", "unauthenticated"];

export function parseRedeemResult(data: unknown): RedeemStatus {
  const status = (data as { status?: unknown } | null)?.status;
  return typeof status === "string" && (redeemStatuses as readonly string[]).includes(status) ? (status as RedeemStatus) : "invalid";
}

// Mensagens propositalmente genéricas: não revelam se um convite existe para outra pessoa
// nem se determinado profissional está cadastrado.
export const redeemMessages: Record<RedeemStatus, string> = {
  ok: "Convite aplicado. Os conteúdos liberados já estão disponíveis.",
  invalid: "Não foi possível usar este convite. Confira o link recebido.",
  unavailable: "Este convite não está mais disponível. Fale com a equipe da IL.",
  alreadyRedeemed: "Este convite já foi aplicado à sua conta.",
  rateLimited: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  profileRequired: "Complete seu perfil educacional para usar o convite.",
  unauthenticated: "Entre ou crie sua conta para usar o convite."
};

export function computeInvitationExpiry(now: Date, validDays: number) {
  return new Date(now.getTime() + validDays * 24 * 60 * 60 * 1000);
}
