"use server";

// Ações do editor educacional. Todas:
//  * exigem papel educacional (requireEducationStaff) — nunca papel do portal;
//  * gravam com o cliente DO USUÁRIO, então a RLS e os gatilhos da 007/008 também valem;
//  * validam dados com Zod antes de chegar ao banco;
//  * bloqueiam envio para revisão, aprovação e publicação de experiências com erros estruturais.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { canPublishDirectly, requireEducationStaff } from "@/lib/education/auth";
import { canTransition, type EditorialStatus } from "@/lib/education/editorial";
import { getBlockDefinition } from "@/lib/education/engine/blocks";
import { loadVersionContent, validateEditorBlocks } from "@/lib/education/editor/data";
import { getTemplate } from "@/lib/education/editor/templates";
import { DEMO_NOTE, demoExperiences } from "@/lib/education/demo/experiences";
import { readImageDimensions } from "@/lib/images/dimensions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; issues?: Array<{ message: string; blockKey?: string }> };

const slugSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use letras minúsculas, números e hífens.").max(80);
const kindSchema = z.enum(["simulatedCase", "anatomy", "productLab", "visualChallenge", "interactiveLesson", "commentedWorkshop", "technologyComparison", "timeline"]);

function dbMessage(error: { message?: string; code?: string } | null, fallback: string) {
  if (!error) return fallback;
  if (error.code === "40001") return "Outra pessoa salvou esta versão. Recarregue a página antes de continuar.";
  if (error.code === "23505") return "Já existe um registro com esse identificador.";
  if (error.code === "42501") return "Sem permissão para esta ação.";
  return fallback;
}

// ------------------------------------------------------------------ criação
const createSchema = z.object({
  title: z.string().trim().min(3, "Informe o título.").max(160),
  slug: slugSchema,
  kind: kindSchema,
  accessLevel: z.enum(["public", "free", "premium"]),
  categoryId: z.string().uuid().nullable(),
  templateId: z.string().max(60).nullable()
});

export async function createExperienceAction(_prev: Result | null, formData: FormData): Promise<Result> {
  const context = await requireEducationStaff("editExperiences");
  const parsed = createSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    kind: formData.get("kind"),
    accessLevel: formData.get("accessLevel"),
    categoryId: formData.get("categoryId") || null,
    templateId: formData.get("templateId") || null
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const template = parsed.data.templateId ? getTemplate(parsed.data.templateId) : null;
  if (parsed.data.templateId && !template) return { ok: false, error: "Modelo inexistente." };

  const supabase = await createSupabaseServerClient();
  const created = await supabase
    .from("educationExperiences")
    .insert({ slug: parsed.data.slug, kind: parsed.data.kind, accessLevel: parsed.data.accessLevel, categoryId: parsed.data.categoryId, createdBy: context.userId })
    .select("id")
    .single();
  if (created.error || !created.data) return { ok: false, error: dbMessage(created.error, "Não foi possível criar a experiência.") };
  const experienceId = (created.data as { id: string }).id;
  const version = await supabase
    .from("educationExperienceVersions")
    .insert({ experienceId, versionNumber: 1, title: parsed.data.title, isSimulation: template?.isSimulation ?? false, createdBy: context.userId })
    .select("id,updatedAt")
    .single();
  if (version.error || !version.data) return { ok: false, error: dbMessage(version.error, "Não foi possível criar a versão inicial.") };
  if (template) {
    const saved = await supabase.rpc("education_save_draft", {
      p_version_id: (version.data as { id: string }).id,
      p_expected_updated_at: null,
      p_metadata: {},
      p_blocks: template.blocks
    });
    if (saved.error) return { ok: false, error: "Experiência criada, mas o modelo não pôde ser aplicado." };
  }
  revalidatePath("/painel/educacao/experiencias");
  redirect(`/painel/educacao/experiencias/${experienceId}`);
}

