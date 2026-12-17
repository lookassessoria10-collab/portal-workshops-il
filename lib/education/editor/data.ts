// Leituras do painel educacional com o cliente DO USUÁRIO: a RLS da 007 garante que só a
// equipe educacional vê rascunhos, gabaritos e revisões.
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { StoredBlock } from "@/lib/education/engine/blocks";
import { validateExperience } from "@/lib/education/engine/graph";
import type { EditorialStatus } from "@/lib/education/editorial";

export type StaffExperienceRow = {
  id: string;
  slug: string;
  kind: string;
  accessLevel: "public" | "free" | "premium";
  categoryId: string | null;
  currentVersionId: string | null;
  archivedAt: string | null;
  updatedAt: string;
  versions: Array<{ id: string; versionNumber: number; editorialStatus: EditorialStatus; title: string; updatedAt: string; createdBy: string | null }>;
};

export async function listStaffExperiences() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("educationExperiences")
    .select("id,slug,kind,accessLevel,categoryId,currentVersionId,archivedAt,updatedAt,versions:educationExperienceVersions!educationExperienceVersions_experienceId_fkey(id,versionNumber,editorialStatus,title,updatedAt,createdBy)")
    .order("updatedAt", { ascending: false });
  return { data: (data ?? []) as StaffExperienceRow[], failed: Boolean(error) };
}

/** Versão "de trabalho" (rascunho/revisão/aprovada) ou, se não houver, a mais recente. */
export function workingVersion(row: Pick<StaffExperienceRow, "versions">) {
  const sorted = [...row.versions].sort((a, b) => b.versionNumber - a.versionNumber);
  return sorted.find((version) => ["draft", "inReview", "changesRequested", "approved"].includes(version.editorialStatus)) ?? sorted[0] ?? null;
}

export type EditorVersion = {
  id: string;
  experienceId: string;
  versionNumber: number;
  editorialStatus: EditorialStatus;
  title: string;
  summary: string | null;
  learningObjective: string | null;
  difficulty: string;
  estimatedMinutes: number | null;
  authorName: string | null;
  authorInstructorId: string | null;
  coverMediaId: string | null;
  isSimulation: boolean;
  entryBlockKey: string | null;
  changeSummary: string | null;
  createdBy: string | null;
  updatedAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
};

export type EditorBlock = StoredBlock & { id: string; answerKey: Record<string, unknown> | null };

const VERSION_COLUMNS =
  "id,experienceId,versionNumber,editorialStatus,title,summary,learningObjective,difficulty,estimatedMinutes,authorName,authorInstructorId,coverMediaId,isSimulation,entryBlockKey,changeSummary,createdBy,updatedAt,submittedAt,reviewedAt,approvedAt,publishedAt";

export async function loadVersionContent(versionId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: version }, { data: blocks }] = await Promise.all([
    supabase.from("educationExperienceVersions").select(VERSION_COLUMNS).eq("id", versionId).maybeSingle(),
    supabase
      .from("educationBlocks")
      .select("id,blockKey,blockType,schemaVersion,position,props,navigation,secret:educationBlockSecrets(answerKey)")
      .eq("versionId", versionId)
      .order("position")
  ]);
  const editorBlocks: EditorBlock[] = ((blocks ?? []) as Array<StoredBlock & { id: string; secret: { answerKey: Record<string, unknown> } | Array<{ answerKey: Record<string, unknown> }> | null }>).map(
    ({ secret, ...block }) => ({ ...block, answerKey: (Array.isArray(secret) ? secret[0]?.answerKey : secret?.answerKey) ?? null })
  );
  return { version: (version as EditorVersion | null) ?? null, blocks: editorBlocks };
}

export function validateEditorBlocks(blocks: EditorBlock[], entryBlockKey: string | null) {
  return validateExperience({
    blocks,
    secrets: Object.fromEntries(blocks.filter((block) => block.answerKey).map((block) => [block.blockKey, block.answerKey])),
    entryBlockKey
  });
}

export async function loadEditor(experienceId: string, versionId?: string) {
  const supabase = await createSupabaseServerClient();
  const { data: experience } = await supabase
    .from("educationExperiences")
    .select("id,slug,kind,accessLevel,categoryId,currentVersionId,archivedAt,isSponsored,sponsorNote,updatedAt,versions:educationExperienceVersions!educationExperienceVersions_experienceId_fkey(id,versionNumber,editorialStatus,title,updatedAt,createdBy)")
    .eq("id", experienceId)
    .maybeSingle();
  if (!experience) return null;
  const row = experience as StaffExperienceRow & { isSponsored: boolean; sponsorNote: string | null };
  const selected = (versionId && row.versions.find((version) => version.id === versionId)) || workingVersion(row);
  if (!selected) return { experience: row, version: null, blocks: [], reviews: [], validation: null };
  const [content, { data: reviews }] = await Promise.all([
    loadVersionContent(selected.id),
    supabase.from("educationReviews").select("id,decision,note,createdAt,reviewerId").eq("versionId", selected.id).order("createdAt", { ascending: false })
  ]);
  return {
    experience: row,
    version: content.version,
    blocks: content.blocks,
    reviews: (reviews ?? []) as Array<{ id: string; decision: string; note: string | null; createdAt: string; reviewerId: string | null }>,
    validation: validateEditorBlocks(content.blocks, content.version?.entryBlockKey ?? null)
  };
}

export async function listStaffMedia() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("educationMedia")
    .select("id,kind,bucket,storagePath,mimeType,width,height,altText,credit,license,isSimulation,isSynthetic,technicalReviewStatus,createdAt")
    .order("createdAt", { ascending: false })
    .limit(200);
  return (data ?? []) as Array<{
    id: string;
    kind: string;
    bucket: string | null;
    storagePath: string | null;
    mimeType: string | null;
    width: number | null;
    height: number | null;
    altText: string | null;
    credit: string | null;
    license: string | null;
    isSimulation: boolean;
    isSynthetic: boolean;
    technicalReviewStatus: string;
    createdAt: string;
  }>;
}

export async function listReviewQueue() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("educationExperienceVersions")
    .select("id,experienceId,versionNumber,title,submittedAt,createdBy,editorialStatus")
    .in("editorialStatus", ["inReview", "approved", "changesRequested"])
    .order("submittedAt", { ascending: true });
  return (data ?? []) as Array<{ id: string; experienceId: string; versionNumber: number; title: string; submittedAt: string | null; createdBy: string | null; editorialStatus: EditorialStatus }>;
}

/** URLs para a equipe ver as mídias no editor (assinadas com a sessão do próprio usuário). */
export async function staffMediaOptions() {
  const media = await listStaffMedia();
  const supabase = await createSupabaseServerClient();
  const urls = new Map<string, string>();
  for (const bucket of ["education-public", "education-protected", "education-materials"]) {
    const items = media.filter((item) => item.bucket === bucket && item.storagePath);
    if (!items.length) continue;
    if (bucket === "education-public") {
      for (const item of items) urls.set(item.id, supabase.storage.from(bucket).getPublicUrl(item.storagePath!).data.publicUrl);
    } else {
      const { data } = await supabase.storage.from(bucket).createSignedUrls(items.map((item) => item.storagePath!), 30 * 60);
      (data ?? []).forEach((entry, index) => entry.signedUrl && urls.set(items[index].id, entry.signedUrl));
    }
  }
  return media.map((item) => ({ ...item, url: urls.get(item.id) ?? null }));
}
