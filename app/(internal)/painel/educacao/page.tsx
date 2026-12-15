import Link from "next/link";
import { EducationStaffShell } from "@/components/education/staff/staff-shell";
import { ImportDemosButton } from "@/components/education/staff/staff-forms";
import { editorialStatusLabels, editorialStatuses } from "@/lib/education/editorial";
import { listReviewQueue, listStaffExperiences, workingVersion } from "@/lib/education/editor/data";
import { hasEducationPermission } from "@/lib/education/permissions";
import { loadStaffPage } from "@/lib/education/staff-page";

export const metadata = { title: "IL Educação · Painel", robots: { index: false, follow: false } };

export default async function EducationPanelPage() {
  const { context, isInternal } = await loadStaffPage("viewEducationPanel");
  const [experiences, queue] = await Promise.all([listStaffExperiences(), listReviewQueue()]);
  const counts = Object.fromEntries(editorialStatuses.map((status) => [status, 0])) as Record<string, number>;
  for (const row of experiences.data) {
    const version = workingVersion(row);
    if (version) counts[version.editorialStatus] += 1;
  }
  const published = experiences.data.filter((row) => row.currentVersionId).length;
  const waiting = queue.filter((item) => item.editorialStatus === "inReview").length;
  return (
    <EducationStaffShell roles={context.staffRoles} email={context.email} isInternal={isInternal}>
      <h1 className="text-3xl font-black">IL Educação</h1>
      <p className="mt-1 text-neutral-600">Produção, revisão técnica e publicação de experiências.</p>
      {experiences.failed && <p className="mt-4 rounded-2xl bg-il-cream p-3 text-sm font-semibold">Não foi possível carregar os dados educacionais. Confirme se a migração 007/008 foi aplicada.</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[["Experiências publicadas", published], ["Aguardando revisão", waiting], ["Total de experiências", experiences.data.length]].map(([label, value]) => (
          <div key={String(label)} className="surface rounded-[1.5rem] p-5">
            <p className="text-sm font-semibold text-neutral-600">{label}</p>
            <p className="mt-2 text-4xl font-black tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <section className="surface mt-6 rounded-[1.5rem] p-5">
        <h2 className="font-black">Situação editorial (versão de trabalho)</h2>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-6">
          {editorialStatuses.map((status) => (
            <div key={status} className="rounded-xl bg-il-mist/70 p-3"><dt className="text-xs text-neutral-600">{editorialStatusLabels[status]}</dt><dd className="text-xl font-black">{counts[status]}</dd></div>
          ))}
        </dl>
      </section>
      <div className="mt-6 flex flex-wrap gap-3">
        {hasEducationPermission(context.staffRoles, "editExperiences") && <Link href="/painel/educacao/experiencias/nova" className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-black px-5 text-sm font-bold text-white">Nova experiência</Link>}
        {hasEducationPermission(context.staffRoles, "reviewExperiences") && <Link href="/painel/educacao/revisoes" className="focus-ring inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold ring-1 ring-il-line">Fila de revisão ({waiting})</Link>}
      </div>
      {hasEducationPermission(context.staffRoles, "editExperiences") && (
        <section className="surface mt-6 rounded-[1.5rem] p-5">
          <h2 className="font-black">Experiências demonstrativas</h2>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Cria como rascunho as cinco experiências de demonstração (consultório virtual, laboratório de materiais, exploração em camadas,
            linha do tempo e desafio visual). Elas usam personagens fictícias e marcadores neutros e só ficam visíveis aos alunos depois da
            revisão técnica e da publicação.
          </p>
          <div className="mt-4"><ImportDemosButton /></div>
        </section>
      )}
    </EducationStaffShell>
  );
}
