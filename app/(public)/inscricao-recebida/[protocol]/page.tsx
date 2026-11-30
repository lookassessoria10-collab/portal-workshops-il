import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { AdStrip } from "@/components/public/ads/ad-units";
import { RegistrationRemembered } from "@/components/public/exit-intent";
import { PublicShell } from "@/components/public/public-shell";
import { getPageAds } from "@/lib/ads/server";
import { isAudienceCollectionEnabled } from "@/lib/audience/config";
import { LinkButton } from "@/components/ui/button";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Inscrição recebida",
  robots: { index: false, follow: false }
};

export default async function RegistrationSuccessPage({ params }: { params: Promise<{ protocol: string }> }) {
  const { protocol } = await params;
  const successAd = (await getPageAds(["success_page"])).success_page?.[0] ?? null;
  let registration: any = null;
  try {
    const supabase = createSupabaseAdminClient();
    const { data } = await supabase
      .from("registrations")
      .select("protocol,fullName,selectedShift,workshop:workshops(title,slug,startsAt)")
      .eq("protocol", protocol)
      .single();
    registration = data;
  } catch {
    registration = null;
  }

  return (
    <PublicShell audience={{ pageType: "registration_success" }}>
      <main className="container-page grid min-h-[60vh] place-items-center py-12">
        <section className="lg-panel lg-sheen w-full max-w-2xl rounded-[2rem] p-6 text-center sm:p-10">
          <span className="lg-icon mx-auto h-16 w-16"><CheckCircle2 className="h-8 w-8 text-il-goldDark" aria-hidden /></span>
          <h1 className="mt-4 text-3xl font-black">Recebemos sua inscrição.</h1>
          <p className="mt-3 leading-7 text-neutral-700">
            A equipe da IL Distribuidora analisará os dados e entrará em contato pelo WhatsApp
            informado. A vaga será considerada confirmada somente após esse contato.
          </p>
          <div className="lg-panel-strong mt-6 rounded-2xl p-5 text-left">
            <p className="text-sm text-neutral-600">Protocolo</p>
            <strong className="text-xl">{protocol}</strong>
            {registration?.workshop?.title && (
              <p className="mt-3 text-sm text-neutral-700">{registration.workshop.title}</p>
            )}
          </div>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <LinkButton href="/#workshops" variant="gold">Voltar aos workshops</LinkButton>
            {registration?.workshop?.slug && (
              <LinkButton href={`/workshops/${registration.workshop.slug}`} variant="glass">
                Ver workshop
              </LinkButton>
            )}
          </div>
          <p className="mt-4 text-xs text-neutral-500">
            Você pode adicionar a data ao calendário, mas a participação depende da confirmação da equipe.
          </p>
        </section>
        {successAd && (
          <div className="mt-8 w-full max-w-4xl">
            <AdStrip ad={successAd} enabled={isAudienceCollectionEnabled()} pageType="registration_success" />
          </div>
        )}
        <RegistrationRemembered />
      </main>
    </PublicShell>
  );
}
