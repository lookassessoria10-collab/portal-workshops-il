import { AdminAssistedRegistrationForm } from "@/components/internal/admin-assisted-registration-form";
import { InternalShell } from "@/components/internal/internal-shell";
import { CampaignWorkspace } from "@/components/internal/campaign-workspace";
import { listCampaignsAction } from "@/app/actions/campaigns";
import { hasPermission } from "@/lib/domain/permissions";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { requireProfile } from "@/lib/auth";
import { getActiveWorkshopShiftOptions } from "@/lib/domain/workshop-shifts";
import { getAdminRegistrationList, getAdminWorkshops } from "@/lib/supabase/admin-queries";
import { registrationStatusOptions } from "@/lib/domain/registration-status";
import { Download, Search, X } from "lucide-react";

// Formulário HTML puro não recebe o basePath do Next automaticamente (ex.: HostGator em /il/portalworkshops).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, "") || "";

export default async function RegistrationsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const profile = await requireProfile("manageRegistrations");
  const params = await searchParams;
  const selectedWorkshopId = params.workshopId?.trim() || "";
  const selectedShift = params.turno?.trim() || "";
  const selectedStatus = registrationStatusOptions.find((option) => option.value === params.status)?.value ?? "";
  const searchTerm = params.q?.trim() || "";
  const [registrations, workshops, campaigns] = await Promise.all([
    getAdminRegistrationList(selectedWorkshopId, searchTerm, selectedShift, selectedStatus),
    getAdminWorkshops(),
    listCampaignsAction()
  ]);
  const selectedWorkshop = workshops.find((workshop) => workshop.id === selectedWorkshopId);
  const shiftSource = selectedWorkshop ? [selectedWorkshop] : workshops;
  const shiftOptions = Array.from(new Set(
    shiftSource.flatMap((workshop) =>
      getActiveWorkshopShiftOptions(workshop.shiftSelectionEnabled, workshop.shiftOptions).map((option) => option.label)
    )
  ));
  const registrationLabel = registrations.length === 1 ? "inscrição" : "inscrições";
  const canExport = hasPermission(profile.role, "exportRegistrations");
  return (
    <InternalShell profile={profile}>
      <div className="mb-6">
        <h1 className="text-3xl font-black">Inscrições</h1>
        <p className="mt-2 text-neutral-600">Acompanhe cada contato, mova etapas e mantenha o atendimento organizado.</p>
      </div>
      <div className="surface mb-6 rounded-lg p-4">
        <form method="get" className="grid gap-3 lg:grid-cols-3 lg:items-end">
          <Field label="Filtrar por workshop">
            <Select name="workshopId" defaultValue={selectedWorkshopId}>
              <option value="">Todos os workshops</option>
              {workshops.map((workshop) => (
                <option key={workshop.id} value={workshop.id}>
                  {workshop.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Filtrar por turno">
            <Select name="turno" defaultValue={selectedShift} disabled={!shiftOptions.length}>
              <option value="">Todos os turnos</option>
              {shiftOptions.map((shift) => (
                <option key={shift} value={shift}>
                  {shift}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Filtrar por situação">
            <Select name="status" defaultValue={selectedStatus}>
              <option value="">Todas as situações</option>
              {registrationStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Buscar contato">
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <Input
                name="q"
                defaultValue={searchTerm}
                placeholder="Nome ou número do WhatsApp"
                className="pl-10"
              />
            </div>
          </Field>
          <Button type="submit">
            <Search className="h-4 w-4" />
            Buscar
          </Button>
          {selectedWorkshopId || selectedShift || selectedStatus || searchTerm ? (
            <LinkButton href="/painel/inscricoes" variant="secondary">
              <X className="h-4 w-4" />
              Limpar
            </LinkButton>
          ) : null}
        </form>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-neutral-600">
            {selectedWorkshop
              ? `${registrations.length} ${registrationLabel} em ${selectedWorkshop.title}.`
              : `${registrations.length} ${registrationLabel} encontradas nos workshops.`}
            {selectedShift ? ` Turno: ${selectedShift}.` : ""}
            {selectedStatus ? ` Situação: ${registrationStatusOptions.find((option) => option.value === selectedStatus)?.label}.` : ""}
            {searchTerm ? ` Busca: “${searchTerm}”.` : ""}
          </p>
          {selectedWorkshopId ? (
            <LinkButton href={`/painel/workshops/${selectedWorkshopId}/inscritos`} variant="secondary" className="shrink-0">
              Baixar inscritos deste workshop
            </LinkButton>
          ) : null}
        </div>
      </div>
      {canExport ? (
        <div className="surface mb-6 rounded-lg p-4">
          <form method="get" action={`${basePath}/painel/inscricoes/lista-presenca`} className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
            <Field label="Lista de presença (PDF) com os confirmados do workshop">
              <Select name="workshopId" defaultValue={selectedWorkshopId} required>
                <option value="" disabled>Selecione o workshop</option>
                {workshops.map((workshop) => (
                  <option key={workshop.id} value={workshop.id}>
                    {workshop.title}
                  </option>
                ))}
              </Select>
            </Field>
            {selectedWorkshopId && selectedShift ? <input type="hidden" name="turno" value={selectedShift} /> : null}
            <Button type="submit">
              <Download className="h-4 w-4" />
              Baixar lista de confirmados (PDF)
            </Button>
          </form>
          <p className="mt-2 text-xs text-neutral-500">
            Entram na lista as inscrições confirmadas (e as com presença marcada), em ordem alfabética.
            {selectedWorkshopId && selectedShift ? ` Turno filtrado: ${selectedShift}.` : ""}
          </p>
        </div>
      ) : null}
      <AdminAssistedRegistrationForm workshops={workshops} />
      <CampaignWorkspace key={JSON.stringify([selectedWorkshopId, searchTerm, selectedShift, selectedStatus])} registrations={registrations} templates={campaigns.templates} loadError={campaigns.error} canManage={hasPermission(profile.role, "manageSettings")} collaboratorName={profile.fullName} />
    </InternalShell>
  );
}

