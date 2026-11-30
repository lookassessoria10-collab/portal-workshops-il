import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  AUDIENCE_RATE_LIMIT_PER_MINUTE,
  VISITOR_IDENTIFIER_RETENTION_DAYS,
  audienceCookieNames,
  getAudienceEnvironment,
  isAudienceCollectionEnabled,
  type AudienceEnvironment
} from "@/lib/audience/config";
import type { AudienceChannel, AudiencePageType } from "@/lib/audience/classify";
import { hashAudienceValue, isAudienceIdentifier } from "@/lib/audience/identity";

type CookieLike = { name: string; value: string };

// Equipe identificável: navegador com sessão do painel (cookie do Supabase Auth) ou marcado
// como equipe/opt-out. Esses acessos não entram na audiência.
export function isExcludedBrowser(cookies: CookieLike[]) {
  return cookies.some(
    (cookie) =>
      /^sb-.+-auth-token(\.\d+)?$/.test(cookie.name) ||
      (cookie.name === audienceCookieNames.staff && cookie.value === "1") ||
      (cookie.name === audienceCookieNames.optOut && cookie.value === "1")
  );
}

export function hasAuthCookie(cookies: CookieLike[]) {
  return cookies.some((cookie) => /^sb-.+-auth-token(\.\d+)?$/.test(cookie.name));
}

// Global Privacy Control ou Do Not Track: conta apenas a visualização agregada, sem
// identificador de visitante nem de sessão.
export function hasPrivacySignal(headers: Headers) {
  return headers.get("sec-gpc") === "1" || headers.get("dnt") === "1";
}

export type RecordAudienceEventInput = {
  eventId: string;
  environment: AudienceEnvironment;
  eventType: "page_view" | "form_start" | "registration_completed";
  pageType: AudiencePageType;
  workshopId?: string | null;
  sessionKey?: string | null;
  visitorKey?: string | null;
  channel?: AudienceChannel;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  referrerDomain?: string | null;
  rateKey?: string | null;
  registrationId?: string | null;
};

export type RecordAudienceEventResult = "recorded" | "duplicate" | "rate_limited" | "ignored" | "error";

export async function recordAudienceEvent(input: RecordAudienceEventInput): Promise<RecordAudienceEventResult> {
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.rpc("record_portal_audience_event", {
      p_event_id: input.eventId,
      p_environment: input.environment,
      p_event_type: input.eventType,
      p_page_type: input.pageType,
      p_workshop_id: input.workshopId ?? null,
      p_session_key: input.sessionKey ?? null,
      p_visitor_key: input.visitorKey ?? null,
      p_channel: input.channel ?? "unidentified",
      p_utm_source: input.utmSource ?? null,
      p_utm_medium: input.utmMedium ?? null,
      p_utm_campaign: input.utmCampaign ?? null,
      p_referrer_domain: input.referrerDomain ?? null,
      p_rate_key: input.rateKey ?? null,
      p_rate_limit: AUDIENCE_RATE_LIMIT_PER_MINUTE,
      p_registration_id: input.registrationId ?? null
    });
    if (error) {
      console.warn("[audience] coleta indisponível", error.code, error.message);
      return "error";
    }
    return (data as RecordAudienceEventResult) ?? "error";
  } catch (error) {
    console.warn("[audience] coleta indisponível", error instanceof Error ? error.message : error);
    return "error";
  }
}

// Chamado pelo servidor depois que a inscrição foi gravada com sucesso. Nunca lança erro e não
// participa da resposta ao aluno. O ID da inscrição é o ID do evento, então não há contagem dupla.
export async function recordRegistrationCompleted(args: {
  cookies: CookieLike[];
  workshopId: string;
  registrationId: string;
}) {
  if (!isAudienceCollectionEnabled()) return "ignored" as const;
  if (isExcludedBrowser(args.cookies)) return "ignored" as const;
  const sessionCookie = args.cookies.find((cookie) => cookie.name === audienceCookieNames.session)?.value;
  if (!isAudienceIdentifier(sessionCookie)) return "ignored" as const;
  return recordAudienceEvent({
    eventId: args.registrationId,
    environment: getAudienceEnvironment(),
    eventType: "registration_completed",
    pageType: "registration_form",
    workshopId: args.workshopId,
    sessionKey: hashAudienceValue("session", sessionCookie),
    registrationId: args.registrationId
  });
}

let closedPeriodChecked = false;

// Quando a coleta está desligada neste ambiente, encerra o período de cobertura aberto
// (uma vez por instância). Assim o painel mostra "sem medição" em vez de zero.
export async function closeCoverageIfCollectionDisabled() {
  if (closedPeriodChecked || isAudienceCollectionEnabled()) return;
  closedPeriodChecked = true;
  try {
    const supabase = createSupabaseAdminClient();
    await supabase.rpc("close_portal_audience_collection_period", {
      p_environment: getAudienceEnvironment(),
      p_note: "Coleta desativada por configuração do ambiente."
    });
  } catch {
    closedPeriodChecked = false;
  }
}

export async function purgeAudienceTemporaryData() {
  try {
    const supabase = createSupabaseAdminClient();
    await supabase.rpc("purge_portal_audience_temporary_data", {
      p_identifier_retention_days: VISITOR_IDENTIFIER_RETENTION_DAYS
    });
  } catch {
    // A limpeza roda de novo em outra requisição.
  }
}

export function newEventId() {
  return randomUUID();
}
