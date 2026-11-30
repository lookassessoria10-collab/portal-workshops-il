import { createHash, createHmac, randomBytes } from "node:crypto";

// Identificadores aleatórios do servidor. O banco recebe somente o HMAC (nunca o valor do cookie
// nem o IP). Trocar o segredo encerra a continuidade dos visitantes já identificados.
function audienceSecret(env: Record<string, string | undefined> = process.env) {
  const explicit = env.AUDIENCE_HASH_SECRET?.trim();
  if (explicit) return explicit;
  const serviceRole = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (serviceRole) return createHash("sha256").update(`il-audience-v1:${serviceRole}`).digest("hex");
  return "il-audience-v1-local-only";
}

export function newAudienceIdentifier() {
  return randomBytes(18).toString("base64url");
}

export function isAudienceIdentifier(value: string | undefined | null): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{20,40}$/.test(value);
}

export function hashAudienceValue(kind: "visitor" | "session" | "network", value: string, env?: Record<string, string | undefined>) {
  return createHmac("sha256", audienceSecret(env)).update(`${kind}:${value}`).digest("base64url").slice(0, 32);
}

export function clientNetworkKey(headers: Headers, day: string) {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headers.get("x-real-ip")?.trim() || "unknown";
  return hashAudienceValue("network", `${day}:${ip}`);
}
