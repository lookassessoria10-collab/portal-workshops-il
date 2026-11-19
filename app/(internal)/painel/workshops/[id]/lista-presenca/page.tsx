import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AttendanceSheet, attendanceStyles, type AttendancePerson } from "@/components/internal/attendance-sheet";
import { PrintButton } from "@/components/internal/print-button";
import { Button, LinkButton } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import {
  attendanceFileName,
  attendanceListScopes,
  formatAttendanceDate,
  parseAttendanceListScope,
  sortByName
} from "@/lib/domain/attendance-list";
import { getActiveWorkshopShiftOptions } from "@/lib/domain/workshop-shifts";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | undefined>>;

export async function generateMetadata({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}): Promise<Metadata> {
  await requireProfile("exportRegistrations");
  const { id } = await params;
  const { turno } = await searchParams;
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase.from("workshops").select("title,slug").eq("id", id).maybeSingle();
  // O título vira o nome sugerido do arquivo ao "Salvar como PDF".
  return {
    title: { absolute: attendanceFileName(data?.slug ?? data?.title ?? "workshop", turno?.trim() || null) },
    robots: { index: false, follow: false }
  };
}

export default async function AttendanceListPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  await requireProfile("exportRegistrations");
  const { id } = await params;
  const query = await searchParams;
  const scope = parseAttendanceListScope(query.situacao);
  const supabase = createSupabaseAdminClient();

  const { data: workshop, error } = await supabase
    .from("workshops")
    .select("id,title,slug,startsAt,locationName,unitName,shiftSelectionEnabled,shiftOptions,unit:units(name,city,state),venue:venues(name,city,state)")
    .eq("id", id)
    .single();

  if (error || !workshop) notFound();

  const shiftOptions = getActiveWorkshopShiftOptions(workshop.shiftSelectionEnabled, workshop.shiftOptions).map((option) => option.label);
  const requestedShift = query.turno?.trim() ?? "";
  const selectedShift = shiftOptions.includes(requestedShift) ? requestedShift : "";

  // Somente leitura: esta página não altera nenhuma inscrição.
  let registrationsQuery = supabase
    .from("registrations")
    .select("id,fullName,whatsapp,profession,specialty")
    .eq("workshopId", id)
    .is("archivedAt", null)
    .in("status", attendanceListScopes[scope].statuses);
  if (selectedShift) registrationsQuery = registrationsQuery.eq("selectedShift", selectedShift);

  const [{ data: registrations, error: registrationsError }, { data: instructorLinks }] = await Promise.all([
    registrationsQuery,
    supabase
      .from("workshopInstructors")
      .select("displayOrder,instructor:instructors(fullName)")
      .eq("workshopId", id)
      .order("displayOrder", { ascending: true })
  ]);

  if (registrationsError) {
    throw new Error("Não foi possível carregar os inscritos deste workshop.");
  }

  const people = sortByName((registrations ?? []) as AttendancePerson[]);
  const instructorNames = (instructorLinks ?? [])
    .map((link: any) => (Array.isArray(link.instructor) ? link.instructor[0] : link.instructor)?.fullName)
    .filter(Boolean) as string[];

  const unit: any = Array.isArray(workshop.unit) ? workshop.unit[0] : workshop.unit;
  const venue: any = Array.isArray(workshop.venue) ? workshop.venue[0] : workshop.venue;
  const location =
    [workshop.locationName ?? venue?.name, workshop.unitName ?? unit?.name].filter(Boolean).join(" · ") ||
    [unit?.city, unit?.state].filter(Boolean).join("/") ||
    "Local a confirmar";

  return (
    <div className="attendance-root">
      <style>{attendanceStyles}</style>

      <div className="attendance-toolbar">
        <div className="attendance-toolbar-inner">
          <LinkButton href={`/painel/inscricoes?workshopId=${id}`} variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Voltar para inscrições
          </LinkButton>
          <form method="get" className="attendance-filters">
            <label>
              <span>Quem entra na lista</span>
              <select name="situacao" defaultValue={scope}>
                {Object.entries(attendanceListScopes).map(([value, option]) => (
                  <option key={value} value={value}>{option.label}</option>
                ))}
              </select>
            </label>
            {shiftOptions.length ? (
              <label>
                <span>Turno</span>
                <select name="turno" defaultValue={selectedShift}>
                  <option value="">Todos os turnos</option>
                  {shiftOptions.map((shift) => (
                    <option key={shift} value={shift}>{shift}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <Button type="submit" variant="secondary">Atualizar lista</Button>
          </form>
          <PrintButton />
        </div>
        <p className="attendance-hint">
          Para baixar, clique em “Baixar PDF / Imprimir” e escolha <strong>Salvar como PDF</strong> no destino da impressão.
        </p>
      </div>

      <AttendanceSheet
        title={workshop.title}
        subtitleLines={[
          instructorNames.length ? `com ${instructorNames.join(", ")}` : null,
          selectedShift ? `Turno: ${selectedShift}` : null
        ]}
        date={formatAttendanceDate(workshop.startsAt)}
        location={location}
        countTitle={scope === "confirmados" ? "Confirmados" : "Inscritos"}
        people={people}
        emptyMessage={`Nenhuma inscrição nesta situação${selectedShift ? " para este turno" : ""}.`}
      />
    </div>
  );
}
