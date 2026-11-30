"use client";

import { useEffect, useRef, useState } from "react";
import { audienceEventId, sendAudienceEvent } from "@/components/public/audience-tracker";
import type { AudiencePageType } from "@/lib/audience/classify";

// Conta uma exibição quando o anúncio fica ao menos 50% visível por 1 segundo, com a aba
// visível e (no carrossel) com o slide ativo. Uma vez por exibição da página.
export function useAdImpression({
  adId,
  pageType,
  enabled,
  active = true
}: {
  adId: string;
  pageType: AudiencePageType;
  enabled: boolean;
  active?: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [eventId] = useState(audienceEventId);
  const sent = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (!enabled || !active || sent.current || !element || typeof IntersectionObserver === "undefined") return;
    let timer: number | undefined;
    const clear = () => {
      if (timer) window.clearTimeout(timer);
      timer = undefined;
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5 && document.visibilityState === "visible") {
          if (!timer) {
            timer = window.setTimeout(() => {
              sent.current = true;
              observer.disconnect();
              sendAudienceEvent({ eventId, type: "ad_impression", pageType, workshopId: null, adId });
            }, 1000);
          }
        } else {
          clear();
        }
      },
      { threshold: [0, 0.5, 1] }
    );
    observer.observe(element);
    return () => {
      clear();
      observer.disconnect();
    };
  }, [enabled, active, eventId, pageType, adId]);

  return ref;
}

export function TrackedAd({
  adId,
  pageType,
  enabled,
  className,
  children
}: {
  adId: string;
  pageType: AudiencePageType;
  enabled: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useAdImpression({ adId, pageType, enabled });
  return (
    <div ref={ref as React.RefObject<HTMLDivElement>} className={className}>
      {children}
    </div>
  );
}
