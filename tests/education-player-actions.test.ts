import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "./helpers/fake-supabase";

const state = vi.hoisted(() => ({
  db: null as ReturnType<typeof import("./helpers/fake-supabase").createFakeDb> | null,
  canAccess: true,
  userId: "aluno-a"
}));

vi.mock("@/lib/education/auth", () => ({
  requireEducationStudent: async () => ({ userId: state.userId, profile: { status: "active" } })
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseAdminClient: () => state.db!.client,
  createSupabaseServerClient: async () => ({
    from: state.db!.client.from,
    rpc: vi.fn(async (name: string) => (name === "education_can_access_experience" ? { data: state.canAccess, error: null } : { data: null, error: null }))
  })
}));

import { advanceAction, startExperienceAction, submitBlockResponseAction } from "@/app/actions/education-player";

const PROGRESS = "11111111-1111-4111-8111-111111111111";
const blocks = [
  { id: "b-intro", versionId: "v1", blockKey: "intro", blockType: "richText", schemaVersion: 1, position: 0, props: { body: "Caso fictício." }, navigation: {} },
  {
    id: "b-pergunta",
    versionId: "v1",
    blockKey: "pergunta",
    blockType: "multipleChoice",
    schemaVersion: 1,
    position: 1,
    props: { prompt: "Qual?", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }] },
    navigation: {}
  },
  {
    id: "b-decisao",
    versionId: "v1",
    blockKey: "decisao",
    blockType: "branchingDecision",
    schemaVersion: 1,
    position: 2,
    props: { prompt: "Decida", options: [{ id: "x", label: "X" }, { id: "y", label: "Y" }] },
    navigation: { branches: { x: "caminho-x", y: "caminho-y" } }
  },
  { id: "b-x", versionId: "v1", blockKey: "caminho-x", blockType: "richText", schemaVersion: 1, position: 3, props: { body: "X" }, navigation: { next: null } },
  { id: "b-y", versionId: "v1", blockKey: "caminho-y", blockType: "richText", schemaVersion: 1, position: 4, props: { body: "Y" }, navigation: { next: null } }
];

function seed(progress: Record<string, unknown> = {}) {
  state.db = createFakeDb({
    educationExperiences: [{ id: "exp", slug: "caso-demo", currentVersionId: "v1", archivedAt: null }],
    educationExperienceVersions: [{ id: "v1", editorialStatus: "published", entryBlockKey: null }],
    educationBlocks: blocks,
    educationBlockSecrets: [
      { blockId: "b-pergunta", answerKey: { correctOptionId: "b", feedback: { a: "Reveja." }, explanation: "B é a correta." } },
      { blockId: "b-decisao", answerKey: { feedback: { x: "Comentário X", y: "Comentário Y" }, outcomes: { x: "recommended", y: "notRecommended" } } }
    ],
    educationProgress: [
      {
        id: PROGRESS,
        userId: "aluno-a",
        experienceId: "exp",
        versionId: "v1",
        status: "inProgress",
        currentBlockKey: "pergunta",
        visitedBlockKeys: ["intro", "pergunta"],
        choices: {},
        ...progress
      }
    ],
    educationResponses: []
  });
}

beforeEach(() => {
  state.canAccess = true;
  state.userId = "aluno-a";
  seed();
});

