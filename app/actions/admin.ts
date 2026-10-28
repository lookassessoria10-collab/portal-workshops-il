"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { canConfirmWithinCapacity, canTransitionRegistrationStatus, normalizeEmail, normalizeWhatsapp } from "@/lib/domain/registration";
import { findWorkshopShiftOption, parseWorkshopShiftOptions, getSelectedWorkshopShifts, getShiftOccupancyLabels } from "@/lib/domain/workshop-shifts";
import { occupiesRegistrationSeat, type RegistrationStatus } from "@/lib/domain/registration-status";
import { reopenWorkshopIfSeatReleased } from "@/lib/supabase/registration-counts";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { buildWhatsappUrl } from "@/lib/domain/whatsapp";
import { builtinCampaigns, missingCampaignDetails, renderCampaignMessage, validateCampaignContent } from "@/lib/domain/campaigns";

const workshopSchema = z.object({
  title: z.string().min(3),
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/),
  shortDescription: z.string().min(10),
  fullDescription: z.string().optional(),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  format: z.enum(["presential", "online"]),
  unitName: z.string().trim().min(2),
  locationName: z.string().trim().min(2),
  coverUrl: z.string().url().optional().or(z.literal("")),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  registrationOpensAt: z.string().min(1),
  registrationClosesAt: z.string().min(1),
  capacity: z.coerce.number().int().min(1),
  registrationLimit: z.coerce.number().int().min(1),
  shiftSelectionEnabled: z.boolean().default(false),
  shiftOptionsText: z.string().optional(),
  waitlistEnabled: z.boolean().default(true),
  publicCapacityEnabled: z.boolean().default(false),
  featured: z.boolean().default(false),
  status: z.enum(["draft", "scheduled", "published", "registrationClosed"])
});

const registrationEditSchema = z.object({
  registrationId: z.string().uuid(),
  fullName: z.string().trim().min(3, "Informe o nome completo."),
  whatsapp: z.string().trim().min(10, "Informe o WhatsApp com DDD."),
  email: z.string().trim().email("Informe um e-mail válido.").optional().or(z.literal("")),
  profession: z.string().trim().min(2, "Informe a profissão."),
  city: z.string().trim().min(2, "Informe a cidade."),
  state: z.string().trim().min(2, "Informe o estado."),
  selectedShift: z.string().trim().optional()
});
const coverMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const coverMaxBytes = 10 * 1024 * 1024;

