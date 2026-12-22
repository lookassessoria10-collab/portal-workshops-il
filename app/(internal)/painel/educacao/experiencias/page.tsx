import Link from "next/link";
import { EducationStaffShell } from "@/components/education/staff/staff-shell";
import { experienceKindLabels } from "@/lib/education/dashboard";
import { editorialStatusLabels } from "@/lib/education/editorial";
import { listStaffExperiences, workingVersion } from "@/lib/education/editor/data";
import { hasEducationPermission } from "@/lib/education/permissions";
import { loadStaffPage } from "@/lib/education/staff-page";

export const metadata = { title: "Experiências · IL Educação", robots: { index: false, follow: false } };
const accessLabels = { public: "Público", free: "Gratuito", premium: "Exclusivo" } as const;

export default async function StaffExperiencesPage() {
  const { context, isInternal } = await loadStaffPage("viewEducationPanel");
  const experiences = await listStaffExperiences();
  return (
    <EducationStaffShell roles={context.staffRoles} email={context.email} isInternal={isInternal}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-black">Experiências</h1>
        {hasEducationPermission(context.staffRoles, "editExperiences") && <Link href="/painel/educacao/experiencias/nova" className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-black px-5 text-sm font-bold text-white">Nova experiência</Link>}
      </div>
      <div className="surface mt-6 overflow-x-auto rounded-[1.5rem]">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-neutral-600">
            <tr><th className="p-4">Título</th><th className="p-4">Tipo</th><th className="p-4">Acesso</th><th className="p-4">Versão de trabalho</th><th className="p-4">Publicada</th></tr>
          </thead>
          <tbody className="divide-y divide-il-line">
            {experiences.data.map((row) => {
              const version = workingVersion(row);
              return (
                <tr key={row.id} className={row.archivedAt ? "opacity-60" : undefined}>
                  <td className="p-4"><Link href={`/painel/educacao/experiencias/${row.id}`} className="focus-ring rounded font-bold hover:underline">{version?.title ?? row.slug}</Link><span className="block font-mono text-xs text-neutral-500">{row.slug}</span></td>
                  <td className="p-4">{experienceKindLabels[row.kind] ?? row.kind}</td>
                  <td className="p-4">{accessLabels[row.accessLevel]}</td>
                  <td className="p-4">{version ? `v${version.versionNumber} · ${editorialStatusLabels[version.editorialStatus]}` : "—"}</td>
                  <td className="p-4">{row.currentVersionId ? `v${row.versions.find((item) => item.id === row.currentVersionId)?.versionNumber ?? "?"}` : "—"}</td>
                </tr>
              );
            })}
            {!experiences.data.length && <tr><td colSpan={5} className="p-6 text-neutral-600">Nenhuma experiência cadastrada.</td></tr>}
          </tbody>
        </table>
      </div>
    </EducationStaffShell>
  );
}
