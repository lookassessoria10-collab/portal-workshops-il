import { InternalShell } from "@/components/internal/internal-shell";
import { MetricCard } from "@/components/internal/metric-card";
import { requireProfile } from "@/lib/auth";
import { getDashboardData } from "@/lib/supabase/admin-queries";

export default async function ReportsPage() {
  const profile = await requireProfile("readReports");
  const data = await getDashboardData();
  const confirmationRate = data.confirmed + data.pendingContacts > 0
    ? Math.round((data.confirmed / (data.confirmed + data.pendingContacts)) * 100)
    : 0;
  return (
    <InternalShell profile={profile}>
      <h1 className="text-3xl font-black">Relatórios</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-4">
        <MetricCard label="Total de confirmados" value={data.confirmed} />
        <MetricCard label="Lista de espera" value={data.waitlisted} />
        <MetricCard label="Pendentes" value={data.pendingContacts} />
        <MetricCard label="Taxa de confirmação" value={`${confirmationRate}%`} />
      </div>
      <div className="surface mt-6 rounded-lg p-6">
        <h2 className="text-xl font-black">Exportação</h2>
        <p className="mt-2 text-neutral-600">
          As exportações devem respeitar permissões e gerar registros em auditLogs. A rota de CSV pode ser
          conectada ao mesmo filtro desta tela.
        </p>
      </div>
    </InternalShell>
  );
}