export async function saveWorkshopAction(formData: FormData) {
  const profile = await requireProfile("manageWorkshops");
  const parsedResult = workshopSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    shortDescription: formData.get("shortDescription"),
    fullDescription: formData.get("fullDescription"),
    categoryId: formData.get("categoryId"),
    format: formData.get("format"),
    unitName: formData.get("unitName"),
    locationName: formData.get("locationName"),
    coverUrl: formData.get("coverUrl"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    registrationOpensAt: formData.get("registrationOpensAt"),
    registrationClosesAt: formData.get("registrationClosesAt"),
    capacity: formData.get("capacity"),
    registrationLimit: formData.get("registrationLimit"),
    shiftSelectionEnabled: formData.get("shiftSelectionEnabled") === "on",
    shiftOptionsText: String(formData.get("shiftOptionsText") ?? ""),
    waitlistEnabled: formData.get("waitlistEnabled") === "on",
    publicCapacityEnabled: formData.get("publicCapacityEnabled") === "on",
    featured: formData.get("featured") === "on",
    status: formData.get("status") || "draft"
  });

  if (!parsedResult.success) {
    redirectWorkshopError(
      "Revise os campos obrigatórios. O identificador da URL deve usar apenas letras minúsculas, números e hifens."
    );
  }

  const parsed = parsedResult.data;
  const shiftOptions = parseWorkshopShiftOptions(parsed.shiftOptionsText);
  if (parsed.shiftSelectionEnabled && shiftOptions.length < 2) {
    redirectWorkshopError("Informe pelo menos dois turnos para ativar a escolha no formulário público.");
  }
  if (parsed.shiftSelectionEnabled && shiftOptions.some((option) => !option.capacity)) {
    redirectWorkshopError("Informe a quantidade de vagas de cada turno no formato Turno | vagas.");
  }
  const { shiftOptionsText, ...workshopInput } = parsed;
  const supabase = createSupabaseAdminClient();
  let workshopId = "";

  try {
    const coverUpload = await uploadWorkshopCover({
      file: formData.get("coverFile"),
      slug: parsed.slug,
      title: parsed.title
    });

    const { data, error } = await supabase
      .from("workshops")
      .insert({
        ...workshopInput,
        shiftOptions: parsed.shiftSelectionEnabled ? shiftOptions : [],
        categoryId: parsed.categoryId || null,
        unitId: null,
        venueId: null,
        coverUrl: (coverUpload?.publicUrl ?? parsed.coverUrl) || null,
        coverStoragePath: coverUpload?.path ?? null,
        coverWidth: coverUpload?.width ?? null,
        coverHeight: coverUpload?.height ?? null,
        coverAlt: coverUpload ? `Imagem de divulgação do workshop ${parsed.title}` : null,
        createdBy: profile.id,
        publishedAt: ["published", "registrationClosed"].includes(parsed.status) ? new Date().toISOString() : null
      })
      .select("id")
      .single();
    if (error) throw error;
    workshopId = data.id;

    const defaultFields = [
      ["fullName", "shortText", "Nome completo", true],
      ["whatsapp", "phone", "WhatsApp com DDD", true],
      ["email", "email", "E-mail", false],
      ["profession", "shortText", "Profissão", true],
      ["specialty", "shortText", "Especialidade", false],
      ["companyName", "shortText", "Clínica ou empresa", false],
      ["instagramProfile", "shortText", "Instagram profissional", false],
      ["city", "shortText", "Cidade", true],
      ["state", "shortText", "Estado", true]
    ].map(([fieldKey, fieldType, label, isRequired], index) => ({
      workshopId,
      fieldKey,
      fieldType,
      label,
      isRequired,
      isActive: true,
      displayOrder: index + 1
    }));

    const { error: fieldsError } = await supabase.from("formFields").insert(defaultFields);
    if (fieldsError) {
      await supabase.from("workshops").delete().eq("id", workshopId);
      throw fieldsError;
    }
  } catch (error) {
    console.error("[saveWorkshopAction] failed", error);
    redirectWorkshopError(getWorkshopErrorMessage(error));
  }

  revalidatePath("/painel/workshops");
  revalidatePath("/");
  redirect(`/painel/workshops/${workshopId}`);
}

