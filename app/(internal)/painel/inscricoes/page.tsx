import { InternalShell } from "@/components/internal/internal-shell";
import { RegistrationsTable } from "@/components/internal/registrations-table";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { requireProfile } from "@/lib/auth";
import { getAdminRegistrationList, getAdminWorkshops } from "@/lib/supabase/admin-queries";

export default async function RegistrationsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const profile = await requireProfile("manageRegistrations");
  const params = await searchParams;
  const selectedWorkshopId = params.workshopId?.trim() || "";
  const [registrations, workshops] = await Promise.all([
    getAdminRegistrationList(selectedWorkshopId),
    getAdminWorkshops()
  ]);
  const selectedWorkshop = workshops.find((workshop) => workshop.id === selectedWorkshopId);
  const registrationLabel = registrations.length === 1 ? "inscricao" : "inscricoes";
  return (
    <InternalShell profile={profile}>
      <div className="mb-6">
        <h1 className="text-3xl font-black">Inscrições</h1>
        <p className="mt-2 text-neutral-600">Pesquise, abra WhatsApp, registre contato e altere situações.</p>
      </div>
      <div className="surface mb-6 rounded-lg p-4">
        <form method="get" className="grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-end">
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
          <Button type="submit">Filtrar</Button>
          {selectedWorkshopId ? (
            <LinkButton href="/painel/inscricoes" variant="secondary">
              Limpar filtro
            </LinkButton>
          ) : null}
        </form>
        <p className="mt-3 text-sm text-neutral-600">
          {selectedWorkshop
            ? `${registrations.length} ${registrationLabel} em ${selectedWorkshop.title}.`
            : `${registrations.length} ${registrationLabel} encontradas nos workshops.`}
        </p>
      </div>
      <RegistrationsTable registrations={registrations} />
    </InternalShell>
  );
}
