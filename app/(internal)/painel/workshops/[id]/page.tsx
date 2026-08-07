import Link from "next/link";
import { InternalShell } from "@/components/internal/internal-shell";
import { WorkshopDeleteButton } from "@/components/internal/workshop-delete-button";
import { LinkButton } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export default async function AdminWorkshopDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile("manageWorkshops");
  const { id } = await params;
  const supabase = createSupabaseAdminClient();
  const { data: workshop } = await supabase.from("workshops").select("*").eq("id", id).single();
  const { data: fields } = await supabase.from("formFields").select("*").eq("workshopId", id).order("displayOrder");
  return (
    <InternalShell profile={profile}>
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black">{workshop?.title ?? "Workshop"}</h1>
          <p className="mt-2 text-neutral-600">Situacao: {workshop?.status}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <LinkButton href={`/painel/workshops/${id}/editar`} variant="secondary">
            Editar
          </LinkButton>
          <LinkButton href={`/painel/inscricoes?workshopId=${id}`}>Ver inscricoes</LinkButton>
          <WorkshopDeleteButton workshopId={id} />
        </div>
      </div>
      <section className="surface rounded-lg p-6">
        <h2 className="text-xl font-black">Campos do formulario</h2>
        <p className="mt-2 text-sm text-neutral-600">
          Campos padrao foram criados automaticamente. Para personalizacao avancada, use a tabela formFields
          ou estenda esta tela com novos tipos e regras condicionais.
        </p>
        <div className="mt-4 grid gap-2">
          {(fields ?? []).map((field: any) => (
            <div key={field.id} className="rounded-md bg-il-paper p-3 text-sm">
              <strong>{field.label}</strong> - {field.fieldType} - {field.isRequired ? "obrigatorio" : "opcional"}
            </div>
          ))}
        </div>
      </section>
      <Link href="/painel/workshops" className="mt-6 inline-block font-bold text-il-black underline decoration-il-accent decoration-2 underline-offset-4">
        Voltar
      </Link>
    </InternalShell>
  );
}
