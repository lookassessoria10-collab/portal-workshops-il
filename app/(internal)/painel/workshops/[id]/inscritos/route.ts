import { requireProfile } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const fixedColumns = [
  "Protocolo",
  "Nome",
  "WhatsApp",
  "E-mail",
  "Profissão",
  "Especialidade",
  "Clínica/empresa",
  "Instagram",
  "Cidade",
  "Estado",
  "Turno",
  "Situação",
  "Origem",
  "Marketing aceito em",
  "Privacidade aceita em",
  "Último contato",
  "Check-in",
  "Inscrição criada em",
  "Atualizado em"
];

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireProfile("exportRegistrations");

  const { id } = await params;
  const supabase = createSupabaseAdminClient();

  const { data: workshop, error: workshopError } = await supabase
    .from("workshops")
    .select("id,title,slug")
    .eq("id", id)
    .single();

  if (workshopError || !workshop) {
    return new Response("Workshop não encontrado.", { status: 404 });
  }

  const [{ data: registrations, error: registrationsError }, { data: formFields, error: fieldsError }] = await Promise.all([
    supabase
      .from("registrations")
      .select(
        [
          "id",
          "protocol",
          "fullName",
          "whatsapp",
          "email",
          "profession",
          "specialty",
          "companyName",
          "instagramProfile",
          "city",
          "state",
          "selectedShift",
          "status",
          "source",
          "marketingAcceptedAt",
          "privacyAcceptedAt",
          "lastContactAt",
          "checkedInAt",
          "createdAt",
          "updatedAt"
        ].join(",")
      )
      .eq("workshopId", id)
      .is("archivedAt", null)
      .order("createdAt", { ascending: true }),
    supabase
      .from("formFields")
      .select("id,label,displayOrder")
      .eq("workshopId", id)
      .eq("isActive", true)
      .order("displayOrder", { ascending: true })
  ]);

  if (registrationsError || fieldsError) {
    return new Response("Não foi possível gerar a lista de inscritos.", { status: 500 });
  }

  const registrationList = registrations ?? [];
  const registrationIds = registrationList.map((registration: any) => registration.id);
  const fieldList = (formFields ?? []) as Array<{ id: string; label: string; displayOrder: number | null }>;
  const fieldById = new Map(fieldList.map((field) => [field.id, field]));
  const answerByRegistration = new Map<string, Map<string, string>>();

  if (registrationIds.length) {
    const { data: answers, error: answersError } = await supabase
      .from("registrationAnswers")
      .select("registrationId,formFieldId,answerText,answerJson")
      .in("registrationId", registrationIds);

    if (answersError) {
      return new Response("Não foi possível gerar a lista de inscritos.", { status: 500 });
    }

    for (const answer of answers ?? []) {
      const field = fieldById.get((answer as any).formFieldId);
      if (!field) continue;

      const registrationId = (answer as any).registrationId;
      const answerValue = formatAnswer((answer as any).answerText, (answer as any).answerJson);
      const registrationAnswers = answerByRegistration.get(registrationId) ?? new Map<string, string>();
      registrationAnswers.set(field.label, answerValue);
      answerByRegistration.set(registrationId, registrationAnswers);
    }
  }

  const dynamicColumns = fieldList
    .slice()
    .sort((left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0) || left.label.localeCompare(right.label, "pt-BR"))
    .map((field) => field.label);
  const columns = [...fixedColumns, ...dynamicColumns];
  const rows = registrationList.map((registration: any) => {
    const registrationAnswers = answerByRegistration.get(registration.id);
    return [
      registration.protocol,
      registration.fullName,
      registration.whatsapp,
      registration.email,
      registration.profession,
      registration.specialty,
      registration.companyName,
      registration.instagramProfile,
      registration.city,
      registration.state,
      registration.selectedShift,
      statusLabel(registration.status),
      registration.source,
      formatDate(registration.marketingAcceptedAt),
      formatDate(registration.privacyAcceptedAt),
      formatDate(registration.lastContactAt),
      formatDate(registration.checkedInAt),
      formatDate(registration.createdAt),
      formatDate(registration.updatedAt),
      ...dynamicColumns.map((column) => registrationAnswers?.get(column) ?? "")
    ];
  });
  const csv = "\uFEFF" + [columns, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
  const fileName = `inscritos-${safeFileName(workshop.slug ?? workshop.title)}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Type": "text/csv; charset=utf-8"
    }
  });
}

function csvCell(value: unknown) {
  const text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  const escaped = text.replace(/"/g, '""');
  return /[;"\r\n]/.test(escaped) ? `"${escaped}"` : escaped;
}

function formatAnswer(answerText?: string | null, answerJson?: unknown) {
  if (answerText) return answerText;
  if (answerJson == null) return "";
  return typeof answerJson === "object" ? JSON.stringify(answerJson) : String(answerJson);
}

function formatDate(value?: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

function safeFileName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase() || "workshop";
}

function statusLabel(status?: string | null) {
  const labels: Record<string, string> = {
    new: "Novo",
    awaitingContact: "Aguardando contato",
    contacted: "Contato feito",
    awaitingResponse: "Aguardando resposta",
    confirmed: "Confirmado",
    waitlisted: "Lista de espera",
    cancelledByParticipant: "Cancelado pelo participante",
    cancelledByTeam: "Cancelado pela equipe",
    present: "Presente",
    absent: "Ausente",
    invalid: "Inválido"
  };
  return labels[status ?? ""] ?? status ?? "";
}
