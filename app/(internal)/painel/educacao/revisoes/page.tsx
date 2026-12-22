import Link from "next/link";
import { EducationStaffShell } from "@/components/education/staff/staff-shell";
import { editorialStatusLabels } from "@/lib/education/editorial";
import { canPublishDirectly } from "@/lib/education/auth";
import { listReviewQueue } from "@/lib/education/editor/data";
import { loadStaffPage } from "@/lib/education/staff-page";

export const metadata = { title: "Revisões · IL Educação", robots: { index: false, follow: false } };

export default async function ReviewQueuePage() {
  const { context, isInternal } = await loadStaffPage("viewEducationPanel");
  const [queue, direct] = await Promise.all([listReviewQueue(), canPublishDirectly()]);
  const date = (value: string | null) => (value ? new Date(value).toLocaleString("pt-BR", { timeZone: "America/Bahia" }) : "—");
  return (
    <EducationStaffShell roles={context.staffRoles} email={context.email} isInternal={isInternal}>
      <h1 className="text-3xl font-black">Revisão técnica</h1>
      <p className="mt-1 max-w-2xl text-neutral-600">{direct ? "Sua conta pode publicar direto, sem esperar a revisão." : "Somente conteúdo aprovado por revisor diferente do autor pode ser publicado."} Revise texto, imagens (licença e caráter fictício), gabaritos, comentários, ramificações e referências.</p>
      <ul className="surface mt-6 divide-y divide-il-line rounded-[1.5rem]">
        {queue.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div>
              <Link href={`/painel/educacao/experiencias/${item.experienceId}?versao=${item.id}`} className="focus-ring rounded font-bold hover:underline">{item.title} · v{item.versionNumber}</Link>
              <p className="text-neutral-600">Enviada em {date(item.submittedAt)}{item.createdBy === context.userId && (direct ? " · você é o autor (pode publicar direto)" : " · você é o autor (não pode revisar)")}</p>
            </div>
            <span className="rounded-full bg-il-mist px-3 py-1 text-xs font-bold">{editorialStatusLabels[item.editorialStatus]}</span>
          </li>
        ))}
        {!queue.length && <li className="p-6 text-sm text-neutral-600">Nada aguardando revisão.</li>}
      </ul>
    </EducationStaffShell>
  );
}