export async function updateWorkshopAction(formData: FormData) {
  await requireProfile("manageWorkshops");
  const workshopId = String(formData.get("id") ?? "");
  if (!workshopId) redirect("/painel/workshops?erro=Workshop não encontrado.");

  const parsedResult = workshopSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    shortDescription: formData.get("shortDescription"),
    fullDescription: formData.get("fullDescription"),
    categoryId: formData.get("categoryId"),
    format: formData.get("format"),
    unitName: formData.get("unitName"),
    locationName: formData.get("locationName"),
    coverUrl: formData.get("coverUrl"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    registrationOpensAt: formData.get("registrationOpensAt"),
    registrationClosesAt: formData.get("registrationClosesAt"),
    capacity: formData.get("capacity"),
    registrationLimit: formData.get("registrationLimit"),
    shiftSelectionEnabled: formData.get("shiftSelectionEnabled") === "on",
    shiftOptionsText: String(formData.get("shiftOptionsText") ?? ""),
    waitlistEnabled: formData.get("waitlistEnabled") === "on",
    publicCapacityEnabled: formData.get("publicCapacityEnabled") === "on",
    featured: formData.get("featured") === "on",
    status: formData.get("status") || "draft"
  });

  if (!parsedResult.success) {
    redirectWorkshopEditError(
      workshopId,
      "Revise os campos obrigatórios. O identificador da URL deve usar apenas letras minúsculas, números e hifens."
    );
  }

  const parsed = parsedResult.data;
  const shiftOptions = parseWorkshopShiftOptions(parsed.shiftOptionsText);
  if (parsed.shiftSelectionEnabled && shiftOptions.length < 2) {
    redirectWorkshopEditError(workshopId, "Informe pelo menos dois turnos para ativar a escolha no formulário público.");
  }
  if (parsed.shiftSelectionEnabled && shiftOptions.some((option) => !option.capacity)) {
    redirectWorkshopEditError(workshopId, "Informe a quantidade de vagas de cada turno no formato Turno | vagas.");
  }
  const { shiftOptionsText, ...workshopInput } = parsed;
  const supabase = createSupabaseAdminClient();

  try {
    const { data: current, error: currentError } = await supabase
      .from("workshops")
      .select("id,coverUrl,coverStoragePath,publishedAt")
      .eq("id", workshopId)
      .single();
    if (currentError) throw currentError;

    const coverUpload = await uploadWorkshopCover({
      file: formData.get("coverFile"),
      slug: parsed.slug,
      title: parsed.title
    });
    const removeCover = formData.get("removeCover") === "on";

    let coverPatch: Record<string, string | number | null> = {
      coverUrl: parsed.coverUrl || current.coverUrl || null
    };

    if (coverUpload) {
      await deleteStoredCover(current.coverStoragePath);
      coverPatch = {
        coverUrl: coverUpload.publicUrl,
        coverStoragePath: coverUpload.path,
        coverWidth: coverUpload.width,
        coverHeight: coverUpload.height,
        coverAlt: `Imagem de divulgação do workshop ${parsed.title}`
      };
    } else if (removeCover) {
      await deleteStoredCover(current.coverStoragePath);
      coverPatch = {
        coverUrl: null,
        coverStoragePath: null,
        coverWidth: null,
        coverHeight: null,
        coverAlt: null
      };
    } else if (parsed.coverUrl && parsed.coverUrl !== current.coverUrl && current.coverStoragePath) {
      await deleteStoredCover(current.coverStoragePath);
      coverPatch = {
        coverUrl: parsed.coverUrl,
        coverStoragePath: null,
        coverWidth: null,
        coverHeight: null,
        coverAlt: null
      };
    }

    const { error } = await supabase
      .from("workshops")
      .update({
        ...workshopInput,
        shiftOptions: parsed.shiftSelectionEnabled ? shiftOptions : [],
        categoryId: parsed.categoryId || null,
        unitId: null,
        venueId: null,
        ...coverPatch,
        publishedAt: ["published", "registrationClosed"].includes(parsed.status)
          ? current.publishedAt ?? new Date().toISOString()
          : null,
        updatedAt: new Date().toISOString()
      })
      .eq("id", workshopId);
    if (error) throw error;
  } catch (error) {
    console.error("[updateWorkshopAction] failed", error);
    redirectWorkshopEditError(workshopId, getWorkshopErrorMessage(error));
  }

  revalidatePath("/painel/workshops");
  revalidatePath(`/painel/workshops/${workshopId}`);
  revalidatePath("/");
  redirect(`/painel/workshops/${workshopId}`);
}

