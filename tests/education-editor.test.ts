// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBlockDefinition, listBlockTypes, type StoredBlock } from "../lib/education/engine/blocks";
import { validateExperience } from "../lib/education/engine/graph";
import { blockEditorSpecs, getEditorSpec, nextBlockKey, nextItemId, type FieldSpec } from "../lib/education/editor/spec";
import { experienceTemplates } from "../lib/education/editor/templates";
import { safeEducationRedirect } from "../lib/education/schemas";

const mocks = vi.hoisted(() => ({
  requireEducationStaff: vi.fn(),
  canPublishDirectly: vi.fn(async () => false),
  rpc: vi.fn(),
  from: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  loadVersionContent: vi.fn()
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`REDIRECT:${path}`); } }));
vi.mock("@/lib/education/auth", () => ({ requireEducationStaff: mocks.requireEducationStaff, canPublishDirectly: mocks.canPublishDirectly }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ rpc: mocks.rpc, from: mocks.from, storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) } })
}));
vi.mock("@/lib/education/editor/data", async (original) => ({
  ...(await original<typeof import("../lib/education/editor/data")>()),
  loadVersionContent: mocks.loadVersionContent
}));

import { saveDraftAction, transitionVersionAction, uploadMediaAction } from "@/app/actions/education-editor";

const imageKeys = (fields: FieldSpec[]): boolean => fields.some((field) => field.kind === "image" ? !field.optional : field.kind === "list" && imageKeys(field.fields));

describe("especificação do editor", () => {
  it("todo tipo registrado no motor tem formulário no editor e vice-versa", () => {
    expect(blockEditorSpecs.map((spec) => spec.type).sort()).toEqual(listBlockTypes().map((item) => item.type).sort());
  });

  it("padrões de cada bloco são válidos (exceto imagens a escolher)", () => {
    for (const spec of blockEditorSpecs) {
      const definition = getBlockDefinition(spec.type)!;
      const { props, answerKey } = spec.defaults();
      const result = validateExperience({ blocks: [{ blockKey: "b", blockType: spec.type, schemaVersion: 1, position: 0, props, navigation: {} }], secrets: { b: answerKey } });
      if (imageKeys(spec.props)) expect(result.errors.every((issue) => issue.code === "invalidProps")).toBe(true);
      else expect(result.errors, spec.type).toEqual([]);
      expect(Boolean(definition.secretSchema)).toBe(Boolean(spec.secret));
    }
  });

  it("gera identificadores únicos e válidos", () => {
    expect(nextBlockKey("multipleChoice", ["multiple-choice-1"])).toBe("multiple-choice-2");
    expect(nextBlockKey("richText", [])).toMatch(/^[a-z0-9][a-z0-9_-]{0,63}$/);
    expect(nextItemId("alt", [{ id: "alt-1" }, { id: "alt-3" }])).toBe("alt-4");
    expect(getEditorSpec("script")).toBeNull();
  });
});

