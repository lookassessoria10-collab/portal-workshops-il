import { InternalShell } from "@/components/internal/internal-shell";
import { WorkshopForm } from "@/components/internal/workshop-form";
import { requireProfile } from "@/lib/auth";
import { getAuxiliaryData } from "@/lib/supabase/admin-queries";

export default async function NewWorkshopPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const profile = await requireProfile("manageWorkshops");
  const params = await searchParams;
  const data = await getAuxiliaryData();
  return (
    <InternalShell profile={profile}>
      <div className="mb-6">
        <h1 className="text-3xl font-black">Novo workshop</h1>
        <p className="mt-2 text-neutral-600">Salve como rascunho ou publique quando os dados essenciais estiverem completos.</p>
      </div>
      {params.erro && (
        <div className="mb-5 rounded-md border border-il-line bg-white p-4 text-sm font-semibold text-il-black">
          {params.erro}
        </div>
      )}
      <WorkshopForm categories={data.categories} units={data.units} venues={data.venues} />
    </InternalShell>
  );
}