describe("respostas corrigidas no servidor", () => {
  it("corrige com o gabarito do banco e ignora pontuação enviada pelo navegador", async () => {
    const result = await submitBlockResponseAction(PROGRESS, "pergunta", { optionId: "b" });
    expect(result).toMatchObject({ ok: true, evaluation: { isCorrect: true, reveal: { correctOptionId: "b" } } });
    const stored = state.db!.tables.educationResponses[0];
    expect(stored).toMatchObject({ userId: "aluno-a", isCorrect: true, score: 1, attemptNumber: 1, versionId: "v1" });
    const forged = await submitBlockResponseAction(PROGRESS, "pergunta", { optionId: "a", score: 1, isCorrect: true });
    expect(forged).toEqual({ ok: false, error: "Resposta inválida." });
  });

  it("não revela o gabarito no primeiro erro quando há nova tentativa", async () => {
    const first = await submitBlockResponseAction(PROGRESS, "pergunta", { optionId: "a" });
    expect(first).toMatchObject({ ok: true, evaluation: { isCorrect: false, canRetry: true, feedback: "Reveja.", reveal: {} } });
    expect(JSON.stringify(first)).not.toContain("B é a correta");
    const second = await submitBlockResponseAction(PROGRESS, "pergunta", { optionId: "a" });
    expect(second).toMatchObject({ ok: true, evaluation: { attemptNumber: 2, reveal: { correctOptionId: "b" } } });
  });

  it("bloqueia progresso de outro aluno", async () => {
    state.userId = "aluno-b";
    expect(await submitBlockResponseAction(PROGRESS, "pergunta", { optionId: "b" })).toEqual({ ok: false, error: "Progresso não encontrado." });
    expect(await advanceAction(PROGRESS, "pergunta")).toEqual({ ok: false, error: "Progresso não encontrado." });
    expect(state.db!.tables.educationResponses).toHaveLength(0);
  });

  it("não permite responder etapa diferente da atual", async () => {
    expect(await submitBlockResponseAction(PROGRESS, "decisao", { optionId: "x" })).toEqual({ ok: false, error: "Responda a etapa atual." });
  });

  it("acesso revogado no meio da experiência bloqueia novas respostas sem ler gabarito", async () => {
    state.canAccess = false;
    const result = await submitBlockResponseAction(PROGRESS, "pergunta", { optionId: "b" });
    expect(result).toEqual({ ok: false, error: "Seu acesso a esta experiência terminou." });
    expect(state.db!.tables.educationResponses).toHaveLength(0);
  });

  it("decisão é registrada uma única vez e define o caminho", async () => {
    seed({ currentBlockKey: "decisao" });
    const result = await submitBlockResponseAction(PROGRESS, "decisao", { optionId: "y" });
    expect(result).toMatchObject({ ok: true, evaluation: { feedback: "Comentário Y", canRetry: false, reveal: { outcome: "notRecommended" } } });
    expect(await submitBlockResponseAction(PROGRESS, "decisao", { optionId: "x" })).toEqual({ ok: false, error: "Esta etapa já foi respondida." });
    const next = await advanceAction(PROGRESS, "decisao");
    expect(next).toMatchObject({ ok: true, nextBlockKey: "caminho-y", completed: false });
    expect(state.db!.tables.educationProgress[0]).toMatchObject({ currentBlockKey: "caminho-y", choices: { decisao: "y" } });
  });
});

describe("avanço e conclusão", () => {
  it("exige resposta antes de avançar de uma etapa interativa", async () => {
    expect(await advanceAction(PROGRESS, "pergunta")).toEqual({ ok: false, error: "Responda esta etapa antes de continuar." });
  });

  it("não aceita avanço a partir de etapa desatualizada", async () => {
    expect(await advanceAction(PROGRESS, "intro")).toEqual({ ok: false, error: "Etapa desatualizada. Recarregue a página." });
  });

  it("conclui no fim do caminho e calcula a pontuação pela primeira tentativa", async () => {
    await submitBlockResponseAction(PROGRESS, "pergunta", { optionId: "a" });
    await submitBlockResponseAction(PROGRESS, "pergunta", { optionId: "b" });
    expect(await advanceAction(PROGRESS, "pergunta")).toMatchObject({ nextBlockKey: "decisao" });
    await submitBlockResponseAction(PROGRESS, "decisao", { optionId: "x" });
    expect(await advanceAction(PROGRESS, "decisao")).toMatchObject({ nextBlockKey: "caminho-x" });
    const done = await advanceAction(PROGRESS, "caminho-x");
    // primeira tentativa: pergunta 0, decisão 1 → 50%
    expect(done).toEqual({ ok: true, nextBlockKey: null, completed: true, score: 50 });
    expect(state.db!.tables.educationProgress[0]).toMatchObject({ status: "completed", currentBlockKey: null, score: 50 });
    expect(await submitBlockResponseAction(PROGRESS, "caminho-x", {})).toEqual({ ok: false, error: "Progresso não encontrado." });
  });
});

describe("início e retomada", () => {
  it("retoma o progresso em andamento sem criar outro", async () => {
    expect(await startExperienceAction("caso-demo")).toEqual({ ok: true, progressId: PROGRESS, currentBlockKey: "pergunta" });
    expect(state.db!.tables.educationProgress).toHaveLength(1);
  });

  it("cria progresso na versão publicada atual a partir do primeiro bloco", async () => {
    state.db!.tables.educationProgress = [];
    const result = await startExperienceAction("caso-demo");
    expect(result).toMatchObject({ ok: true, currentBlockKey: "intro" });
    expect(state.db!.tables.educationProgress[0]).toMatchObject({ userId: "aluno-a", versionId: "v1", visitedBlockKeys: ["intro"] });
  });

  it("sem acesso não cria progresso", async () => {
    state.canAccess = false;
    state.db!.tables.educationProgress = [];
    expect(await startExperienceAction("caso-demo")).toEqual({ ok: false, error: "Você não tem acesso a esta experiência." });
    expect(state.db!.tables.educationProgress).toHaveLength(0);
  });

  it("não inicia versão que não está publicada", async () => {
    state.db!.tables.educationProgress = [];
    state.db!.tables.educationExperienceVersions[0].editorialStatus = "approved";
    expect(await startExperienceAction("caso-demo")).toMatchObject({ ok: false });
    expect(await startExperienceAction("../painel")).toEqual({ ok: false, error: "Experiência não encontrada." });
  });
});
