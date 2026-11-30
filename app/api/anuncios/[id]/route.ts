import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getAdTarget, recordAdEvent } from "@/lib/ads/server";
import { isUuid, isAutomatedUserAgent } from "@/lib/audience/classify";
import { getAudienceEnvironment, isAudienceCollectionEnabled } from "@/lib/audience/config";
import { clientNetworkKey } from "@/lib/audience/identity";
import { dateInTimeZone } from "@/lib/audience/periods";
import { isExcludedBrowser } from "@/lib/audience/server";
import { normalizeAdTargetUrl } from "@/lib/ads/placements";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Clique em anúncio: conta o clique (sem robôs, prévias de link ou equipe) e leva ao destino.
// O destino vem sempre do banco, nunca da URL, para a rota não servir de redirecionamento aberto.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const home = new URL(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`, request.url);
  if (!isUuid(id)) return NextResponse.redirect(home, 303);

  const ad = await getAdTarget(id);
  const target = ad && ad.status !== "archived" ? normalizeAdTargetUrl(ad.targetUrl) : null;
  if (!ad || !target) return NextResponse.redirect(home, 303);

  const countable =
    ad.status === "active" &&
    isAudienceCollectionEnabled() &&
    !isAutomatedUserAgent(request.headers.get("user-agent")) &&
    !isExcludedBrowser(request.cookies.getAll()) &&
    !request.headers.get("next-router-prefetch") &&
    request.headers.get("purpose") !== "prefetch";
  if (countable) {
    await recordAdEvent({
      eventId: randomUUID(),
      environment: getAudienceEnvironment(),
      adId: ad.id,
      type: "click",
      rateKey: clientNetworkKey(request.headers, dateInTimeZone(new Date()))
    });
  }

  const destination = target.startsWith("/") ? new URL(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${target}`, request.url) : new URL(target);
  const response = NextResponse.redirect(destination, 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
