// Dados do player no servidor. Blocos são lidos com o cliente DO USUÁRIO (a RLS decide o
// acesso); somente depois disso o servidor gera URLs temporárias para as mídias protegidas.
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { toClientBlock, type ClientBlock, type StoredBlock } from "./blocks";

export const BLOCK_COLUMNS = "id,blockKey,blockType,schemaVersion,position,props,navigation";
const SIGNED_URL_SECONDS = 15 * 60;

export type PlayerProgress = {
  id: string;
  versionId: string;
  status: "inProgress" | "completed" | "abandoned";
  currentBlockKey: string | null;
  visitedBlockKeys: string[];
  score: number | null;
};

// numeric do PostgreSQL chega como texto pela API.
function toNumber(value: unknown) {
  return value === null || value === undefined ? null : Number(value);
}

function collectMediaIds(value: unknown, found: Set<string>) {
  if (Array.isArray(value)) value.forEach((item) => collectMediaIds(item, found));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (key === "mediaId" && typeof item === "string") found.add(item);
      else collectMediaIds(item, found);
    }
  }
}

/** Troca mediaId por URL: pública (education-public) ou assinada de curta duração (privados). */
export async function resolveMediaUrls(blocks: ClientBlock[]): Promise<Record<string, string>> {
  const ids = new Set<string>();
  blocks.forEach((block) => collectMediaIds(block.props, ids));
  if (!ids.size) return {};
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.from("educationMedia").select("id,bucket,storagePath,externalUrl").in("id", [...ids]);
    const urls: Record<string, string> = {};
    for (const media of (data ?? []) as Array<{ id: string; bucket: string | null; storagePath: string | null; externalUrl: string | null }>) {
      if (media.bucket && media.storagePath) {
        if (media.bucket === "education-public") {
          urls[media.id] = admin.storage.from(media.bucket).getPublicUrl(media.storagePath).data.publicUrl;
        } else {
          const signed = await admin.storage.from(media.bucket).createSignedUrl(media.storagePath, SIGNED_URL_SECONDS);
          if (signed.data?.signedUrl) urls[media.id] = signed.data.signedUrl;
        }
      } else if (media.externalUrl) {
        urls[media.id] = media.externalUrl;
      }
    }
    return urls;
  } catch {
    return {};
  }
}

export async function loadPlayerState(userId: string, experienceId: string, currentVersionId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: progressRow } = await supabase
    .from("educationProgress")
    .select("id,versionId,status,currentBlockKey,visitedBlockKeys,score")
    .eq("userId", userId)
    .eq("experienceId", experienceId)
    .eq("status", "inProgress")
    .maybeSingle();
  const progress = progressRow ? { ...(progressRow as PlayerProgress), score: toNumber((progressRow as PlayerProgress).score) } : null;
  // Quem já começou continua na versão em que iniciou.
  const versionId = progress?.versionId ?? currentVersionId;
  const { data: rows, error } = await supabase.from("educationBlocks").select(BLOCK_COLUMNS).eq("versionId", versionId).order("position");
  const blocks = ((rows ?? []) as StoredBlock[]).map(toClientBlock).filter((item): item is ClientBlock => Boolean(item));
  const mediaUrls = blocks.length ? await resolveMediaUrls(blocks) : {};
  const { data: lastCompleted } = await supabase
    .from("educationProgress")
    .select("id,score,completedAt")
    .eq("userId", userId)
    .eq("experienceId", experienceId)
    .eq("status", "completed")
    .order("completedAt", { ascending: false })
    .limit(1)
    .maybeSingle();
  return {
    progress,
    versionId,
    blocks,
    mediaUrls,
    failed: Boolean(error),
    lastCompleted: lastCompleted
      ? { ...(lastCompleted as { id: string; completedAt: string }), score: toNumber((lastCompleted as { score: unknown }).score) }
      : null,
    outdated: Boolean(progress && progress.versionId !== currentVersionId)
  };
}