export async function deleteWorkshopAction(formData: FormData) {
  await requireProfile("manageWorkshops");
  const workshopId = String(formData.get("id") ?? "");
  if (!workshopId) redirect("/painel/workshops?erro=Workshop não encontrado.");

  const supabase = createSupabaseAdminClient();
  const { data: workshop, error: workshopError } = await supabase
    .from("workshops")
    .select("id,coverStoragePath")
    .eq("id", workshopId)
    .single();
  if (workshopError || !workshop) redirect("/painel/workshops?erro=Workshop não encontrado.");

  const { count, error: countError } = await supabase
    .from("registrations")
    .select("id", { count: "exact", head: true })
    .eq("workshopId", workshopId);
  if (countError) redirect(`/painel/workshops?erro=${encodeURIComponent(countError.message)}`);

  if ((count ?? 0) > 0) {
    const { error } = await supabase
      .from("workshops")
      .update({
        status: "archived",
        archivedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
      .eq("id", workshopId);
    if (error) redirect(`/painel/workshops?erro=${encodeURIComponent(error.message)}`);
    revalidatePath("/painel/workshops");
    revalidatePath("/");
    redirect("/painel/workshops?aviso=Workshop arquivado porque já possui inscrições.");
  }

  await deleteStoredCover(workshop.coverStoragePath);
  const { error } = await supabase.from("workshops").delete().eq("id", workshopId);
  if (error) redirect(`/painel/workshops?erro=${encodeURIComponent(error.message)}`);

  revalidatePath("/painel/workshops");
  revalidatePath("/");
  redirect("/painel/workshops?aviso=Workshop excluído.");
}

function redirectWorkshopError(message: string): never {
  redirect(`/painel/workshops/novo?erro=${encodeURIComponent(message)}`);
}

function redirectWorkshopEditError(workshopId: string, message: string): never {
  redirect(`/painel/workshops/${workshopId}/editar?erro=${encodeURIComponent(message)}`);
}

function getWorkshopErrorMessage(error: unknown) {
  if (error instanceof Error) {
    if (error.message.includes("duplicate key")) {
      return "Já existe um workshop com esse identificador de URL. Troque o identificador e tente novamente.";
    }
    return error.message;
  }
  return "Não foi possível salvar o workshop. Revise os dados e tente novamente.";
}

async function deleteStoredCover(storagePath?: string | null) {
  if (!storagePath) return;
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.storage.from("workshop-covers").remove([storagePath]);
  if (error) console.warn("[deleteStoredCover] failed", error);
}

async function uploadWorkshopCover({
  file,
  slug,
  title
}: {
  file: FormDataEntryValue | null;
  slug: string;
  title: string;
}) {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!coverMimeTypes.has(file.type)) throw new Error("Envie a capa em JPG, PNG ou WebP.");
  if (file.size > coverMaxBytes) throw new Error("A imagem deve ter no máximo 10 MB.");

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const dimensions = readImageDimensions(buffer, file.type);
  if (!dimensions) throw new Error("Não foi possível validar as dimensões da imagem.");
  if (dimensions.width !== 1080 || dimensions.height !== 1350) {
    throw new Error(`A imagem do workshop precisa ter 1080 x 1350 px. A enviada tem ${dimensions.width} x ${dimensions.height} px.`);
  }

  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `workshops/${slug}-${Date.now()}.${extension}`;
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.storage.from("workshop-covers").upload(path, buffer, {
    contentType: file.type,
    upsert: false
  });
  if (error) throw error;
  const { data } = supabase.storage.from("workshop-covers").getPublicUrl(path);
  return { ...dimensions, path, publicUrl: data.publicUrl, alt: `Imagem de divulgação do workshop ${title}` };
}

function readImageDimensions(buffer: Buffer, mimeType: string) {
  if (mimeType === "image/png") {
    if (buffer.length < 24 || buffer.toString("ascii", 1, 4) !== "PNG") return null;
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (mimeType === "image/jpeg") return readJpegDimensions(buffer);
  if (mimeType === "image/webp") return readWebpDimensions(buffer);
  return null;
}

function readJpegDimensions(buffer: Buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 < buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > buffer.length) return null;
    if (marker >= 0xc0 && marker <= 0xc3) {
      if (offset + 9 > buffer.length) return null;
      return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
    }
    offset += 2 + length;
  }
  return null;
}

function readWebpDimensions(buffer: Buffer) {
  if (buffer.length < 30) return null;
  const riff = buffer.toString("ascii", 0, 4);
  const webp = buffer.toString("ascii", 8, 12);
  const chunk = buffer.toString("ascii", 12, 16);
  if (riff !== "RIFF" || webp !== "WEBP") return null;
  if (chunk === "VP8X") {
    return {
      width: 1 + buffer.readUIntLE(24, 3),
      height: 1 + buffer.readUIntLE(27, 3)
    };
  }
  if (chunk === "VP8 ") {
    return {
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff
    };
  }
  if (chunk === "VP8L") {
    const bits = buffer.readUInt32LE(21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1
    };
  }
  return null;
}

