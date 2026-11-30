import { requireProfile } from "@/lib/auth";
import {
  attendanceFileName,
  confirmedAttendanceStatuses,
  formatAttendanceDate,
  sortByName
} from "@/lib/domain/attendance-list";
import { getActiveWorkshopShiftOptions } from "@/lib/domain/workshop-shifts";
import { renderAttendanceListPdf, type AttendancePdfPerson } from "@/lib/pdf/attendance-list-pdf";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Baixa a lista de presença (PDF A4) com os confirmados de um workshop.
// Somente leitura: não altera nenhuma inscrição.
export async function GET(request: Request) {
  await requireProfile("exportRegistrations");

  const url = new URL(request.url);
  const workshopId = url.searchParams.get("workshopId")?.trim() ?? "";
  if (!workshopId) {
    return new Response("Selecione um workshop para baixar a lista de presença.", { status: 400 });
  }

  const supabase = createSupabaseAdminClient();
  const { data: workshop, error } = await supabase
    .from("workshops")
    .select("id,title,slug,startsAt,locationName,unitName,shiftSelectionEnabled,shiftOptions,unit:units(name,city,state),venue:venues(name,city,state)")
    .eq("id", workshopId)
    .maybeSingle();

  if (error || !workshop) {
    return new Response("Workshop não encontrado.", { status: 404 });
  }

  const shiftOptions = getActiveWorkshopShiftOptions(workshop.shiftSelectionEnabled, workshop.shiftOptions).map((option) => option.label);
  const requestedShift = url.searchParams.get("turno")?.trim() ?? "";
  const selectedShift = shiftOptions.includes(requestedShift) ? requestedShift : "";

  let registrationsQuery = supabase
    .from("registrations")
    .select("id,fullName,whatsapp,profession,specialty")
    .eq("workshopId", workshopId)
    .is("archivedAt", null)
    .in("status", confirmedAttendanceStatuses);
  if (selectedShift) registrationsQuery = registrationsQuery.eq("selectedShift", selectedShift);

  const [{ data: registrations, error: registrationsError }, { data: instructorLinks }] = await Promise.all([
    registrationsQuery,
    supabase
      .from("workshopInstructors")
      .select("displayOrder,instructor:instructors(fullName)")
      .eq("workshopId", workshopId)
      .order("displayOrder", { ascending: true })
  ]);

  if (registrationsError) {
    return new Response("Não foi possível gerar a lista de presença.", { status: 500 });
  }

  const instructorNames = (instructorLinks ?? [])
    .map((link: any) => (Array.isArray(link.instructor) ? link.instructor[0] : link.instructor)?.fullName)
    .filter(Boolean) as string[];
  const unit: any = Array.isArray(workshop.unit) ? workshop.unit[0] : workshop.unit;
  const venue: any = Array.isArray(workshop.venue) ? workshop.venue[0] : workshop.venue;
  const location =
    [workshop.locationName ?? venue?.name, workshop.unitName ?? unit?.name].filter(Boolean).join(" · ") ||
    [unit?.city, unit?.state].filter(Boolean).join("/") ||
    "Local a confirmar";

  const pdf = await renderAttendanceListPdf({
    title: workshop.title,
    subtitleLines: [
      instructorNames.length ? `com ${instructorNames.join(", ")}` : null,
      selectedShift ? `Turno: ${selectedShift}` : null
    ].filter(Boolean) as string[],
    date: formatAttendanceDate(workshop.startsAt),
    location,
    people: sortByName((registrations ?? []) as AttendancePdfPerson[])
  });

  const fileName = `${attendanceFileName(workshop.slug ?? workshop.title, selectedShift || null)}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store"
    }
  });
}
