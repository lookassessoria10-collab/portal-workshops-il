import { redirect } from "next/navigation";
import { InternalShell } from "@/components/internal/internal-shell";
import { WorkshopForm } from "@/components/internal/workshop-form";
import { LinkButton } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { getAuxiliaryData } from "@/lib/supabase/admin-queries";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export default async function EditWorkshopPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const profile = await requireProfile("manageWorkshops");
  const { id } = await params;
  const query = await searchParams;
  const supabase = createSupabaseAdminClient();
  const [{ data: workshop, error }, auxiliaryData] = await Promise.all([
    supabase.from("workshops").select("*").eq("id", id).single(),
    getAuxiliaryData()
  ]);

  if (error || !workshop) redirect("/painel/workshops?erro=Workshop nao encontrado.");

  const editableWorkshop = {
    ...workshop,
    status: ["draft", "scheduled", "published"].includes(workshop.status) ? workshop.status : "draft"
  };

  return (
    <InternalShell profile={profile}>
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black">Editar workshop</h1>
          <p className="mt-2 text-neutral-600">{workshop.title}</p>
        </div>
        <LinkButton href={`/painel/workshops/${id}`} variant="secondary">
          Voltar
        </LinkButton>
      </div>
      {query.erro && (
        <div className="mb-5 rounded-md border border-il-line bg-white p-4 text-sm font-semibold text-il-black">
          {query.erro}
        </div>
      )}
      <WorkshopForm
        categories={auxiliaryData.categories}
        units={auxiliaryData.units}
        venues={auxiliaryData.venues}
        workshop={editableWorkshop}
      />
    </InternalShell>
  );
}