export async function updateRegistrationStatusAction(formData: FormData) {
  const profile = await requireProfile("manageRegistrations");
  const registrationId = String(formData.get("registrationId"));
  const newStatus = String(formData.get("status"));
  const note = String(formData.get("note") ?? "");
  const override = formData.get("overrideCapacity") === "on";
  const supabase = createSupabaseAdminClient();

  const { data: registration } = await supabase
    .from("registrations")
    .select("id,status,workshopId,selectedShift,workshop:workshops(capacity,shiftSelectionEnabled,shiftOptions)")
    .eq("id", registrationId)
    .single();
  if (!registration) throw new Error("Inscrição não encontrada.");
  if (!canTransitionRegistrationStatus(registration.status, newStatus as never)) {
    throw new Error("Mudança de situação não permitida.");
  }
  const releasesSeat = occupiesRegistrationSeat(registration.status) && !occupiesRegistrationSeat(newStatus as RegistrationStatus);

  if (newStatus === "confirmed") {
    const linkedWorkshop = registration.workshop as {
      capacity: number; shiftSelectionEnabled?: boolean; shiftOptions?: unknown;
    } | Array<{ capacity: number; shiftSelectionEnabled?: boolean; shiftOptions?: unknown }> | null;
    const workshop = Array.isArray(linkedWorkshop) ? linkedWorkshop[0] : linkedWorkshop;
    if (!workshop?.capacity) throw new Error("Capacidade do workshop não encontrada.");
    const shifts = getSelectedWorkshopShifts(workshop.shiftSelectionEnabled, workshop.shiftOptions, registration.selectedShift);
    if (workshop.shiftSelectionEnabled && !shifts.length) throw new Error("Escolha um turno disponível para esta inscrição.");
    for (const shift of shifts.length ? shifts : [null]) {
      let query = supabase.from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("workshopId", registration.workshopId)
        .eq("status", "confirmed")
        .is("archivedAt", null)
        .neq("id", registrationId);
      if (shift) query = query.in("selectedShift", getShiftOccupancyLabels(shift.label));
      const { count, error } = await query;
      if (error) throw error;
      if (!canConfirmWithinCapacity({ confirmedCount: count ?? 0, capacity: shift?.capacity ?? workshop.capacity, override })) {
        throw new Error(shift ? "A capacidade de confirmados para este turno foi atingida." : "A capacidade de confirmados foi atingida.");
      }
    }
  }

  const { error: updateError } = await supabase.from("registrations").update({
    status: newStatus,
    checkedInAt: newStatus === "present" ? new Date().toISOString() : null,
    updatedAt: new Date().toISOString()
  }).eq("id", registrationId);
  if (updateError) throw updateError;

  const { error: historyError } = await supabase.from("registrationStatusHistory").insert({
    registrationId,
    previousStatus: registration.status,
    newStatus,
    note: note || null,
    changedBy: profile.id
  });
  if (historyError) throw historyError;
  if (releasesSeat) {
    await reopenWorkshopIfSeatReleased(supabase, registration.workshopId).catch((seatError) => {
      console.error("[updateRegistrationStatusAction] seat release failed", seatError);
    });
  }
  revalidatePath("/");
  revalidatePath("/workshops");
  revalidatePath("/painel");
  revalidatePath("/painel/inscricoes");
  revalidatePath("/painel/workshops");
}

