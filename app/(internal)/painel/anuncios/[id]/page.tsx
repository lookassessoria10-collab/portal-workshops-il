import Link from "next/link";
import { notFound } from "next/navigation";
import { AdForm } from "@/components/internal/ads/ad-form";
import { InternalShell } from "@/components/internal/internal-shell";
import { requireProfile } from "@/lib/auth";
import { getAdminAd, listWorkshopOptionsForAds } from "@/lib/ads/admin";
import { isoToBahiaLocal } from "@/lib/ads/time";
import { isUuid } from "@/lib/audience/classify";

export const metadata = { title: "Editar anúncio", robots: { index: false, follow: false } };

export default async function EditAdPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const profile = await requireProfile("manageAds");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const [ad, workshops] = await Promise.all([getAdminAd(id), listWorkshopOptionsForAds().catch(() => [])]);
  if (!ad || ad.status === "archived") notFound();
  return (
    <InternalShell profile={profile}>
      <div className="mb-6">
        <Link href="/painel/anuncios" className="focus-ring inline-flex min-h-9 items-center rounded-full bg-white/70 px-4 text-sm font-bold ring-1 ring-white hover:bg-white">
          Voltar aos anúncios
        </Link>
        <h1 className="mt-4 text-3xl font-black">Editar anúncio</h1>
        <p className="mt-2 text-neutral-600">{ad.name}</p>
      </div>
      {query.erro && (
        <div role="alert" className="mb-5 rounded-2xl border border-il-gold/70 bg-white/85 p-4 text-sm font-semibold">
          {query.erro}
        </div>
      )}
      <AdForm
        workshops={workshops}
        initial={{
          id: ad.id,
          name: ad.name,
          advertiser: ad.advertiser,
          kind: ad.kind,
          placement: ad.placement,
          headline: ad.headline ?? "",
          body: ad.body ?? "",
          ctaLabel: ad.ctaLabel ?? "",
          targetUrl: ad.targetUrl,
          imageAlt: ad.imageAlt ?? "",
          imageUrl: ad.imageUrl,
          workshopId: ad.workshopId ?? "",
          startsAt: isoToBahiaLocal(ad.startsAt),
          endsAt: isoToBahiaLocal(ad.endsAt),
          status: ad.status === "paused" ? "paused" : "active",
          weight: ad.weight
        }}
      />
    </InternalShell>
  );
}