// ------------------------------------------------------------------ salvamento
const blockKeySchema = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/, "Identificador de bloco inválido.");
const draftSchema = z.object({
  versionId: z.string().uuid(),
  expectedUpdatedAt: z.string().min(10).max(40),
  metadata: z
    .object({
      title: z.string().trim().min(3, "Informe o título.").max(160),
      summary: z.string().max(1000),
      learningObjective: z.string().max(1000),
      difficulty: z.enum(["introductory", "intermediate", "advanced"]),
      estimatedMinutes: z.union([z.number().int().min(1).max(240), z.null()]),
      authorName: z.string().max(160),
      authorInstructorId: z.union([z.string().uuid(), z.literal("")]),
      coverMediaId: z.union([z.string().uuid(), z.literal("")]),
      isSimulation: z.boolean(),
      entryBlockKey: z.union([blockKeySchema, z.literal("")]),
      changeSummary: z.string().max(1000)
    })
    .strict(),
  blocks: z
    .array(
      z
        .object({
          blockKey: blockKeySchema,
          blockType: z.string(),
          schemaVersion: z.number().int().min(1),
          props: z.record(z.string(), z.unknown()),
          navigation: z.record(z.string(), z.unknown()),
          answerKey: z.record(z.string(), z.unknown()).nullable()
        })
        .strict()
    )
    .max(200)
});
export type DraftInput = z.infer<typeof draftSchema>;

