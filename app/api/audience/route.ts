import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  SESSION_INACTIVITY_SECONDS,
  STAFF_COOKIE_MAX_AGE_SECONDS,
  VISITOR_COOKIE_MAX_AGE_SECONDS,
  audienceCookieNames,
  getAudienceEnvironment,
  isAudienceCollectionEnabled
} from "@/lib/audience/config";
import {
  audienceEventTypes,
  audiencePageTypes,
  classifyChannel,
  isAutomatedUserAgent,
  sanitizeCampaignValue,
  sanitizeReferrerDomain
} from "@/lib/audience/classify";
import { clientNetworkKey, hashAudienceValue, isAudienceIdentifier, newAudienceIdentifier } from "@/lib/audience/identity";
import { dateInTimeZone } from "@/lib/audience/periods";
import { recordAdEvent } from "@/lib/ads/server";
import { hasAuthCookie, hasPrivacySignal, isExcludedBrowser, purgeAudienceTemporaryData, recordAudienceEvent } from "@/lib/audience/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY_BYTES = 2048;

// UUID bem formado (sem exigir versão: IDs existentes podem ter sido importados).
const uuidString = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const eventSchema = z.object({
  eventId: uuidString,
  // ad_impression: anúncio que ficou ao menos 50% visível por 1 segundo.
  type: z.enum([...audienceEventTypes, "ad_impression"]),
  pageType: z.enum(audiencePageTypes),
  workshopId: uuidString.nullish(),
  adId: uuidString.nullish(),
  utmSource: z.string().max(200).nullish(),
  utmMedium: z.string().max(200).nullish(),
  utmCampaign: z.string().max(200).nullish(),
  referrerDomain: z.string().max(300).nullish()
});

// Resposta sem conteúdo para tudo: o navegador não precisa saber se o evento foi aceito.
function noContent() {
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

function requestHost(request: NextRequest) {
  return (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
}

function isSameOrigin(request: NextRequest) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;
  const origin = request.headers.get("origin");
  if (!origin) return fetchSite === "same-origin";
  try {
    return new URL(origin).host.toLowerCase() === requestHost(request);
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!isAudienceCollectionEnabled()) return noContent();
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  if (request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch") return noContent();
  if (isAutomatedUserAgent(request.headers.get("user-agent"))) return noContent();

  const cookies = request.cookies.getAll();
  if (isExcludedBrowser(cookies)) {
    const response = noContent();
    if (hasAuthCookie(cookies)) {
      // Navegador da equipe: continua fora da audiência mesmo depois de sair do painel.
      response.cookies.set(audienceCookieNames.staff, "1", {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        path: "/",
        maxAge: STAFF_COOKIE_MAX_AGE_SECONDS
      });
    }
    return response;
  }

  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY_BYTES) return new NextResponse(null, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const parsed = eventSchema.safeParse(json);
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const event = parsed.data;

  const environment = getAudienceEnvironment();
  const today = dateInTimeZone(new Date());

  // Exibição de anúncio: agregado próprio (adDailyStats), sem cookies nem sessão.
  if (event.type === "ad_impression") {
    if (event.adId) {
      await recordAdEvent({
        eventId: event.eventId,
        environment,
        adId: event.adId,
        type: "impression",
        rateKey: clientNetworkKey(request.headers, today)
      });
    }
    return noContent();
  }
  const pageEventType = event.type;
  const privacySignal = hasPrivacySignal(request.headers);
  const secure = request.nextUrl.protocol === "https:";

  const existingSession = request.cookies.get(audienceCookieNames.session)?.value;
  const existingVisitor = request.cookies.get(audienceCookieNames.visitor)?.value;
  const sessionId = privacySignal ? null : isAudienceIdentifier(existingSession) ? existingSession : newAudienceIdentifier();
  const visitorId = privacySignal ? null : isAudienceIdentifier(existingVisitor) ? existingVisitor : newAudienceIdentifier();

  const host = requestHost(request);
  const ownHosts = [host, process.env.NEXT_PUBLIC_SITE_URL ? safeHost(process.env.NEXT_PUBLIC_SITE_URL) : ""].filter(Boolean);
  const utmSource = sanitizeCampaignValue(event.utmSource);
  const utmMedium = sanitizeCampaignValue(event.utmMedium);
  const utmCampaign = sanitizeCampaignValue(event.utmCampaign);
  const referrerDomain = sanitizeReferrerDomain(event.referrerDomain, ownHosts);

  const result = await recordAudienceEvent({
    eventId: event.eventId,
    environment,
    eventType: pageEventType,
    pageType: event.pageType,
    workshopId: event.workshopId ?? null,
    sessionKey: sessionId ? hashAudienceValue("session", sessionId) : null,
    visitorKey: visitorId ? hashAudienceValue("visitor", visitorId) : null,
    channel: classifyChannel({ utmSource, utmMedium, utmCampaign, referrerDomain }),
    utmSource,
    utmMedium,
    utmCampaign,
    referrerDomain,
    rateKey: clientNetworkKey(request.headers, today)
  });

  if (Math.random() < 0.01) after(() => purgeAudienceTemporaryData());

  const response = noContent();
  if (result === "recorded" || result === "duplicate") {
    if (sessionId) {
      response.cookies.set(audienceCookieNames.session, sessionId, {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
        maxAge: SESSION_INACTIVITY_SECONDS
      });
    }
    if (visitorId && visitorId !== existingVisitor) {
      response.cookies.set(audienceCookieNames.visitor, visitorId, {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
        maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS
      });
    }
  }
  return response;
}

function safeHost(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}
