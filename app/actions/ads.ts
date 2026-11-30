"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { adPlacementInfo, adPlacements, normalizeAdTargetUrl } from "@/lib/ads/placements";
import { bahiaLocalToIso } from "@/lib/ads/time";
import { readImageDimensions } from "@/lib/images/dimensions";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageBytes = 5 * 1024 * 1024;
const bucket = "ad-creatives";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : null));

const adSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  name: z.string().trim().min(2, "Informe um nome interno.").max(120),
  advertiser: z.string().trim().min(2, "Informe o anunciante.").max(80),
  kind: z.enum(["sponsored", "house"]),
  placement: z.enum(adPlacements),
  headline: optionalText(90),
  body: optionalText(220),
  ctaLabel: optionalText(30),
  targetUrl: z.string(),
  imageAlt: optionalText(160),
  workshopId: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  startsAt: z.string(),
  endsAt: z.string().optional(),
  status: z.enum(["active", "paused"]),
  weight: z.coerce.number().int().min(1).max(10)
});

function adFormError(id: string | undefined, message: string): never {
  const path = id ? `/painel/anuncios/${id}` : "/painel/anuncios/novo";
  redirect(`${path}?erro=${encodeURIComponent(message)}`);
}

export async function saveAdAction(formData: FormData) {
  const profile = await requireProfile("manageAds");
  const parsedResult = adSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    name: formData.get("name"),
    advertiser: formData.get("advertiser"),
    kind: formData.get("kind") || "sponsored",
    placement: formData.get("placement"),
    headline: String(formData.get("headline") ?? ""),
    body: String(formData.get("body") ?? ""),
    ctaLabel: String(formData.get("ctaLabel") ?? ""),
    targetUrl: String(formData.get("targetUrl") ?? ""),
    imageAlt: String(formData.get("imageAlt") ?? ""),
    workshopId: String(formData.get("workshopId") ?? ""),
    startsAt: String(formData.get("startsAt") ?? ""),
    endsAt: String(formData.get("endsAt") ?? ""),
    status: formData.get("status") || "active",
    weight: formData.get("weight") || 1
  });
  const rawId = String(formData.get("id") ?? "") || undefined;
  if (!parsedResult.success) {
    adFormError(rawId, parsedResult.error.issues[0]?.message ?? "Revise os campos do anúncio.");
  }
  const input = parsedResult.data;

  const targetUrl = normalizeAdTargetUrl(input.targetUrl);
  if (!targetUrl) adFormError(input.id, "Use um link https:// do anunciante ou um caminho do portal começando com /.");
  const startsAt = bahiaLocalToIso(input.startsAt);
  if (!startsAt) adFormError(input.id, "Informe a data e a hora de início.");
  const endsAt = input.endsAt ? bahiaLocalToIso(input.endsAt) : null;
  if (input.endsAt && !endsAt) adFormError(input.id, "A data de término é inválida.");
  if (endsAt && new Date(endsAt) <= new Date(startsAt)) adFormError(input.id, "O término precisa ser depois do início.");
  const placementInfo = adPlacementInfo[input.placement];
  const workshopId = placementInfo.workshopTarget ? input.workshopId ?? null : null;

  const supabase = createSupabaseAdminClient();
  let current: { id: string; imageStoragePath: string | null; placement: string } | null = null;
  if (input.id) {
    const { data, error } = await supabase.from("adCampaigns").select("id,imageStoragePath,placement").eq("id", input.id).maybeSingle();
    if (error || !data) adFormError(input.id, "Anúncio não encontrado.");
    current = data;
  }

  let upload: { path: string; publicUrl: string } | null = null;
  const file = formData.get("imageFile");
  if (file instanceof File && file.size > 0) {
    if (!imageTypes.has(file.type)) adFormError(input.id, "Envie a arte em JPG, PNG ou WebP.");
    if (file.size > maxImageBytes) adFormError(input.id, "A arte deve ter no máximo 5 MB.");
    const buffer = Buffer.from(await file.arrayBuffer());
    const dimensions = readImageDimensions(buffer, file.type);
    const { width, height } = placementInfo.format;
    if (!dimensions || dimensions.width !== width || dimensions.height !== height) {
      adFormError(
        input.id,
        `A arte deste espaço precisa ter ${width} x ${height} px${dimensions ? ` (a enviada tem ${dimensions.width} x ${dimensions.height} px)` : ""}.`
      );
    }
    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${input.placement}/${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;
    const { error } = await supabase.storage.from(bucket).upload(path, buffer, { contentType: file.type, upsert: false });
    if (error) adFormError(input.id, "Não foi possível enviar a arte agora. Tente novamente.");
    upload = { path, publicUrl: supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl };
  } else if (!current || current.placement !== input.placement) {
    adFormError(input.id, `Envie a arte no formato ${placementInfo.format.label}.`);
  }

  const now = new Date().toISOString();
  const fields = {
    name: input.name,
    advertiser: input.advertiser,
    kind: input.kind,
    placement: input.placement,
    headline: input.headline,
    body: input.body,
    ctaLabel: input.ctaLabel,
    targetUrl,
    imageAlt: input.imageAlt ?? `Anúncio de ${input.advertiser}`,
    workshopId,
    startsAt,
    endsAt,
    status: input.status,
    weight: input.weight,
    updatedAt: now,
    ...(upload ? { imageUrl: upload.publicUrl, imageStoragePath: upload.path } : {})
  };

  let savedId = input.id;
  if (current) {
    const { error } = await supabase.from("adCampaigns").update(fields).eq("id", current.id);
    if (error) adFormError(input.id, "Não foi possível salvar o anúncio. Revise os campos e tente novamente.");
    if (upload && current.imageStoragePath) {
      const { error: removeError } = await supabase.storage.from(bucket).remove([current.imageStoragePath]);
      if (removeError) console.warn("[saveAdAction] arte anterior não removida", removeError.message);
    }
  } else {
    const { data, error } = await supabase
      .from("adCampaigns")
      .insert({ ...fields, createdBy: profile.id })
      .select("id")
      .single();
    if (error || !data) {
      if (upload) await supabase.storage.from(bucket).remove([upload.path]);
      adFormError(undefined, "Não foi possível criar o anúncio. Revise os campos e tente novamente.");
    }
    savedId = data.id;
  }

  await supabase
    .from("auditLogs")
    .insert({ actorId: profile.id, action: current ? "adUpdated" : "adCreated", entityType: "adCampaign", entityId: savedId, newData: { placement: input.placement, status: input.status } })
    .then(({ error }) => error && console.warn("[saveAdAction] auditoria não registrada", error.message));

  revalidateAdPages();
  redirect(`/painel/anuncios?aviso=${encodeURIComponent(current ? "Anúncio atualizado." : "Anúncio criado.")}`);
}

