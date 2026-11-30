import { Suspense } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AudienceSection, AudienceSectionSkeleton } from "@/components/internal/audience/audience-section";
import { InternalShell } from "@/components/internal/internal-shell";
import { MetricCard } from "@/components/internal/metric-card";
import { requireProfile } from "@/lib/auth";
import { getDashboardData } from "@/lib/supabase/admin-queries";

export const metadata = { title: "Painel", robots: { index: false, follow: false } };

export default async function DashboardPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireProfile("readReports");
  const [data, params] = await Promise.all([getDashboardData(), searchParams]);
  return (
    <InternalShell profile={profile}>
      <div className="mb-6">
        <h1 className="text-3xl font-black">Painel</h1>
        <p className="mt-2 text-neutral-600">Acompanhamento operacional dos workshops e inscrições.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <MetricCard label="Aguardando contato" value={data.pendingContacts} hint="Novas inscrições e pendências" href="/painel/inscricoes" />
        <MetricCard label="Confirmados" value={data.confirmed} href="/painel/inscricoes" />
        <MetricCard label="Lista de espera" value={data.waitlisted} href="/painel/inscricoes" />
        <MetricCard label="Workshops futuros" value={data.workshops.length} href="/painel/workshops" />
      </div>

      <Suspense fallback={<AudienceSectionSkeleton />}>
        <AudienceSection searchParams={params} />
      </Suspense>

      <section className="lg-panel lg-sheen mt-10 rounded-[1.75rem] p-6">
        <h2 className="text-xl font-black">Próximos workshops</h2>
        <div className="mt-4 grid gap-3">
          {data.workshops.map((workshop: any) => (
            <div key={workshop.id} className="flex flex-col justify-between gap-2 rounded-2xl bg-white/70 p-4 ring-1 ring-white sm:flex-row">
              <strong>{workshop.title}</strong>
              <span className="text-sm text-neutral-600">{format(new Date(workshop.startsAt), "dd/MM/yyyy HH:mm", { locale: ptBR })} · {workshop.status}</span>
            </div>
          ))}
          {!data.workshops.length && <p className="text-neutral-600">Nenhum workshop futuro cadastrado.</p>}
        </div>
      </section>
    </InternalShell>
  );
}
