"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { AudiencePageType } from "@/lib/audience/classify";

// Coleta discreta da audiência pública. Tudo aqui é "dispare e esqueça": falhas, bloqueadores
// ou lentidão não afetam a navegação nem a inscrição.

type AudiencePayload = {
  eventId: string;
  type: "page_view" | "form_start" | "ad_impression";
  pageType: AudiencePageType;
  workshopId: string | null;
  adId?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  referrerDomain?: string | null;
};

const sentEventIds = new Set<string>();

function endpoint() {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/audience`;
}

export function audienceEventId() {
  const cryptoApi = typeof crypto !== "undefined" ? crypto : undefined;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  cryptoApi?.getRandomValues?.(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function isOptedOut() {
  try {
    return /(?:^|;\s*)il_aud_optout=1(?:;|$)/.test(document.cookie);
  } catch {
    return false;
  }
}

function readOrigin() {
  try {
    const params = new URLSearchParams(window.location.search);
    let referrerDomain: string | null = null;
    if (document.referrer) {
      const referrer = new URL(document.referrer);
      if (referrer.host !== window.location.host) referrerDomain = referrer.hostname;
    }
    return {
      utmSource: params.get("utm_source"),
      utmMedium: params.get("utm_medium"),
      utmCampaign: params.get("utm_campaign"),
      referrerDomain
    };
  } catch {
    return {};
  }
}

export function sendAudienceEvent(payload: AudiencePayload) {
  if (typeof window === "undefined") return;
  if (sentEventIds.has(payload.eventId)) return;
  if (navigator.webdriver || isOptedOut()) return;
  sentEventIds.add(payload.eventId);
  const body = JSON.stringify(payload);
  const run = () => {
    try {
      void fetch(endpoint(), {
        method: "POST",
        body,
        keepalive: true,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" }
      }).catch(() => undefined);
    } catch {
      // Coleta indisponível: segue sem medir.
    }
  };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
  if (idle) idle(run, { timeout: 3000 });
  else window.setTimeout(run, 0);
}

// Executa quando a página estiver de fato visível (ignora pré-renderização e abas em segundo plano).
function whenVisible(callback: () => void) {
  const doc = document as Document & { prerendering?: boolean };
  const visible = () => document.visibilityState === "visible" && !doc.prerendering;
  if (visible()) {
    callback();
    return () => undefined;
  }
  const check = () => {
    if (!visible()) return;
    cleanup();
    callback();
  };
  const cleanup = () => {
    document.removeEventListener("visibilitychange", check);
    document.removeEventListener("prerenderingchange", check);
  };
  document.addEventListener("visibilitychange", check);
  document.addEventListener("prerenderingchange", check);
  return cleanup;
}

// Uma visualização por exibição real da página. O ID do evento é criado uma vez por montagem,
// então nova renderização, StrictMode ou reenvio não geram nova contagem; mudanças de filtro
// (query string) ou âncora não remontam o componente.
export function AudiencePageView({
  enabled,
  pageType,
  workshopId = null
}: {
  enabled: boolean;
  pageType: AudiencePageType;
  workshopId?: string | null;
}) {
  const [eventId] = useState(audienceEventId);

  useEffect(() => {
    if (!enabled) return;
    return whenVisible(() =>
      sendAudienceEvent({ eventId, type: "page_view", pageType, workshopId, ...readOrigin() })
    );
  }, [enabled, eventId, pageType, workshopId]);

  return null;
}

// Início de inscrição: primeira digitação ou escolha no formulário. O servidor também
// deduplica por sessão e workshop.
export function useFormStartTracking(enabled: boolean, workshopId: string) {
  const sent = useRef(false);
  return useCallback(() => {
    if (!enabled || sent.current) return;
    sent.current = true;
    sendAudienceEvent({
      eventId: audienceEventId(),
      type: "form_start",
      pageType: "registration_form",
      workshopId,
      ...readOrigin()
    });
  }, [enabled, workshopId]);
}

const noSubscription = () => () => undefined;

export function AudienceOptOutToggle() {
  // Lê o cookie só no navegador (no servidor fica nulo e o botão não é exibido).
  const cookieOptedOut = useSyncExternalStore<boolean | null>(noSubscription, isOptedOut, () => null);
  const [override, setOptedOut] = useState<boolean | null>(null);
  const optedOut = override ?? cookieOptedOut;

  function toggle() {
    const next = !optedOut;
    try {
      document.cookie = next
        ? `il_aud_optout=1; Max-Age=${400 * 24 * 60 * 60}; Path=/; SameSite=Lax`
        : "il_aud_optout=; Max-Age=0; Path=/; SameSite=Lax";
    } catch {
      return;
    }
    setOptedOut(next);
  }

  if (optedOut === null) return null;
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-white/70 p-4 ring-1 ring-white sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-neutral-700" aria-live="polite">
        {optedOut
          ? "Este navegador não está sendo contado na medição de audiência."
          : "Este navegador participa da medição de audiência (sem dados pessoais)."}
      </p>
      <button
        type="button"
        onClick={toggle}
        className="focus-ring inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-il-black bg-white px-5 text-sm font-semibold transition-colors duration-200 hover:bg-il-black hover:text-white motion-reduce:transition-none"
      >
        {optedOut ? "Voltar a participar" : "Não contar este navegador"}
      </button>
    </div>
  );
}
