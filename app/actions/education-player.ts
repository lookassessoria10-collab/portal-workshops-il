"use server";

// Ações do player. Regras:
//  * identidade pela sessão validada (requireEducationStudent → auth.getUser);
//  * acesso conferido no banco com o cliente do usuário (education_can_access_experience),
//    inclusive a cada resposta (revogação vale no meio da experiência);
//  * gabarito lido e corrigido SOMENTE aqui, com o cliente service_role;
//  * progresso preso à versão em que o aluno começou;
//  * o aluno só responde/avança a partir do bloco em que está (sem pular etapas).
import { requireEducationStudent } from "@/lib/education/auth";
import { evaluateBlock, getBlockDefinition, type Evaluation, type StoredBlock } from "@/lib/education/engine/blocks";
import { entryKey, finalScore, resolveNext } from "@/lib/education/engine/graph";
import { BLOCK_COLUMNS } from "@/lib/education/engine/player-data";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY = /^[a-z0-9][a-z0-9_-]{0,63}$/;

type ProgressRow = {
  id: string;
  userId: string;
  experienceId: string;
  versionId: string;
  status: string;
  currentBlockKey: string | null;
  visitedBlockKeys: string[];
  choices: Record<string, string>;
};

async function canAccess(experienceId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("education_can_access_experience", { p_experience_id: experienceId });
  return !error && data === true;
}

async function loadOwnProgress(progressId: string, userId: string) {
  if (!UUID.test(progressId)) return null;
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("educationProgress")
    .select("id,userId,experienceId,versionId,status,currentBlockKey,visitedBlockKeys,choices")
    .eq("id", progressId)
    .eq("userId", userId)
    .maybeSingle();
  const progress = data as ProgressRow | null;
  return progress && progress.status === "inProgress" ? progress : null;
}

async function loadVersionBlocks(versionId: string) {
  const admin = createSupabaseAdminClient();
  const { data } = await admin.from("educationBlocks").select(BLOCK_COLUMNS).eq("versionId", versionId).order("position");
  return (data ?? []) as Array<StoredBlock & { id: string }>;
}

export async function startExperienceAction(slug: string): Promise<{ ok: true; progressId: string; currentBlockKey: string } | Fail> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return fail("Experiência não encontrada.");
  const context = await requireEducationStudent();
  const supabase = await createSupabaseServerClient();
  const { data: experience } = await supabase
    .from("educationExperiences")
    .select("id,currentVersionId,archivedAt")
    .eq("slug", slug)
    .maybeSingle();
  const row = experience as { id: string; currentVersionId: string | null; archivedAt: string | null } | null;
  if (!row) return fail("Experiência não encontrada.");
  if (!(await canAccess(row.id))) return fail("Você não tem acesso a esta experiência.");

  const admin = createSupabaseAdminClient();
  const existing = await admin
    .from("educationProgress")
    .select("id,currentBlockKey")
    .eq("userId", context.userId)
    .eq("experienceId", row.id)
    .eq("status", "inProgress")
    .maybeSingle();
  if (existing.data) {
    const found = existing.data as { id: string; currentBlockKey: string };
    return { ok: true, progressId: found.id, currentBlockKey: found.currentBlockKey };
  }
  if (!row.currentVersionId || row.archivedAt) return fail("Esta experiência não está disponível para novos inícios.");

  const { data: version } = await admin
    .from("educationExperienceVersions")
    .select("id,editorialStatus,entryBlockKey")
    .eq("id", row.currentVersionId)
    .maybeSingle();
  const current = version as { id: string; editorialStatus: string; entryBlockKey: string | null } | null;
  if (!current || current.editorialStatus !== "published") return fail("Esta experiência não está publicada.");
  const blocks = await loadVersionBlocks(current.id);
  const first = entryKey(blocks, current.entryBlockKey);
  if (!first) return fail("Experiência sem conteúdo.");

  const inserted = await admin
    .from("educationProgress")
    .insert({ userId: context.userId, experienceId: row.id, versionId: current.id, currentBlockKey: first, visitedBlockKeys: [first] })
    .select("id,currentBlockKey")
    .single();
  if (inserted.error || !inserted.data) {
    // Corrida entre duas abas: o índice único devolve erro; reaproveita o progresso criado.
    const again = await admin
      .from("educationProgress")
      .select("id,currentBlockKey")
      .eq("userId", context.userId)
      .eq("experienceId", row.id)
      .eq("status", "inProgress")
      .maybeSingle();
    if (!again.data) return fail("Não foi possível iniciar. Tente novamente.");
    const found = again.data as { id: string; currentBlockKey: string };
    return { ok: true, progressId: found.id, currentBlockKey: found.currentBlockKey };
  }
  const created = inserted.data as { id: string; currentBlockKey: string };
  return { ok: true, progressId: created.id, currentBlockKey: created.currentBlockKey };
}

export type PublicEvaluation = Pick<Evaluation, "isCorrect" | "feedback" | "reveal"> & { attemptNumber: number; canRetry: boolean };

