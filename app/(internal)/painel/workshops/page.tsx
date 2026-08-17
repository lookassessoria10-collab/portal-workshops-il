import Link from "next/link";
import { InternalShell } from "@/components/internal/internal-shell";
import { WorkshopDeleteButton } from "@/components/internal/workshop-delete-button";
import { LinkButton } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { getAdminWorkshops } from "@/lib/supabase/admin-queries";

export default async function AdminWorkshopsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const profile = await requireProfile("manageWorkshops");
  const params = await searchParams;
  const workshops = await getAdminWorkshops();
  return (
    <InternalShell profile={profile}>
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black">Workshops</h1>
          <p className="mt-2 text-neutral-600">Crie, edite, publique e acompanhe encontros.</p>
        </div>
        <LinkButton href="/painel/workshops/novo">Criar workshop</LinkButton>
      </div>
      {params.aviso && (
        <div className="mb-5 rounded-md border border-il-line bg-white p-4 text-sm font-semibold text-il-black">
          {params.aviso}
        </div>
      )}
      {params.erro && (
        <div className="mb-5 rounded-md border border-il-line bg-white p-4 text-sm font-semibold text-il-black">
          {params.erro}
        </div>
      )}
      <div className="surface overflow-hidden rounded-lg">
        <table className="w-full text-left text-sm">
          <thead className="bg-il-black text-white">
            <tr>
              {["Título", "Data", "Situação", "Unidade", "Inscritos", "Ações"].map((header) => (
                <th key={header} className="px-4 py-3">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {workshops.map((workshop: any) => (
              <tr key={workshop.id} className="border-t border-il-line">
                <td className="px-4 py-3 font-bold">
                  <Link className="underline decoration-il-accent decoration-2 underline-offset-4" href={`/painel/workshops/${workshop.id}`}>
                    {workshop.title}
                  </Link>
                </td>
                <td className="px-4 py-3">{new Date(workshop.startsAt).toLocaleString("pt-BR")}</td>
                <td className="px-4 py-3">{workshop.status}</td>
                <td className="px-4 py-3">{workshop.unitName ?? workshop.unit?.name ?? "Sem unidade"}</td>
                <td className="px-4 py-3 font-bold tabular-nums">
                  {workshop.receivedCount} / {workshop.registrationLimit ?? "Sem limite"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link className="font-bold text-il-black underline decoration-il-accent decoration-2 underline-offset-4" href={`/painel/workshops/${workshop.id}/editar`}>
                      Editar
                    </Link>
                    <Link className="font-bold text-il-black underline decoration-il-accent decoration-2 underline-offset-4" href={`/painel/inscricoes?workshopId=${workshop.id}`}>
                      Inscrições
                    </Link>
                    <WorkshopDeleteButton workshopId={workshop.id} />
                  </div>
                </td>
              </tr>
            ))}
            {workshops.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-center text-neutral-600" colSpan={6}>
                  Nenhum workshop cadastrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </InternalShell>
  );
}
