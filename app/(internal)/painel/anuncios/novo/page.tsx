import Link from "next/link";
import { AdForm } from "@/components/internal/ads/ad-form";
import { InternalShell } from "@/components/internal/internal-shell";
import { requireProfile } from "@/lib/auth";
import { listWorkshopOptionsForAds } from "@/lib/ads/admin";
import { isoToBahiaLocal } from "@/lib/ads/time";

export const metadata = { title: "Novo anúncio", robots: { index: false, follow: false } };

export default async function NewAdPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const profile = await requireProfile("manageAds");
  const params = await searchParams;
  const workshops = await listWorkshopOptionsForAds().catch(() => []);
  return (
    <InternalShell profile={profile}>
      <div className="mb-6">
        <Link href="/painel/anuncios" className="focus-ring inline-flex min-h-9 items-center rounded-full bg-white/70 px-4 text-sm font-bold ring-1 ring-white hover:bg-white">
          Voltar aos anúncios
        </Link>
        <h1 className="mt-4 text-3xl font-black">Novo anúncio</h1>
        <p className="mt-2 text-neutral-600">Escolha o espaço, envie a arte e confira a prévia antes de publicar.</p>
      </div>
      {params.erro && (
        <div role="alert" className="mb-5 rounded-2xl border border-il-gold/70 bg-white/85 p-4 text-sm font-semibold">
          {params.erro}
        </div>
      )}
      <AdForm
        workshops={workshops}
        initial={{
          name: "",
          advertiser: "",
          kind: "sponsored",
          placement: "home_hero",
          headline: "",
          body: "",
          ctaLabel: "",
          targetUrl: "https://",
          imageAlt: "",
          imageUrl: null,
          workshopId: "",
          startsAt: isoToBahiaLocal(new Date().toISOString()),
          endsAt: "",
          status: "active",
          weight: 1
        }}
      />
    </InternalShell>
  );
}