export async function submitBlockResponseAction(
  progressId: string,
  blockKey: string,
  response: unknown
): Promise<{ ok: true; evaluation: PublicEvaluation } | Fail> {
  if (!KEY.test(blockKey)) return fail("Etapa inválida.");
  if (JSON.stringify(response ?? null).length > 4000) return fail("Resposta muito longa.");
  const context = await requireEducationStudent();
  const progress = await loadOwnProgress(progressId, context.userId);
  if (!progress) return fail("Progresso não encontrado.");
  if (progress.currentBlockKey !== blockKey) return fail("Responda a etapa atual.");
  if (!(await canAccess(progress.experienceId))) return fail("Seu acesso a esta experiência terminou.");

  const admin = createSupabaseAdminClient();
  const { data: blockRow } = await admin
    .from("educationBlocks")
    .select(BLOCK_COLUMNS)
    .eq("versionId", progress.versionId)
    .eq("blockKey", blockKey)
    .maybeSingle();
  const block = blockRow as (StoredBlock & { id: string }) | null;
  if (!block) return fail("Etapa não encontrada.");
  const definition = getBlockDefinition(block.blockType, block.schemaVersion);
  if (!definition?.interactive) return fail("Esta etapa não recebe respostas.");

  const { count } = await admin
    .from("educationResponses")
    .select("id", { count: "exact", head: true })
    .eq("progressId", progress.id)
    .eq("blockKey", blockKey);
  const previous = count ?? 0;
  const parsedProps = definition.propsSchema.safeParse(block.props);
  const allowRetry = block.blockType !== "branchingDecision" && (parsedProps.success ? (parsedProps.data as { allowRetry?: boolean }).allowRetry !== false : false);
  if (previous > 0 && !allowRetry) return fail("Esta etapa já foi respondida.");
  if (previous >= 10) return fail("Limite de tentativas atingido nesta etapa.");

  const { data: secretRow } = await admin.from("educationBlockSecrets").select("answerKey").eq("blockId", block.id).maybeSingle();
  const result = evaluateBlock(block, (secretRow as { answerKey: unknown } | null)?.answerKey, response);
  if (!result.ok) return fail(result.error);

  const attemptNumber = previous + 1;
  const insert = await admin.from("educationResponses").insert({
    userId: context.userId,
    progressId: progress.id,
    versionId: progress.versionId,
    blockKey,
    response,
    isCorrect: result.evaluation.isCorrect,
    score: result.evaluation.score,
    attemptNumber
  });
  if (insert.error) return fail("Não foi possível registrar a resposta.");
  await admin
    .from("educationProgress")
    .update({
      lastActivityAt: new Date().toISOString(),
      ...(result.evaluation.choice ? { choices: { ...progress.choices, [blockKey]: result.evaluation.choice } } : {})
    })
    .eq("id", progress.id)
    .eq("userId", context.userId);

  const { isCorrect, feedback, reveal } = result.evaluation;
  const canRetry = allowRetry && isCorrect === false && attemptNumber < 10;
  // Gabarito só é revelado com acerto, sem nova tentativa ou a partir do 2º erro.
  const showAnswer = !canRetry || attemptNumber >= 2;
  return { ok: true, evaluation: { isCorrect, feedback, reveal: showAnswer ? reveal : {}, attemptNumber, canRetry } };
}

export async function advanceAction(
  progressId: string,
  fromBlockKey: string
): Promise<{ ok: true; nextBlockKey: string | null; completed: boolean; score: number | null } | Fail> {
  if (!KEY.test(fromBlockKey)) return fail("Etapa inválida.");
  const context = await requireEducationStudent();
  const progress = await loadOwnProgress(progressId, context.userId);
  if (!progress) return fail("Progresso não encontrado.");
  if (progress.currentBlockKey !== fromBlockKey) return fail("Etapa desatualizada. Recarregue a página.");
  if (!(await canAccess(progress.experienceId))) return fail("Seu acesso a esta experiência terminou.");

  const blocks = await loadVersionBlocks(progress.versionId);
  const block = blocks.find((item) => item.blockKey === fromBlockKey);
  if (!block) return fail("Etapa não encontrada.");
  const admin = createSupabaseAdminClient();
  if (getBlockDefinition(block.blockType, block.schemaVersion)?.interactive) {
    const { count } = await admin
      .from("educationResponses")
      .select("id", { count: "exact", head: true })
      .eq("progressId", progress.id)
      .eq("blockKey", fromBlockKey);
    if (!count) return fail("Responda esta etapa antes de continuar.");
  }
  // Escolha relida do banco (não do navegador).
  const { data: fresh } = await admin.from("educationProgress").select("choices").eq("id", progress.id).single();
  const choices = ((fresh as { choices: Record<string, string> } | null)?.choices ?? progress.choices) as Record<string, string>;
  const next = resolveNext(block, blocks, choices[fromBlockKey]);
  const now = new Date().toISOString();

  if (next === null) {
    const { data: responses } = await admin.from("educationResponses").select("blockKey,score,attemptNumber").eq("progressId", progress.id);
    const score = finalScore(((responses ?? []) as Array<{ blockKey: string; score: number | string | null; attemptNumber: number }>).map((item) => ({
      ...item,
      score: item.score === null ? null : Number(item.score)
    })));
    await admin
      .from("educationProgress")
      .update({ status: "completed", completedAt: now, lastActivityAt: now, currentBlockKey: null, score })
      .eq("id", progress.id)
      .eq("userId", context.userId);
    return { ok: true, nextBlockKey: null, completed: true, score };
  }
  if (!blocks.some((item) => item.blockKey === next)) return fail("Destino inválido nesta experiência.");
  const visited = progress.visitedBlockKeys.includes(next) ? progress.visitedBlockKeys : [...progress.visitedBlockKeys, next];
  await admin
    .from("educationProgress")
    .update({ currentBlockKey: next, visitedBlockKeys: visited, lastActivityAt: now })
    .eq("id", progress.id)
    .eq("userId", context.userId);
  return { ok: true, nextBlockKey: next, completed: false, score: null };
}
