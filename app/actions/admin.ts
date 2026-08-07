"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { canConfirmWithinCapacity, canTransitionRegistrationStatus } from "@/lib/domain/registration";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { defaultConfirmationMessage, buildWhatsappUrl } from "@/lib/domain/whatsapp";

const workshopSchema = z.object({
  title: z.string().min(3),
  slug: z.string().min(3).regex(/^[a-z0-9-]+$/),
  shortDescription: z.string().min(10),
  fullDescription: z.string().optional(),
  categoryId: z.string().uuid().optional().or(z.literal("")),
  format: z.enum(["presential", "online"]),
  unitId: z.string().uuid().optional().or(z.literal("")),
  venueId: z.string().uuid().optional().or(z.literal("")),
  coverUrl: z.string().url().optional().or(z.literal("")),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  registrationOpensAt: z.string().min(1),
  registrationClosesAt: z.string().min(1),
  capacity: z.coerce.number().int().min(1),
  registrationLimit: z.coerce.number().int().min(1),
  waitlistEnabled: z.boolean().default(true),
  publicCapacityEnabled: z.boolean().default(false),
  featured: z.boolean().default(false),
  status: z.enum(["draft", "scheduled", "published"])
});

const coverMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const coverMaxBytes = 10 * 1024 * 1024;

export async function saveWorkshopAction(formData: FormData) {
  const profile = await requireProfile("manageWorkshops");
  const parsed = workshopSchema.parse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    shortDescription: formData.get("shortDescription"),
    fullDescription: formData.get("fullDescription"),
    categoryId: formData.get("categoryId"),
    format: formData.get("format"),
    unitId: formData.get("unitId"),
    venueId: formData.get("venueId"),
    coverUrl: formData.get("coverUrl"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    registrationOpensAt: formData.get("registrationOpensAt"),
    registrationClosesAt: formData.get("registrationClosesAt"),
    capacity: formData.get("capacity"),
    registrationLimit: formData.get("registrationLimit"),
    waitlistEnabled: formData.get("waitlistEnabled") === "on",
    publicCapacityEnabled: formData.get("publicCapacityEnabled") === "on",
    featured: formData.get("featured") === "on",
    status: formData.get("status") || "draft"
  });
  const supabase = createSupabaseAdminClient();
  const coverUpload = await uploadWorkshopCover({
    file: formData.get("coverFile"),
    slug: parsed.slug,
    title: parsed.title
  });
  const { data, error } = await supabase
    .from("workshops")
    .insert({
      ...parsed,
      categoryId: parsed.categoryId || null,
      unitId: parsed.unitId || null,
      venueId: parsed.venueId || null,
      coverUrl: (coverUpload?.publicUrl ?? parsed.coverUrl) || null,
      coverStoragePath: coverUpload?.path ?? null,
      coverWidth: coverUpload?.width ?? null,
      coverHeight: coverUpload?.height ?? null,
      coverAlt: coverUpload ? `Imagem de divulgação do workshop ${parsed.title}` : null,
      createdBy: profile.id,
      publishedAt: parsed.status === "published" ? new Date().toISOString() : null
    })
    .select("id")
    .single();
  if (error) throw error;

  const defaultFields = [
    ["fullName", "shortText", "Nome completo", true],
    ["whatsapp", "phone", "WhatsApp com DDD", true],
    ["email", "email", "E-mail", false],
    ["profession", "shortText", "Profissão", true],
    ["specialty", "shortText", "Especialidade", false],
    ["companyName", "shortText", "Clínica ou empresa", false],
    ["relatedUnit", "shortText", "Unidade de relacionamento", false],
    ["consultantName", "shortText", "Consultor(a) IL", false],
    ["instagramProfile", "shortText", "Instagram profissional", false],
    ["professionalCouncil", "shortText", "Conselho profissional", false],
    ["councilNumber", "shortText", "Número do conselho", false],
    ["city", "shortText", "Cidade", true],
    ["state", "shortText", "Estado", true]
  ].map(([fieldKey, fieldType, label, isRequired], index) => ({
    workshopId: data.id,
    fieldKey,
    fieldType,
    label,
    isRequired,
    isActive: true,
    displayOrder: index + 1
  }));
  await supabase.from("formFields").insert(defaultFields);
  revalidatePath("/painel/workshops");
  revalidatePath("/");
  redirect(`/painel/workshops/${data.id}`);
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
    if (buffer.toString("ascii", 1, 4) !== "PNG") return null;
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (mimeType === "image/jpeg") return readJpegDimensions(buffer);
  if (mimeType === "image/webp") return readWebpDimensions(buffer);
  return null;
}

function readJpegDimensions(buffer: Buffer) {
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
    }
    offset += 2 + length;
  }
  return null;
}

function readWebpDimensions(buffer: Buffer) {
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
    .select("id,status,workshopId,workshop:workshops(capacity)")
    .eq("id", registrationId)
    .single();
  if (!registration) throw new Error("Inscrição não encontrada.");
  if (!canTransitionRegistrationStatus(registration.status, newStatus as never)) {
    throw new Error("Mudança de situação não permitida.");
  }

  if (newStatus === "confirmed") {
    const { count } = await supabase
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("workshopId", registration.workshopId)
      .eq("status", "confirmed")
      .is("archivedAt", null);
    const linkedWorkshop = registration.workshop as { capacity: number } | { capacity: number }[] | null;
    const capacity = Array.isArray(linkedWorkshop) ? linkedWorkshop[0]?.capacity : linkedWorkshop?.capacity;
    if (!capacity) throw new Error("Capacidade do workshop não encontrada.");
    if (!canConfirmWithinCapacity({ confirmedCount: count ?? 0, capacity, override })) {
      throw new Error("A capacidade de confirmados foi atingida.");
    }
  }

  await supabase.from("registrations").update({
    status: newStatus,
    checkedInAt: newStatus === "present" ? new Date().toISOString() : null,
    updatedAt: new Date().toISOString()
  }).eq("id", registrationId);

  await supabase.from("registrationStatusHistory").insert({
    registrationId,
    previousStatus: registration.status,
    newStatus,
    note: note || null,
    changedBy: profile.id
  });
  revalidatePath("/painel");
}

export async function openWhatsappAction(formData: FormData) {
  const profile = await requireProfile("openWhatsapp");
  const registrationId = String(formData.get("registrationId"));
  const supabase = createSupabaseAdminClient();
  const { data } = await supabase
    .from("registrations")
    .select("id,protocol,fullName,normalizedWhatsapp,workshop:workshops(title,startsAt,venue:venues(name,address))")
    .eq("id", registrationId)
    .single();
  if (!data) throw new Error("Inscrição não encontrada.");
  const workshop = Array.isArray(data.workshop) ? data.workshop[0] : data.workshop;
  const venue = Array.isArray(workshop?.venue) ? workshop.venue[0] : workshop?.venue;
  const message = defaultConfirmationMessage({
    fullName: data.fullName,
    workshopTitle: workshop.title,
    startsAt: workshop.startsAt,
    venueName: venue?.name,
    address: venue?.address,
    protocol: data.protocol,
    collaboratorName: profile.fullName
  });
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
