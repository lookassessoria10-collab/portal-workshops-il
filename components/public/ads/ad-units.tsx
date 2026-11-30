/* eslint-disable @next/next/no-img-element -- artes já vêm no tamanho exato do espaço (validado no envio). */
import { ArrowUpRight } from "lucide-react";
import { TrackedAd } from "@/components/public/ads/tracked-ad";
import { adKindLabels, adPlacementInfo, isExternalAdUrl, type PublicAd } from "@/lib/ads/placements";
import type { AudiencePageType } from "@/lib/audience/classify";
import { cn } from "@/lib/utils";

export function adClickHref(ad: Pick<PublicAd, "id">) {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/anuncios/${ad.id}`;
}

function linkProps(ad: PublicAd) {
  const external = isExternalAdUrl(ad.targetUrl);
  return {
    href: adClickHref(ad),
    rel: external ? "sponsored noopener noreferrer" : "sponsored",
    target: external ? "_blank" : undefined
  };
}

export function AdLabel({ ad, tone = "light", className }: { ad: Pick<PublicAd, "kind" | "advertiser">; tone?: "light" | "dark"; className?: string }) {
  const text = ad.kind === "house" ? adKindLabels.house : `${adKindLabels.sponsored} · ${ad.advertiser}`;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 truncate rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide",
        tone === "dark" ? "lg-dark text-white/90" : "bg-white/75 text-il-graphite ring-1 ring-white",
        className
      )}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-il-gold" />
      {text}
    </span>
  );
}

function AdCta({ ad, className }: { ad: PublicAd; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-il-gold px-5 text-sm font-semibold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] transition-colors duration-200 group-hover:bg-[#d4b27c] motion-reduce:transition-none",
        className
      )}
    >
      {ad.ctaLabel ?? "Saiba mais"}
      <ArrowUpRight className="h-4 w-4" />
    </span>
  );
}

// Card patrocinado na agenda: mesmo formato dos cards de workshop, com rótulo claro.
export function SponsoredFeedCard({ ad, enabled, pageType }: { ad: PublicAd; enabled: boolean; pageType: AudiencePageType }) {
  const { width, height } = adPlacementInfo.home_feed.format;
  return (
    <TrackedAd adId={ad.id} pageType={pageType} enabled={enabled} className="h-full">
      <article className="lg-panel lg-sheen group relative flex h-full flex-col rounded-[1.75rem] p-2 transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[1.35rem] bg-il-black">
          {ad.imageUrl && (
            <img src={ad.imageUrl} alt={ad.imageAlt ?? ""} width={width} height={height} loading="lazy" decoding="async" className="h-full w-full object-cover" />
          )}
          <AdLabel ad={ad} tone="dark" className="absolute left-3 top-3 max-w-[85%]" />
        </div>
        <div className="flex flex-1 flex-col gap-3 px-3 pb-3 pt-5">
          {ad.headline && (
            <h3 className="text-xl font-black leading-tight">
              <a {...linkProps(ad)} className="focus-ring rounded after:absolute after:inset-0 after:rounded-[1.75rem] after:content-['']">
                {ad.headline}
              </a>
            </h3>
          )}
          {!ad.headline && (
            <a {...linkProps(ad)} className="focus-ring absolute inset-0 rounded-[1.75rem]">
              <span className="sr-only">{ad.imageAlt ?? `Anúncio de ${ad.advertiser}`}</span>
            </a>
          )}
          {ad.body && <p className="text-sm leading-6 text-neutral-600">{ad.body}</p>}
          <AdCta ad={ad} className="mt-auto" />
        </div>
      </article>
    </TrackedAd>
  );
}

// Faixa larga (parceiro e tela de inscrição recebida).
export function AdStrip({ ad, enabled, pageType, className }: { ad: PublicAd; enabled: boolean; pageType: AudiencePageType; className?: string }) {
  const { width, height } = adPlacementInfo.home_strip.format;
  return (
    <TrackedAd adId={ad.id} pageType={pageType} enabled={enabled} className={className}>
      <aside aria-label={ad.kind === "house" ? "Destaque IL" : `Anúncio de ${ad.advertiser}`} className="lg-panel lg-sheen group relative grid gap-4 rounded-[1.75rem] p-2 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] md:items-center">
        <div className="overflow-hidden rounded-[1.35rem] bg-il-black">
          {ad.imageUrl && (
            <img src={ad.imageUrl} alt={ad.imageAlt ?? ""} width={width} height={height} loading="lazy" decoding="async" className="aspect-[4/1] h-full w-full object-cover" />
          )}
        </div>
        <div className="flex flex-col items-start gap-3 px-3 pb-3 md:py-3 md:pr-5">
          <AdLabel ad={ad} />
          {ad.headline && <p className="text-lg font-black leading-snug">{ad.headline}</p>}
          {ad.body && <p className="text-sm leading-6 text-neutral-600">{ad.body}</p>}
          <a {...linkProps(ad)} className="focus-ring rounded-full after:absolute after:inset-0 after:rounded-[1.75rem] after:content-['']">
            <span className="sr-only">{ad.headline ?? `Anúncio de ${ad.advertiser}`}: </span>
            <AdCta ad={ad} />
          </a>
        </div>
      </aside>
    </TrackedAd>
  );
}

// Destaque quadrado na página do workshop.
export function AdSquare({ ad, enabled, pageType }: { ad: PublicAd; enabled: boolean; pageType: AudiencePageType }) {
  const { width, height } = adPlacementInfo.workshop_sidebar.format;
  return (
    <TrackedAd adId={ad.id} pageType={pageType} enabled={enabled}>
      <aside aria-label={ad.kind === "house" ? "Destaque IL" : `Anúncio de ${ad.advertiser}`} className="lg-panel lg-sheen group relative grid gap-3 rounded-[1.75rem] p-2">
        <div className="relative overflow-hidden rounded-[1.35rem] bg-il-black">
          {ad.imageUrl && (
            <img src={ad.imageUrl} alt={ad.imageAlt ?? ""} width={width} height={height} loading="lazy" decoding="async" className="aspect-square h-full w-full object-cover" />
          )}
          <AdLabel ad={ad} tone="dark" className="absolute left-3 top-3 max-w-[85%]" />
        </div>
        <div className="grid gap-2 px-3 pb-3">
          {ad.headline && <p className="font-black leading-snug">{ad.headline}</p>}
          {ad.body && <p className="text-sm leading-6 text-neutral-600">{ad.body}</p>}
          <a {...linkProps(ad)} className="focus-ring mt-1 rounded-full after:absolute after:inset-0 after:rounded-[1.75rem] after:content-['']">
            <span className="sr-only">{ad.headline ?? `Anúncio de ${ad.advertiser}`}: </span>
            <AdCta ad={ad} className="w-full" />
          </a>
        </div>
      </aside>
    </TrackedAd>
  );
}
