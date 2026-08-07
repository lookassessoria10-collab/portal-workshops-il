import { InternalShell } from "@/components/internal/internal-shell";
import { RegistrationsTable } from "@/components/internal/registrations-table";
import { requireProfile } from "@/lib/auth";
import { getAdminRegistrationList } from "@/lib/supabase/admin-queries";

export default async function RegistrationsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const profile = await requireProfile("manageRegistrations");
  const params = await searchParams;
  const registrations = await getAdminRegistrationList(params.workshopId);
  return (
    <InternalShell profile={profile}>
      <div className="mb-6">
        <h1 className="text-3xl font-black">Inscrições</h1>
        <p className="mt-2 text-neutral-600">Pesquise, abra WhatsApp, registre contato e altere situações.</p>
      </div>
      <RegistrationsTable registrations={registrations} />
    </InternalShell>
  );
}