export async function updateRegistrationDetailsAction(formData: FormData) {
  const profile = await requireProfile("manageRegistrations");
  const parsed = registrationEditSchema.parse({
    registrationId: formData.get("registrationId"),
    fullName: formData.get("fullName"),
    whatsapp: formData.get("whatsapp"),
    email: formData.get("email"),
    profession: formData.get("profession"),
    city: formData.get("city"),
    state: formData.get("state"),
    selectedShift: String(formData.get("selectedShift") ?? "")
  });

  const supabase = createSupabaseAdminClient();
  const { data: registration, error: registrationError } = await supabase
    .from("registrations")
    .select("id,status,workshopId,selectedShift,workshop:workshops(capacity,shiftSelectionEnabled,shiftOptions)")
    .eq("id", parsed.registrationId)
    .is("archivedAt", null)
    .single();
  if (registrationError || !registration) throw new Error("Inscrição não encontrada.");

  const workshop = Array.isArray(registration.workshop) ? registration.workshop[0] : registration.workshop;
  const requestedShift = parsed.selectedShift?.trim() ?? "";
  const selectedShift = workshop?.shiftSelectionEnabled
    ? findWorkshopShiftOption(workshop.shiftSelectionEnabled, workshop.shiftOptions, requestedShift)
    : null;

  if (workshop?.shiftSelectionEnabled && !selectedShift) {
    throw new Error("Escolha um turno disponível para esta inscrição.");
  }

  if (registration.status === "confirmed" && selectedShift && selectedShift.label !== registration.selectedShift) {
    for (const shift of getSelectedWorkshopShifts(workshop?.shiftSelectionEnabled, workshop?.shiftOptions, selectedShift.label)) {
      const { count: shiftConfirmedCount, error: shiftCountError } = await supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("workshopId", registration.workshopId)
        .in("selectedShift", getShiftOccupancyLabels(shift.label))
        .eq("status", "confirmed")
        .is("archivedAt", null)
        .neq("id", parsed.registrationId);
      if (shiftCountError) throw shiftCountError;
      if (!canConfirmWithinCapacity({ confirmedCount: shiftConfirmedCount ?? 0, capacity: shift.capacity ?? workshop?.capacity ?? 0 })) {
        throw new Error("A capacidade de confirmados para este turno foi atingida.");
      }
    }

  }

  const normalizedWhatsapp = normalizeWhatsapp(parsed.whatsapp);
  const { data: duplicate, error: duplicateError } = await supabase
    .from("registrations")
    .select("id")
    .eq("workshopId", registration.workshopId)
    .eq("normalizedWhatsapp", normalizedWhatsapp)
    .is("archivedAt", null)
    .neq("id", parsed.registrationId)
    .maybeSingle();
  if (duplicateError) throw duplicateError;
  if (duplicate) throw new Error("Já existe outra inscrição ativa com este WhatsApp neste workshop.");

  const { error: updateError } = await supabase
    .from("registrations")
    .update({
      fullName: parsed.fullName,
      whatsapp: parsed.whatsapp,
      normalizedWhatsapp,
      email: parsed.email || null,
      normalizedEmail: normalizeEmail(parsed.email),
      profession: parsed.profession,
      city: parsed.city,
      state: parsed.state,
      selectedShift: selectedShift?.label ?? null,
      updatedAt: new Date().toISOString()
    })
    .eq("id", parsed.registrationId);
  if (updateError) {
    if (updateError.code === "23505") throw new Error("Já existe uma inscrição ativa com estes dados.");
    throw updateError;
  }

  const { error: historyError } = await supabase.from("registrationStatusHistory").insert({
    registrationId: parsed.registrationId,
    previousStatus: registration.status,
    newStatus: registration.status,
    note: "Dados da inscrição editados pelo painel administrativo.",
    changedBy: profile.id
  });
  if (historyError) console.warn("[updateRegistrationDetailsAction] history failed", historyError);

  revalidatePath("/painel");
  revalidatePath("/painel/inscricoes");
  revalidatePath("/painel/workshops");
  revalidatePath(`/painel/workshops/${registration.workshopId}`);
}
export async function deleteRegistrationAction(formData: FormData) {
  const profile = await requireProfile("manageRegistrations");
  const registrationId = z.string().uuid().parse(String(formData.get("registrationId") ?? ""));
  const supabase = createSupabaseAdminClient();

  const { data: registration, error: registrationError } = await supabase
    .from("registrations")
    .select("id,status,workshopId")
    .eq("id", registrationId)
    .is("archivedAt", null)
    .single();
  if (registrationError || !registration) throw new Error("Inscrição não encontrada.");

  const archivedAt = new Date().toISOString();
  const { error: archiveError } = await supabase
    .from("registrations")
    .update({ archivedAt, updatedAt: archivedAt })
    .eq("id", registrationId);
  if (archiveError) throw archiveError;

  const { error: historyError } = await supabase.from("registrationStatusHistory").insert({
    registrationId,
    previousStatus: registration.status,
    newStatus: registration.status,
    note: "Inscrição removida do CRM.",
    changedBy: profile.id
  });
  if (historyError) console.warn("[deleteRegistrationAction] history failed", historyError);

  revalidatePath("/painel");
  revalidatePath("/painel/inscricoes");
  revalidatePath("/painel/workshops");
  revalidatePath(`/painel/workshops/${registration.workshopId}`);
}

