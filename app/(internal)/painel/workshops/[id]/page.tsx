import Link from "next/link";
import { InternalShell } from "@/components/internal/internal-shell";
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
          <p className="mt-2 text-neutral-600">Situação: {workshop?.status}</p>
        </div>
        <LinkButton href={`/painel/inscricoes?workshopId=${id}`}>Ver inscrições</LinkButton>
      </div>
      <section className="surface rounded-lg p-6">
        <h2 className="text-xl font-black">Campos do formulário</h2>
        <p className="mt-2 text-sm text-neutral-600">
          Campos padrão foram criados automaticamente. Para personalização avançada, use a tabela formFields
          ou estenda esta tela com novos tipos e regras condicionais.
        </p>
        <div className="mt-4 grid gap-2">
          {(fields ?? []).map((field: any) => (
            <div key={field.id} className="rounded-md bg-il-paper p-3 text-sm">
              <strong>{field.label}</strong> · {field.fieldType} · {field.isRequired ? "obrigatório" : "opcional"}
            </div>
          ))}
        </div>
      </section>
      <Link href="/painel/workshops" className="mt-6 inline-block font-bold text-il-black underline decoration-il-accent decoration-2 underline-offset-4">Voltar</Link>
    </InternalShell>
  );
}
