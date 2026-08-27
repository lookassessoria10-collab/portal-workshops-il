import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ClipboardList, Download, FileText, Hash, MapPin, UsersRound } from "lucide-react";
import { InternalShell } from "@/components/internal/internal-shell";
import { WorkshopDeleteButton } from "@/components/internal/workshop-delete-button";
import { LinkButton } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const hiddenRegistrationFieldKeys = new Set(["relatedUnit", "consultantName", "professionalCouncil", "councilNumber"]);

export default async function AdminWorkshopDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile("manageWorkshops");
  const { id } = await params;
  const supabase = createSupabaseAdminClient();

  const [{ data: workshop, error }, { data: fields }, registrations] = await Promise.all([
    supabase
      .from("workshops")
      .select("*,unit:units(name,city,state),venue:venues(name,city,address)")
      .eq("id", id)
      .single(),
    supabase.from("formFields").select("*").eq("workshopId", id).order("displayOrder"),
    supabase.from("registrations").select("id", { count: "exact", head: true }).eq("workshopId", id).is("archivedAt", null)
  ]);

  if (error || !workshop) notFound();

  const fieldList = (fields ?? []).filter((field: any) => !hiddenRegistrationFieldKeys.has(field.fieldKey));
  const requiredCount = fieldList.filter((field: any) => field.isRequired).length;
  const unit = Array.isArray(workshop.unit) ? workshop.unit[0] : workshop.unit;
  const venue = Array.isArray(workshop.venue) ? workshop.venue[0] : workshop.venue;
  const location = [
    workshop.locationName ?? venue?.name,
    workshop.unitName ?? unit?.name,
    workshop.locationName || workshop.unitName ? null : unit?.city,
    workshop.locationName || workshop.unitName ? null : unit?.state
  ]
    .filter(Boolean)
    .join(" - ") || "Local não informado";

  return (
    <InternalShell profile={profile}>
      <div className="grid gap-6">
        <section className="relative overflow-hidden rounded-lg bg-il-black p-6 text-white shadow-panel lg:p-8">
          <Image
            src="/il-logo-white.png"
            alt=""
            width={454}
            height={566}
            className="pointer-events-none absolute right-6 top-6 h-28 w-auto opacity-10"
          />
          <div className="relative flex flex-col justify-between gap-5 xl:flex-row xl:items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-il-gold">Workshop</p>
              <h1 className="mt-3 max-w-4xl text-4xl font-black leading-tight">{workshop.title}</h1>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-white px-4 py-1 text-sm font-black text-il-black">
                  {statusLabel(workshop.status)}
                </span>
                <span className="text-sm text-neutral-300">Criado para controle interno do portal.</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <LinkButton href={`/painel/workshops/${id}/editar`} variant="secondary" className="border-white bg-white text-il-black hover:bg-il-gold">
                Editar
              </LinkButton>
              <LinkButton href={`/painel/inscricoes?workshopId=${id}`} className="bg-il-gold text-il-black hover:bg-white">
                Ver inscrições
              </LinkButton>
              <LinkButton href={`/painel/workshops/${id}/inscritos`} variant="secondary" className="border-white bg-white text-il-black hover:bg-il-gold">
                <Download className="h-4 w-4" />
                Baixar inscritos
              </LinkButton>
              <WorkshopDeleteButton
                workshopId={id}
                tone="dark"
                className="min-h-11 px-4 py-2 text-sm no-underline"
              />
            </div>
          </div>

          <dl className="relative mt-8 grid overflow-hidden rounded-md border border-white/10 md:grid-cols-4">
            <SummaryItem icon={<CalendarDays />} label="Início" value={formatDateTime(workshop.startsAt)} />
            <SummaryItem icon={<MapPin />} label="Local" value={location} />
            <SummaryItem icon={<UsersRound />} label="Inscrições" value={String(registrations.count ?? 0)} />
            <SummaryItem icon={<ClipboardList />} label="Campos" value={`${fieldList.length} no formulário`} />
          </dl>
        </section>

        <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <section className="surface rounded-lg p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <h2 className="text-2xl font-black">Campos do formulário</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-600">
                  Campos padrão criados automaticamente para coletar os dados da inscrição. A estrutura fica
                  pronta para o portal público e para o acompanhamento do time comercial.
                </p>
              </div>
              <span className="rounded-full bg-il-cream px-4 py-2 text-xs font-black text-il-black">
                {requiredCount} obrigatórios
              </span>
            </div>

            <div className="mt-6 grid gap-3 md:grid-cols-2">
              {fieldList.map((field: any) => (
                <div key={field.id} className="rounded-md border border-il-line bg-il-paper p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <strong className="block text-base">{field.label}</strong>
                      <span className="mt-1 block text-sm text-neutral-600">{fieldTypeLabel(field.fieldType)}</span>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-il-black">
                      {field.isRequired ? "Obrigatório" : "Opcional"}
                    </span>
                  </div>
                </div>
              ))}
              {fieldList.length === 0 && (
                <div className="rounded-md border border-dashed border-il-line p-6 text-sm text-neutral-600 md:col-span-2">
                  Nenhum campo cadastrado para este workshop.
                </div>
              )}
            </div>
          </section>

          <aside className="grid gap-6">
            <section className="surface relative overflow-hidden rounded-lg p-6">
              <Image
                src="/il-logo-black.png"
                alt=""
                width={454}
                height={566}
                className="pointer-events-none absolute -right-10 -top-10 h-36 w-auto opacity-[0.04]"
              />
              <div className="relative">
                <h2 className="text-xl font-black">Resumo operacional</h2>
                <dl className="mt-5 grid gap-4 text-sm">
                  <DetailRow icon={<Hash />} label="Identificador" value={workshop.slug ?? "Sem slug"} />
                  <DetailRow icon={<FileText />} label="Capacidade" value={`${workshop.capacity ?? 0} participantes`} />
                  <DetailRow icon={<ClipboardList />} label="Limite de inscrições" value={`${workshop.registrationLimit ?? 0}`} />
                  <DetailRow icon={<CalendarDays />} label="Encerramento" value={formatDateTime(workshop.registrationClosesAt)} />
                </dl>
              </div>
            </section>

            <Link href="/painel/workshops" className="font-bold text-il-black underline decoration-il-accent decoration-2 underline-offset-4">
              Voltar para workshops
            </Link>
          </aside>
        </div>
      </div>
    </InternalShell>
  );
}

function SummaryItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="border-white/10 p-4 md:border-l first:md:border-l-0">
      <dt className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-neutral-400">
        <span className="[&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        {label}
      </dt>
      <dd className="mt-2 text-sm font-semibold leading-6 text-white">{value}</dd>
    </div>
  );
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-il-black [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      <div>
        <dt className="text-xs font-bold uppercase text-neutral-500">{label}</dt>
        <dd className="mt-1 font-semibold text-il-black">{value}</dd>
      </div>
    </div>
  );
}

function statusLabel(status?: string | null) {
  const labels: Record<string, string> = {
    draft: "Rascunho",
    scheduled: "Programado",
    published: "Publicado",
    archived: "Arquivado"
  };
  return labels[status ?? ""] ?? status ?? "Sem status";
}

function fieldTypeLabel(type?: string | null) {
  const labels: Record<string, string> = {
    shortText: "Texto curto",
    longText: "Texto longo",
    phone: "Telefone",
    email: "E-mail",
    number: "Número",
    select: "Seleção",
    checkbox: "Caixa de seleção",
    date: "Data"
  };
  return labels[type ?? ""] ?? type ?? "Campo";
}

function formatDateTime(value?: string | null) {
  if (!value) return "Não informado";
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