export async function openWhatsappAction(formData: FormData) {
  const profile = await requireProfile("openWhatsapp");
  const registrationId = String(formData.get("registrationId"));
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("registrations")
    .select("id,protocol,fullName,selectedShift,normalizedWhatsapp,workshop:workshops(title,startsAt,locationName,unitName,venue:venues(name,address))")
    .eq("id", registrationId)
    .is("archivedAt", null)
    .single();
  if (!data) throw new Error("Inscrição não encontrada.");
  const workshop = Array.isArray(data.workshop) ? data.workshop[0] : data.workshop;
  const venue = Array.isArray(workshop?.venue) ? workshop.venue[0] : workshop?.venue;
  if (!workshop) throw new Error("Workshop não encontrado.");
  const messageArgs = {
    fullName: data.fullName,
    workshopTitle: workshop.title,
    startsAt: workshop.startsAt,
    venueName: workshop.locationName || venue?.name,
    unitName: workshop.unitName,
    address: venue?.address,
    protocol: data.protocol,
    collaboratorName: profile.fullName,
    selectedShift: data.selectedShift
  };
  const campaignId = String(formData.get("campaignId") ?? "");
  let message = renderCampaignMessage(builtinCampaigns[0].content, messageArgs);
  if (campaignId) {
    let template = builtinCampaigns.find((item) => item.id === campaignId);
    if (!template) {
      if (!z.string().uuid().safeParse(campaignId).success) throw new Error("Campanha inválida.");
      const { data: saved, error } = await supabase.from("messageTemplates")
        .select("id,name,eventType,content,updatedAt").eq("id", campaignId).eq("isActive", true).single();
      if (error || !saved) throw new Error("Campanha indisponível. Atualize a página e escolha outro modelo.");
      if (saved.updatedAt !== String(formData.get("campaignUpdatedAt") ?? "")) throw new Error("A campanha foi editada. Atualize a página e confira a nova mensagem.");
      template = saved;
    }
    if (!template) throw new Error("Campanha não encontrada.");
    const details = Object.fromEntries(["aviso", "motivo", "novoHorario"].map((key) => [key, String(formData.get(key) ?? "").trim()]));
    if (Object.values(details).some((value) => value.length > 1500)) throw new Error("Os detalhes devem ter até 1.500 caracteres.");
    const invalid = validateCampaignContent(template.content);
    if (invalid) throw new Error(invalid);
    if (missingCampaignDetails(template.content, details).length) throw new Error("Preencha os detalhes da campanha antes de abrir o WhatsApp.");
    message = renderCampaignMessage(template.content, messageArgs, details);
  }
  await supabase.from("contactLogs").insert({
    registrationId,
    channel: "whatsapp",
    action: "opened",
    result: "conversationOpened",
    performedBy: profile.id
  });
  await supabase.from("registrations").update({ lastContactAt: new Date().toISOString() }).eq("id", registrationId);
  redirect(buildWhatsappUrl(data.normalizedWhatsapp, message));
}
