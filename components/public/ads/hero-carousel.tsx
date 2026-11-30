"use client";

/* eslint-disable @next/next/no-img-element -- artes já vêm no tamanho exato do espaço (validado no envio). */
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AdLabel, adClickHref } from "@/components/public/ads/ad-units";
import { useAdImpression } from "@/components/public/ads/tracked-ad";
import { adPlacementInfo, isExternalAdUrl, type PublicAd } from "@/lib/ads/placements";
import { cn } from "@/lib/utils";

const ROTATION_MS = 7000;

export function HeroCarousel({
  institutional,
  ads,
  enabled,
  headerOffset,
  className,
  style
}: {
  institutional: React.ReactNode;
  ads: PublicAd[];
  enabled: boolean;
  headerOffset: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const total = ads.length + 1;
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [inView, setInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const pointerStart = useRef<number | null>(null);

  const go = useCallback((next: number) => setIndex(((next % total) + total) % total), [total]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const element = rootRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting && entry.intersectionRatio > 0.4), { threshold: [0, 0.4, 1] });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const autoplay = total > 1 && !userPaused && !interacting && inView && !reducedMotion;
  useEffect(() => {
    if (!autoplay) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex((current) => (current + 1) % total);
    }, ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [autoplay, total]);

  if (!ads.length) {
    return (
      <section className={className} style={style}>
        {institutional}
      </section>
    );
  }

  return (
    <section
      ref={rootRef}
      aria-roledescription="carrossel"
      aria-label="Destaques do portal"
      className={cn("group/carousel", className)}
      style={style}
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(index + 1);
        if (event.key === "ArrowLeft") go(index - 1);
      }}
      onPointerDown={(event) => {
        pointerStart.current = event.pointerType === "mouse" ? null : event.clientX;
      }}
      onPointerUp={(event) => {
        if (pointerStart.current === null) return;
        const delta = event.clientX - pointerStart.current;
        pointerStart.current = null;
        if (Math.abs(delta) > 50) go(index + (delta < 0 ? 1 : -1));
      }}
    >
      <div aria-live={autoplay ? "off" : "polite"} className="relative">
        <div
          role="group"
          aria-roledescription="slide"
          aria-label={`1 de ${total}`}
          aria-hidden={index !== 0}
          inert={index !== 0}
          className={cn("relative pb-16 transition-opacity duration-500 ease-out motion-reduce:transition-none", index === 0 ? "opacity-100" : "opacity-0")}
        >
          {institutional}
        </div>
        {ads.map((ad, adIndex) => (
          <HeroAdSlide key={ad.id} ad={ad} position={adIndex + 2} total={total} active={index === adIndex + 1} enabled={enabled} headerOffset={headerOffset} />
        ))}
      </div>

      <div className="absolute inset-x-0 bottom-4 z-10 flex justify-center px-4 lg:justify-end lg:px-8">
        <div className="lg-dark flex items-center gap-1 rounded-full p-1">
          <button type="button" onClick={() => go(index - 1)} className="focus-ring grid h-9 w-9 place-items-center rounded-full text-white transition-colors duration-200 hover:bg-white/15 motion-reduce:transition-none" aria-label="Destaque anterior">
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <div className="flex items-center gap-1 px-1">
            {Array.from({ length: total }).map((_, dot) => (
              <button
                key={dot}
                type="button"
                onClick={() => go(dot)}
                aria-label={`Ir para o destaque ${dot + 1} de ${total}`}
                aria-current={dot === index ? "true" : undefined}
                className="focus-ring grid h-9 w-6 place-items-center rounded-full"
              >
                <span className={cn("h-2 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none", dot === index ? "w-5 bg-il-gold" : "w-2 bg-white/50")} />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => go(index + 1)} className="focus-ring grid h-9 w-9 place-items-center rounded-full text-white transition-colors duration-200 hover:bg-white/15 motion-reduce:transition-none" aria-label="Próximo destaque">
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
          {!reducedMotion && (
            <button
              type="button"
              onClick={() => setUserPaused((value) => !value)}
              className="focus-ring grid h-9 w-9 place-items-center rounded-full text-white transition-colors duration-200 hover:bg-white/15 motion-reduce:transition-none"
              aria-label={userPaused ? "Retomar troca automática" : "Pausar troca automática"}
            >
              {userPaused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function HeroAdSlide({
  ad,
  position,
  total,
  active,
  enabled,
  headerOffset
}: {
  ad: PublicAd;
  position: number;
  total: number;
  active: boolean;
  enabled: boolean;
  headerOffset: string;
}) {
  const ref = useAdImpression({ adId: ad.id, pageType: "home", enabled, active });
  const external = isExternalAdUrl(ad.targetUrl);
  const { width, height } = adPlacementInfo.home_hero.format;
  return (
    <div
      ref={ref as React.RefObject<HTMLDivElement>}
      role="group"
      aria-roledescription="slide"
      aria-label={`${position} de ${total}`}
      aria-hidden={!active}
      inert={!active}
      className={cn(
        "absolute inset-0 overflow-hidden transition-opacity duration-500 ease-out motion-reduce:transition-none",
        active ? "z-[1] opacity-100" : "pointer-events-none opacity-0"
      )}
    >
      {ad.imageUrl && (
        <img src={ad.imageUrl} alt={ad.imageAlt ?? ""} width={width} height={height} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(17,17,17,0.88)_0%,rgba(17,17,17,0.55)_45%,rgba(17,17,17,0.1)_100%)]" />
      <div className="container-page relative flex h-full flex-col justify-center gap-5 pb-20" style={{ paddingTop: headerOffset }}>
        <AdLabel ad={ad} tone="dark" className="self-start" />
        {ad.headline && <p className="max-w-2xl text-4xl font-black leading-[1.05] sm:text-5xl lg:text-6xl">{ad.headline}</p>}
        {ad.body && <p className="max-w-xl text-lg leading-8 text-white/90">{ad.body}</p>}
        <a
          href={adClickHref(ad)}
          rel={external ? "sponsored noopener noreferrer" : "sponsored"}
          target={external ? "_blank" : undefined}
          className="focus-ring inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-il-gold px-6 text-sm font-bold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_14px_30px_-14px_rgba(201,164,106,0.9)] transition-colors duration-200 hover:bg-[#d4b27c] motion-reduce:transition-none"
        >
          {ad.ctaLabel ?? "Saiba mais"}
          <ArrowUpRight className="h-4 w-4" aria-hidden />
          {!ad.headline && <span className="sr-only">: {ad.imageAlt ?? `anúncio de ${ad.advertiser}`}</span>}
        </a>
      </div>
    </div>
  );
}

// Prévia do slide patrocinado para o painel (sem contagem de exibição).
export function HeroAdPreview({ ad }: { ad: PublicAd }) {
  return (
    <div className="relative aspect-[1920/800] min-h-[260px] overflow-hidden rounded-[1.75rem] bg-il-black text-white [&_.container-page]:px-6 [&_p.text-4xl]:text-2xl [&_p.text-lg]:text-sm">
      <HeroAdSlide ad={ad} position={2} total={2} active enabled={false} headerOffset="0px" />
    </div>
  );
}