export async function saveDraftAction(input: DraftInput): Promise<Result<{ updatedAt: string; errors: number; warnings: number }>> {
  await requireEducationStaff("editExperiences");
  if (JSON.stringify(input).length > 600_000) return { ok: false, error: "Conteúdo grande demais para uma experiência." };
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const keys = parsed.data.blocks.map((block) => block.blockKey);
  if (new Set(keys).size !== keys.length) return { ok: false, error: "Há blocos com o mesmo identificador." };
  for (const block of parsed.data.blocks) {
    const definition = getBlockDefinition(block.blockType, block.schemaVersion);
    if (!definition) return { ok: false, error: `Tipo de bloco desconhecido: ${block.blockType}.` };
    // Bloco sem gabarito não guarda gabarito (evita dados soltos).
    if (!definition.secretSchema) block.answerKey = null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("education_save_draft", {
    p_version_id: parsed.data.versionId,
    p_expected_updated_at: parsed.data.expectedUpdatedAt,
    p_metadata: parsed.data.metadata,
    p_blocks: parsed.data.blocks.map(({ answerKey, ...block }) => (answerKey ? { ...block, answerKey } : block))
  });
  if (error) return { ok: false, error: dbMessage(error, "Não foi possível salvar o rascunho.") };
  const validation = validateEditorBlocks(
    parsed.data.blocks.map((block, position) => ({ ...block, id: block.blockKey, position })),
    parsed.data.metadata.entryBlockKey || null
  );
  revalidatePath(`/painel/educacao/experiencias`);
  return { ok: true, updatedAt: String(data), errors: validation.errors.length, warnings: validation.warnings.length };
}

// ------------------------------------------------------------------ fluxo editorial
const transitionSchema = z.object({
  versionId: z.string().uuid(),
  to: z.enum(["draft", "inReview", "changesRequested", "approved", "published", "archived"]),
  note: z.string().max(2000).optional()
});

export async function transitionVersionAction(input: { versionId: string; to: EditorialStatus; note?: string }): Promise<Result<{ status: EditorialStatus }>> {
  const parsed = transitionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Dados inválidos." };
  const context = await requireEducationStaff("viewEducationPanel");
  const { version, blocks } = await loadVersionContent(parsed.data.versionId);
  if (!version) return { ok: false, error: "Versão não encontrada." };

  const check = canTransition({
    from: version.editorialStatus,
    to: parsed.data.to,
    roles: context.staffRoles,
    actorId: context.userId,
    authorId: version.createdBy,
    note: parsed.data.note,
    canPublishDirectly: parsed.data.to === "published" && version.editorialStatus !== "approved" ? await canPublishDirectly() : false
  });
  if (!check.allowed) return { ok: false, error: check.reason };

  // Só conteúdo estruturalmente válido segue para revisão, aprovação ou publicação.
  if (["inReview", "approved", "published"].includes(parsed.data.to)) {
    const validation = validateEditorBlocks(blocks, version.entryBlockKey);
    if (!validation.valid) {
      return { ok: false, error: "Corrija os problemas apontados antes de continuar.", issues: validation.errors.map(({ message, blockKey }) => ({ message, blockKey })) };
    }
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("education_transition_version", { p_version_id: version.id, p_to: parsed.data.to, p_note: parsed.data.note ?? null });
  if (error) return { ok: false, error: error.message?.length && error.message.length < 200 ? error.message : "Não foi possível mudar o estado." };
  revalidatePath(`/painel/educacao/experiencias/${version.experienceId}`);
  revalidatePath("/painel/educacao/revisoes");
  return { ok: true, status: parsed.data.to };
}

export async function createNewVersionAction(versionId: string): Promise<Result<{ versionId: string }>> {
  if (!z.string().uuid().safeParse(versionId).success) return { ok: false, error: "Versão inválida." };
  await requireEducationStaff("editExperiences");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("education_create_version_from", { p_version_id: versionId });
  if (error) return { ok: false, error: dbMessage(error, "Já existe uma versão em edição ou revisão para esta experiência.") };
  revalidatePath("/painel/educacao/experiencias");
  return { ok: true, versionId: String(data) };
}

export async function duplicateExperienceAction(input: { versionId: string; slug: string; title: string }): Promise<Result<{ experienceId: string }>> {
  const context = await requireEducationStaff("editExperiences");
  const parsed = z.object({ versionId: z.string().uuid(), slug: slugSchema, title: z.string().trim().min(3).max(160) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const supabase = await createSupabaseServerClient();
  const { version, blocks } = await loadVersionContent(parsed.data.versionId);
  if (!version) return { ok: false, error: "Versão não encontrada." };
  const { data: source } = await supabase.from("educationExperiences").select("kind,accessLevel,categoryId").eq("id", version.experienceId).single();
  const origin = source as { kind: string; accessLevel: string; categoryId: string | null };
  const created = await supabase
    .from("educationExperiences")
    .insert({ slug: parsed.data.slug, kind: origin.kind, accessLevel: origin.accessLevel, categoryId: origin.categoryId, createdBy: context.userId })
    .select("id")
    .single();
  if (created.error || !created.data) return { ok: false, error: dbMessage(created.error, "Não foi possível duplicar.") };
  const experienceId = (created.data as { id: string }).id;
  const draft = await supabase
    .from("educationExperienceVersions")
    .insert({ experienceId, versionNumber: 1, title: parsed.data.title, createdBy: context.userId })
    .select("id")
    .single();
  if (draft.error || !draft.data) return { ok: false, error: "Não foi possível criar a versão da cópia." };
  const { error } = await supabase.rpc("education_save_draft", {
    p_version_id: (draft.data as { id: string }).id,
    p_expected_updated_at: null,
    p_metadata: {
      summary: version.summary ?? "",
      learningObjective: version.learningObjective ?? "",
      difficulty: version.difficulty,
      estimatedMinutes: version.estimatedMinutes === null ? "" : String(version.estimatedMinutes),
      authorName: version.authorName ?? "",
      isSimulation: version.isSimulation,
      entryBlockKey: version.entryBlockKey ?? "",
      changeSummary: `Cópia de ${version.title} (v${version.versionNumber}).`
    },
    p_blocks: blocks.map(({ blockKey, blockType, schemaVersion, props, navigation, answerKey }) => ({ blockKey, blockType, schemaVersion, props, navigation, ...(answerKey ? { answerKey } : {}) }))
  });
  if (error) return { ok: false, error: "A cópia foi criada, mas os blocos não puderam ser copiados." };
  revalidatePath("/painel/educacao/experiencias");
  return { ok: true, experienceId };
}

const settingsSchema = z.object({
  experienceId: z.string().uuid(),
  accessLevel: z.enum(["public", "free", "premium"]),
  categoryId: z.string().uuid().nullable(),
  isSponsored: z.boolean(),
  sponsorNote: z.string().trim().max(400).nullable(),
  archived: z.boolean()
});

export async function updateExperienceSettingsAction(input: z.infer<typeof settingsSchema>): Promise<Result> {
  await requireEducationStaff("editExperiences");
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Dados inválidos." };
  if (parsed.data.isSponsored && !parsed.data.sponsorNote) return { ok: false, error: "Identifique o patrocínio." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("educationExperiences")
    .update({
      accessLevel: parsed.data.accessLevel,
      categoryId: parsed.data.categoryId,
      isSponsored: parsed.data.isSponsored,
      sponsorNote: parsed.data.isSponsored ? parsed.data.sponsorNote : null,
      archivedAt: parsed.data.archived ? new Date().toISOString() : null
    })
    .eq("id", parsed.data.experienceId);
  if (error) return { ok: false, error: dbMessage(error, "Não foi possível salvar as configurações.") };
  await supabase.rpc("education_write_audit", { p_action: "experience.settings", p_entity_type: "educationExperience", p_entity_id: parsed.data.experienceId, p_details: parsed.data });
  revalidatePath(`/painel/educacao/experiencias/${parsed.data.experienceId}`);
  return { ok: true };
}

// ------------------------------------------------------------------ mídias
const MEDIA_RULES: Record<string, { bucket: string; types: string[]; max: number }> = {
  publica: { bucket: "education-public", types: ["image/jpeg", "image/png", "image/webp"], max: 5 * 1024 * 1024 },
  protegida: { bucket: "education-protected", types: ["image/jpeg", "image/png", "image/webp"], max: 10 * 1024 * 1024 },
  material: { bucket: "education-materials", types: ["application/pdf"], max: 20 * 1024 * 1024 }
};

export async function uploadMediaAction(_prev: Result | null, formData: FormData): Promise<Result<{ mediaId: string }>> {
  const context = await requireEducationStaff("manageMedia");
  const destination = String(formData.get("destination") ?? "");
  const rule = MEDIA_RULES[destination];
  const file = formData.get("file");
  if (!rule) return { ok: false, error: "Escolha o tipo de armazenamento." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Selecione um arquivo." };
  if (!rule.types.includes(file.type)) return { ok: false, error: "Formato não permitido para este armazenamento." };
  if (file.size > rule.max) return { ok: false, error: `Arquivo acima de ${Math.round(rule.max / 1024 / 1024)} MB.` };
  const meta = z
    .object({
      altText: z.string().trim().min(3, "Descreva a imagem (texto alternativo).").max(300),
      credit: z.string().trim().max(200),
      license: z.string().trim().min(3, "Informe a licença ou autorização de uso.").max(300),
      isSimulation: z.boolean(),
      isSynthetic: z.boolean()
    })
    .safeParse({
      altText: formData.get("altText") ?? "",
      credit: formData.get("credit") ?? "",
      license: formData.get("license") ?? "",
      isSimulation: formData.get("isSimulation") === "on",
      isSynthetic: formData.get("isSynthetic") === "on"
    });
  if (!meta.success) return { ok: false, error: meta.error.issues[0]?.message ?? "Dados inválidos." };

  const buffer = Buffer.from(await file.arrayBuffer());
  let dimensions: { width: number; height: number } | null = null;
  if (file.type.startsWith("image/")) {
    // Confere a assinatura real do arquivo (não confia só no tipo declarado pelo navegador).
    dimensions = readImageDimensions(buffer, file.type);
    if (!dimensions) return { ok: false, error: "O arquivo não é uma imagem válida." };
  } else if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return { ok: false, error: "O arquivo não é um PDF válido." };
  }
  const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }[file.type];
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${extension}`;

  const supabase = await createSupabaseServerClient();
  const upload = await supabase.storage.from(rule.bucket).upload(path, buffer, { contentType: file.type, upsert: false });
  if (upload.error) return { ok: false, error: "Não foi possível enviar o arquivo." };
  const inserted = await supabase
    .from("educationMedia")
    .insert({
      kind: file.type === "application/pdf" ? "document" : "image",
      bucket: rule.bucket,
      storagePath: path,
      mimeType: file.type,
      sizeBytes: file.size,
      width: dimensions?.width ?? null,
      height: dimensions?.height ?? null,
      altText: meta.data.altText,
      credit: meta.data.credit || null,
      license: meta.data.license,
      isSimulation: meta.data.isSimulation,
      isSynthetic: meta.data.isSynthetic,
      createdBy: context.userId
    })
    .select("id")
    .single();
  if (inserted.error || !inserted.data) {
    await supabase.storage.from(rule.bucket).remove([path]);
    return { ok: false, error: "Não foi possível registrar a mídia." };
  }
  revalidatePath("/painel/educacao/midias");
  return { ok: true, mediaId: (inserted.data as { id: string }).id };
}

// ------------------------------------------------------------------ demonstrações (Fase 6)
/** Cria as experiências demonstrativas que ainda não existem, sempre como RASCUNHO. */
export async function importDemoExperiencesAction(): Promise<Result<{ created: string[]; skipped: string[] }>> {
  const context = await requireEducationStaff("editExperiences");
  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase.from("educationExperiences").select("slug").in("slug", demoExperiences.map((demo) => demo.slug));
  const present = new Set(((existing ?? []) as Array<{ slug: string }>).map((row) => row.slug));
  const { data: categories } = await supabase.from("educationCategories").select("id,slug");
  const categoryId = (slug: string | null) => ((categories ?? []) as Array<{ id: string; slug: string }>).find((item) => item.slug === slug)?.id ?? null;
  const created: string[] = [];
  const skipped: string[] = [];
  for (const demo of demoExperiences) {
    if (present.has(demo.slug)) {
      skipped.push(demo.slug);
      continue;
    }
    const experience = await supabase
      .from("educationExperiences")
      .insert({ slug: demo.slug, kind: demo.kind, accessLevel: demo.accessLevel, categoryId: categoryId(demo.categorySlug), createdBy: context.userId })
      .select("id")
      .single();
    if (experience.error || !experience.data) return { ok: false, error: `Não foi possível criar ${demo.slug}.` };
    const version = await supabase
      .from("educationExperienceVersions")
      .insert({ experienceId: (experience.data as { id: string }).id, versionNumber: 1, title: demo.title, createdBy: context.userId })
      .select("id")
      .single();
    if (version.error || !version.data) return { ok: false, error: `Não foi possível criar a versão de ${demo.slug}.` };
    const saved = await supabase.rpc("education_save_draft", {
      p_version_id: (version.data as { id: string }).id,
      p_expected_updated_at: null,
      p_metadata: {
        summary: demo.summary,
        learningObjective: demo.learningObjective,
        estimatedMinutes: String(demo.estimatedMinutes),
        isSimulation: demo.isSimulation,
        authorName: "Equipe IL Educação (conteúdo demonstrativo)",
        changeSummary: DEMO_NOTE
      },
      p_blocks: demo.blocks
    });
    if (saved.error) return { ok: false, error: `Não foi possível salvar os blocos de ${demo.slug}.` };
    created.push(demo.slug);
  }
  revalidatePath("/painel/educacao");
  revalidatePath("/painel/educacao/experiencias");
  return { ok: true, created, skipped };
}