export async function setAdStatusAction(formData: FormData) {
  const profile = await requireProfile("manageAds");
  const parsed = z
    .object({ id: z.string().uuid(), status: z.enum(["active", "paused", "archived"]) })
    .safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) redirect(`/painel/anuncios?erro=${encodeURIComponent("Ação inválida.")}`);
  const { id, status } = parsed.data;
  const now = new Date().toISOString();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("adCampaigns")
    .update({ status, updatedAt: now, archivedAt: status === "archived" ? now : null })
    .eq("id", id);
  if (error) redirect(`/painel/anuncios?erro=${encodeURIComponent("Não foi possível alterar o anúncio.")}`);
  await supabase
    .from("auditLogs")
    .insert({ actorId: profile.id, action: "adStatusChanged", entityType: "adCampaign", entityId: id, newData: { status } })
    .then(({ error: auditError }) => auditError && console.warn("[setAdStatusAction] auditoria não registrada", auditError.message));
  revalidateAdPages();
  const message = status === "archived" ? "Anúncio arquivado. Os resultados continuam no histórico." : status === "paused" ? "Anúncio pausado." : "Anúncio reativado.";
  redirect(`/painel/anuncios?aviso=${encodeURIComponent(message)}`);
}

function revalidateAdPages() {
  revalidatePath("/");
  revalidatePath("/painel/anuncios");
}
