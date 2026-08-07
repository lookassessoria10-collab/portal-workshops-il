import Link from "next/link";
import { InternalShell } from "@/components/internal/internal-shell";
import { LinkButton } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { getAdminWorkshops } from "@/lib/supabase/admin-queries";

export default async function AdminWorkshopsPage() {
  const profile = await requireProfile("manageWorkshops");
  const workshops = await getAdminWorkshops();
  return (
    <InternalShell profile={profile}>
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black">Workshops</h1>
          <p className="mt-2 text-neutral-600">Crie, publique, conclua e acompanhe encontros.</p>
        </div>
        <LinkButton href="/painel/workshops/novo">Criar workshop</LinkButton>
      </div>
      <div className="surface overflow-hidden rounded-lg">
        <table className="w-full text-left text-sm">
          <thead className="bg-il-black text-white">
            <tr>
              {["Título", "Data", "Situação", "Unidade", "Ações"].map((header) => <th key={header} className="px-4 py-3">{header}</th>)}
            </tr>
          </thead>
          <tbody>
            {workshops.map((workshop: any) => (
              <tr key={workshop.id} className="border-t border-il-line">
                <td className="px-4 py-3 font-bold">{workshop.title}</td>
                <td className="px-4 py-3">{new Date(workshop.startsAt).toLocaleString("pt-BR")}</td>
                <td className="px-4 py-3">{workshop.status}</td>
                <td className="px-4 py-3">{workshop.unit?.name ?? "Sem unidade"}</td>
                <td className="px-4 py-3">
                  <Link className="font-bold text-il-black underline decoration-il-accent decoration-2 underline-offset-4" href={`/painel/inscricoes?workshopId=${workshop.id}`}>Inscrições</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </InternalShell>
  );
}
