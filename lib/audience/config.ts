// Configuração efetiva da coleta de audiência por ambiente.
//
// AUDIENCE_ENVIRONMENT        production | preview | development (padrão: derivado de VERCEL_ENV;
//                             sem VERCEL_ENV, development)
// AUDIENCE_COLLECTION_ENABLED true | false (padrão: ligado em production e preview, desligado em development)
// AUDIENCE_HASH_SECRET        segredo do HMAC de visitante/sessão/IP (padrão: derivado da service role)

export type AudienceEnvironment = "production" | "preview" | "development";

export const audienceCookieNames = {
  visitor: "il_vid",
  session: "il_sid",
  optOut: "il_aud_optout",
  staff: "il_aud_staff"
} as const;

export const SESSION_INACTIVITY_SECONDS = 30 * 60;
// Identificador de visitante e dados que o usam: 13 meses (395 dias).
export const VISITOR_IDENTIFIER_RETENTION_DAYS = 395;
export const VISITOR_COOKIE_MAX_AGE_SECONDS = VISITOR_IDENTIFIER_RETENTION_DAYS * 24 * 60 * 60;
export const STAFF_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;
export const AUDIENCE_RATE_LIMIT_PER_MINUTE = 120;

type Env = Record<string, string | undefined>;

export function getAudienceEnvironment(env: Env = process.env): AudienceEnvironment {
  const explicit = env.AUDIENCE_ENVIRONMENT?.trim().toLowerCase();
  if (explicit === "production" || explicit === "preview" || explicit === "development") return explicit;
  const vercel = env.VERCEL_ENV?.trim().toLowerCase();
  if (vercel === "production") return "production";
  if (vercel === "preview") return "preview";
  return "development";
}

export function isAudienceCollectionEnabled(env: Env = process.env) {
  const flag = env.AUDIENCE_COLLECTION_ENABLED?.trim().toLowerCase();
  if (flag === "false" || flag === "0" || flag === "off") return false;
  if (flag === "true" || flag === "1" || flag === "on") return true;
  return getAudienceEnvironment(env) !== "development";
}

export const audienceEnvironmentLabels: Record<AudienceEnvironment, string> = {
  production: "Produção",
  preview: "Preview (teste)",
  development: "Desenvolvimento"
};
