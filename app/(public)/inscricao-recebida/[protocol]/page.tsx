import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { LinkButton } from "@/components/ui/button";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Inscrição recebida",
  robots: { index: false, follow: false }
};

export default async function RegistrationSuccessPage({ params }: { params: Promise<{ protocol: string }> }) {
  const { protocol } = await params;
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
        <section className="surface max-w-2xl rounded-lg p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-il-black" />
          <h1 className="mt-4 text-3xl font-black">Recebemos sua inscrição.</h1>
          <p className="mt-3 leading-7 text-neutral-700">
            A equipe da IL Distribuidora analisará os dados e entrará em contato pelo WhatsApp
            informado. A vaga será considerada confirmada somente após esse contato.
          </p>
          <div className="mt-6 rounded-md bg-il-cream p-4 text-left">
            <p className="text-sm text-neutral-600">Protocolo</p>
            <strong className="text-xl">{protocol}</strong>
            {registration?.workshop?.title && (
              <p className="mt-3 text-sm text-neutral-700">{registration.workshop.title}</p>
            )}
          </div>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <LinkButton href="/#workshops">Voltar aos workshops</LinkButton>
            {registration?.workshop?.slug && (
              <LinkButton href={`/workshops/${registration.workshop.slug}`} variant="secondary">
                Ver workshop
              </LinkButton>
            )}
          </div>
          <p className="mt-4 text-xs text-neutral-500">
            Você pode adicionar a data ao calendário, mas a participação depende da confirmação da equipe.
          </p>
        </section>
      </main>
    </PublicShell>
  );
}