describe("modelos iniciais", () => {
  it("há os oito modelos pedidos, só com tipos registrados e chaves válidas", () => {
    expect(experienceTemplates.map((template) => template.name)).toEqual([
      "Caso simulado", "Experiência de anatomia", "Laboratório de produtos", "Desafio visual", "Aula interativa", "Workshop comentado", "Comparação de tecnologias", "Linha do tempo educacional"
    ]);
    for (const template of experienceTemplates) {
      const keys = template.blocks.map((block) => block.blockKey);
      expect(new Set(keys).size).toBe(keys.length);
      for (const block of template.blocks) expect(getBlockDefinition(block.blockType), block.blockType).not.toBeNull();
    }
  });

  it("estrutura navegável sem ciclos; pendências só de imagens a escolher", () => {
    for (const template of experienceTemplates) {
      const blocks: StoredBlock[] = template.blocks.map((block, position) => ({ ...block, schemaVersion: 1, position, navigation: block.navigation ?? {} }));
      const result = validateExperience({ blocks, secrets: Object.fromEntries(template.blocks.filter((block) => block.answerKey).map((block) => [block.blockKey, block.answerKey])) });
      expect(result.errors.filter((issue) => issue.code !== "invalidProps"), template.id).toEqual([]);
      for (const issue of result.errors) expect(issue.message, template.id).toMatch(/image|before|after/);
    }
  });

  it("não traz estudos, referências ou alegações inventadas — apenas marcadores", () => {
    const text = JSON.stringify(experienceTemplates);
    for (const block of experienceTemplates.flatMap((template) => template.blocks).filter((item) => item.blockType === "references")) {
      expect(JSON.stringify(block.props)).toContain("[Substituir");
    }
    expect(text).not.toMatch(/https?:\/\//);
    expect(text).not.toMatch(/\b(comprovad|garantid|eficácia de \d|estudo de)/i);
  });

  it("caso simulado demonstra ramificação", () => {
    const decision = experienceTemplates[0].blocks.find((block) => block.blockType === "branchingDecision")!;
    expect(decision.navigation).toEqual({ branches: { "alt-1": "caminho-a", "alt-2": "caminho-b" } });
  });
});

describe("ações do editor", () => {
  const version = { id: "00000000-0000-4000-8000-000000000001", experienceId: "e", editorialStatus: "draft", createdBy: "autor", entryBlockKey: null };
  const meta = { title: "Título", summary: "", learningObjective: "", difficulty: "introductory" as const, estimatedMinutes: null, authorName: "", authorInstructorId: "", coverMediaId: "", isSimulation: false, entryBlockKey: "", changeSummary: "" };
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireEducationStaff.mockResolvedValue({ userId: "autor", staffRoles: ["educationEditor"], email: null });
    mocks.rpc.mockResolvedValue({ data: "2026-12-15T12:00:00.123456+00:00", error: null });
  });

  it("salvamento recusa tipo desconhecido e chaves repetidas sem chamar o banco", async () => {
    const base = { versionId: version.id, expectedUpdatedAt: "2026-12-15T12:00:00+00:00", metadata: meta };
    expect(await saveDraftAction({ ...base, blocks: [{ blockKey: "x", blockType: "script", schemaVersion: 1, props: {}, navigation: {}, answerKey: null }] })).toMatchObject({ ok: false });
    const dup = { blockKey: "x", blockType: "richText", schemaVersion: 1, props: { body: "a" }, navigation: {}, answerKey: null };
    expect(await saveDraftAction({ ...base, blocks: [dup, dup] })).toEqual({ ok: false, error: "Há blocos com o mesmo identificador." });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.requireEducationStaff).toHaveBeenCalledWith("editExperiences");
  });

  it("salva pela função atômica e descarta gabarito em bloco que não o usa", async () => {
    const result = await saveDraftAction({
      versionId: version.id,
      expectedUpdatedAt: "2026-12-15T12:00:00+00:00",
      metadata: meta,
      blocks: [{ blockKey: "t", blockType: "richText", schemaVersion: 1, props: { body: "a" }, navigation: {}, answerKey: { correct: "x" } }]
    });
    expect(result).toMatchObject({ ok: true, updatedAt: "2026-12-15T12:00:00.123456+00:00" });
    const [name, args] = mocks.rpc.mock.calls[0];
    expect(name).toBe("education_save_draft");
    expect(args.p_blocks[0]).not.toHaveProperty("answerKey");
  });

  it("edição simultânea vira mensagem clara", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "40001", message: "x" } });
    const result = await saveDraftAction({ versionId: version.id, expectedUpdatedAt: "2026-12-15T12:00:00+00:00", metadata: meta, blocks: [] });
    expect(result).toEqual({ ok: false, error: "Outra pessoa salvou esta versão. Recarregue a página antes de continuar." });
  });

  it("não envia para revisão conteúdo com erros estruturais", async () => {
    mocks.loadVersionContent.mockResolvedValue({ version, blocks: [{ id: "1", blockKey: "q", blockType: "multipleChoice", schemaVersion: 1, position: 0, props: { prompt: "?", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }] }, navigation: {}, answerKey: null }] });
    const result = await transitionVersionAction({ versionId: version.id, to: "inReview" });
    expect(result).toMatchObject({ ok: false, issues: expect.arrayContaining([expect.objectContaining({ blockKey: "q" })]) });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("autor não aprova a própria versão e revisor não publica", async () => {
    mocks.loadVersionContent.mockResolvedValue({ version: { ...version, editorialStatus: "inReview" }, blocks: [] });
    mocks.requireEducationStaff.mockResolvedValue({ userId: "autor", staffRoles: ["educationAdmin"], email: null });
    expect(await transitionVersionAction({ versionId: version.id, to: "approved" })).toEqual({ ok: false, error: "O autor não pode revisar a própria versão." });
    mocks.loadVersionContent.mockResolvedValue({ version: { ...version, editorialStatus: "approved" }, blocks: [] });
    mocks.requireEducationStaff.mockResolvedValue({ userId: "revisor", staffRoles: ["technicalReviewer"], email: null });
    expect(await transitionVersionAction({ versionId: version.id, to: "published" })).toEqual({ ok: false, error: "Sem permissão para esta etapa." });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("publica rascunho direto só com a permissão do banco, e nunca com erros", async () => {
    const valid = [{ id: "1", blockKey: "t", blockType: "richText", schemaVersion: 1, position: 0, props: { body: "Texto" }, navigation: {}, answerKey: null }];
    mocks.requireEducationStaff.mockResolvedValue({ userId: "autor", staffRoles: ["educationAdmin"], email: null });
    mocks.loadVersionContent.mockResolvedValue({ version, blocks: valid });
    expect(await transitionVersionAction({ versionId: version.id, to: "published" })).toMatchObject({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.canPublishDirectly.mockResolvedValueOnce(true);
    expect(await transitionVersionAction({ versionId: version.id, to: "published" })).toEqual({ ok: true, status: "published" });
    mocks.rpc.mockClear();
    mocks.canPublishDirectly.mockResolvedValueOnce(true);
    mocks.loadVersionContent.mockResolvedValue({ version, blocks: [] });
    expect(await transitionVersionAction({ versionId: version.id, to: "published" })).toMatchObject({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("revisor aprova conteúdo válido de outro autor pela função do banco", async () => {
    mocks.loadVersionContent.mockResolvedValue({ version: { ...version, editorialStatus: "inReview" }, blocks: [{ id: "1", blockKey: "t", blockType: "richText", schemaVersion: 1, position: 0, props: { body: "Texto" }, navigation: {}, answerKey: null }] });
    mocks.requireEducationStaff.mockResolvedValue({ userId: "revisor", staffRoles: ["technicalReviewer"], email: null });
    expect(await transitionVersionAction({ versionId: version.id, to: "approved", note: "Conferido" })).toEqual({ ok: true, status: "approved" });
    expect(mocks.rpc).toHaveBeenCalledWith("education_transition_version", { p_version_id: version.id, p_to: "approved", p_note: "Conferido" });
  });
});

describe("envio de mídias", () => {
  const form = (file: File, extra: Record<string, string> = {}) => {
    const data = new FormData();
    data.set("file", file);
    data.set("destination", "protegida");
    data.set("altText", "Diagrama demonstrativo");
    data.set("license", "Produção própria");
    for (const [key, value] of Object.entries(extra)) data.set(key, value);
    return data;
  };
  const png = () => {
    const bytes = Buffer.alloc(32);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes);
    bytes.writeUInt32BE(800, 16);
    bytes.writeUInt32BE(600, 20);
    return new File([bytes], "a.png", { type: "image/png" });
  };
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireEducationStaff.mockResolvedValue({ userId: "editor", staffRoles: ["educationEditor"], email: null });
    mocks.upload.mockResolvedValue({ error: null });
    const chain = { insert: vi.fn(), select: vi.fn(), single: vi.fn().mockResolvedValue({ data: { id: "m1" }, error: null }) };
    chain.insert.mockReturnValue(chain);
    chain.select.mockReturnValue(chain);
    mocks.from.mockReturnValue(chain);
  });

  it("aceita imagem válida e registra licença e dimensões", async () => {
    expect(await uploadMediaAction(null, form(png()))).toEqual({ ok: true, mediaId: "m1" });
    expect(mocks.requireEducationStaff).toHaveBeenCalledWith("manageMedia");
    const inserted = mocks.from.mock.results[0].value.insert.mock.calls[0][0];
    expect(inserted).toMatchObject({ bucket: "education-protected", width: 800, height: 600, license: "Produção própria", createdBy: "editor" });
  });

  it("recusa SVG, arquivo disfarçado e falta de licença", async () => {
    expect(await uploadMediaAction(null, form(new File(["<svg onload=alert(1)>"], "a.svg", { type: "image/svg+xml" })))).toMatchObject({ ok: false });
    expect(await uploadMediaAction(null, form(new File(["não é png"], "a.png", { type: "image/png" })))).toEqual({ ok: false, error: "O arquivo não é uma imagem válida." });
    expect(await uploadMediaAction(null, form(png(), { license: "" }))).toMatchObject({ ok: false });
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});

describe("redirecionamento após login", () => {
  it("permite voltar ao painel educacional, mas não ao restante do painel", () => {
    expect(safeEducationRedirect("/painel/educacao/revisoes")).toBe("/painel/educacao/revisoes");
    expect(safeEducationRedirect("/painel/educacaox")).toBe("/educacao/inicio");
    expect(safeEducationRedirect("/painel/inscricoes")).toBe("/educacao/inicio");
    expect(safeEducationRedirect("/educacaomalicioso")).toBe("/educacao/inicio");
  });
});
