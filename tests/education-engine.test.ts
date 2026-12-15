import { describe, expect, it } from "vitest";
import { evaluateBlock, getBlockDefinition, listBlockTypes, toClientBlock, type StoredBlock } from "../lib/education/engine/blocks";
import { finalScore, resolveNext, successors, validateExperience } from "../lib/education/engine/graph";

let position = 0;
const block = (blockKey: string, blockType: string, props: unknown, navigation: unknown = {}): StoredBlock => ({
  blockKey,
  blockType,
  schemaVersion: 1,
  position: position++,
  props,
  navigation
});
const text = (key: string, navigation: unknown = {}) => block(key, "richText", { body: `Texto ${key}` }, navigation);
const choice = (key: string) =>
  block(key, "multipleChoice", { prompt: "Pergunta?", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }] });
const decision = (key: string, branches: Record<string, string | null>) =>
  block(key, "branchingDecision", { prompt: "Decida", options: [{ id: "x", label: "X" }, { id: "y", label: "Y" }] }, { branches });
const decisionSecret = { feedback: { x: "Comentário X", y: "Comentário Y" }, outcomes: { x: "recommended", y: "notRecommended" } };

describe("registro de blocos", () => {
  it("registra os tipos prioritários com versão", () => {
    const types = listBlockTypes().map((item) => item.type);
    for (const type of ["richText", "image", "progressiveReveal", "comparisonSlider", "hotspotImage", "timeline", "multipleChoice", "multipleResponse", "ordering", "matching", "branchingDecision", "references", "summary"]) {
      expect(types).toContain(type);
    }
    expect(getBlockDefinition("richText", 99)).toBeNull();
    expect(getBlockDefinition("script")).toBeNull();
  });

  it("não aceita URLs arbitrárias nem campos extras", () => {
    const image = getBlockDefinition("image")!;
    expect(image.propsSchema.safeParse({ image: { src: "https://outro.site/x.png", alt: "x" } }).success).toBe(false);
    expect(image.propsSchema.safeParse({ image: { src: "/educacao/demo/a.svg", alt: "x" } }).success).toBe(true);
    expect(image.propsSchema.safeParse({ image: { src: "/educacao/demo/a.svg", alt: "x" }, onClick: "alert(1)" }).success).toBe(false);
    const refs = getBlockDefinition("references")!;
    expect(refs.propsSchema.safeParse({ items: [{ id: "r1", citation: "Fonte", url: "javascript:alert(1)" }] }).success).toBe(false);
    const hotspot = getBlockDefinition("hotspotImage")!;
    expect(hotspot.propsSchema.safeParse({ image: { src: "/educacao/a.png", alt: "x" }, hotspots: [{ id: "h", x: 1.2, y: 0.5, label: "L", description: "D" }] }).success).toBe(false);
  });

  it("bloco enviado ao navegador não contém navegação nem gabarito", () => {
    const client = toClientBlock(decision("d1", { x: "fim" }));
    expect(client).toMatchObject({ blockKey: "d1", interactive: true });
    expect(JSON.stringify(client)).not.toMatch(/branches|feedback|outcome|correct/);
    expect(toClientBlock(block("x", "richText", { body: "" }))).toBeNull();
  });
});

describe("correção no servidor", () => {
  it("múltipla escolha com feedback por alternativa", () => {
    const secret = { correctOptionId: "b", feedback: { a: "Reveja o conceito." }, explanation: "Porque B." };
    const wrong = evaluateBlock(choice("q"), secret, { optionId: "a" });
    expect(wrong).toMatchObject({ ok: true, evaluation: { isCorrect: false, score: 0, feedback: "Reveja o conceito." } });
    expect(evaluateBlock(choice("q"), secret, { optionId: "b" })).toMatchObject({ ok: true, evaluation: { isCorrect: true, score: 1 } });
  });

  it("rejeita respostas fora das alternativas, malformadas ou em blocos não interativos", () => {
    const secret = { correctOptionId: "b" };
    expect(evaluateBlock(choice("q"), secret, { optionId: "z" })).toEqual({ ok: false, error: "Resposta com alternativa desconhecida." });
    expect(evaluateBlock(choice("q"), secret, { optionId: "a", score: 1 }).ok).toBe(false);
    expect(evaluateBlock(text("t"), {}, { optionId: "a" }).ok).toBe(false);
    expect(evaluateBlock(choice("q"), null, { optionId: "a" }).ok).toBe(false);
  });

  it("múltiplas respostas penaliza marcações erradas", () => {
    const b = block("m", "multipleResponse", { prompt: "?", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }] });
    const secret = { correctOptionIds: ["a", "b"] };
    expect(evaluateBlock(b, secret, { optionIds: ["a", "b"] })).toMatchObject({ evaluation: { isCorrect: true, score: 1 } });
    expect(evaluateBlock(b, secret, { optionIds: ["a", "c"] })).toMatchObject({ evaluation: { isCorrect: false, score: 0 } });
    expect(evaluateBlock(b, secret, { optionIds: ["a", "a"] }).ok).toBe(false);
  });

  it("ordenação e associação com pontuação parcial", () => {
    const order = block("o", "ordering", { prompt: "Ordene", items: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }] });
    expect(evaluateBlock(order, { correctOrder: ["a", "b", "c"] }, { order: ["a", "c", "b"] })).toMatchObject({ evaluation: { isCorrect: false, score: 1 / 3 } });
    expect(evaluateBlock(order, { correctOrder: ["a", "b", "c"] }, { order: ["a", "b"] }).ok).toBe(false);
    const match = block("p", "matching", { prompt: "Associe", left: [{ id: "l1", label: "1" }, { id: "l2", label: "2" }], right: [{ id: "r1", label: "I" }, { id: "r2", label: "II" }] });
    expect(evaluateBlock(match, { pairs: { l1: "r1", l2: "r2" } }, { pairs: { l1: "r1", l2: "r1" } })).toMatchObject({ evaluation: { score: 0.5 } });
    expect(evaluateBlock(match, { pairs: { l1: "r1", l2: "r2" } }, { pairs: { l9: "r1" } }).ok).toBe(false);
  });

  it("decisão devolve comentário, classificação e escolha para ramificar", () => {
    expect(evaluateBlock(decision("d", {}), decisionSecret, { optionId: "y" })).toMatchObject({
      ok: true,
      evaluation: { isCorrect: false, score: 0, feedback: "Comentário Y", choice: "y" }
    });
  });
});

describe("navegação e validação do grafo", () => {
  it("experiência linear válida", () => {
    const blocks = [text("a"), choice("b"), block("r", "references", { items: [{ id: "r1", citation: "Fonte demonstrativa" }] })];
    const result = validateExperience({ blocks, secrets: { b: { correctOptionId: "a" } } });
    expect(result).toMatchObject({ valid: true, errors: [] });
    expect(resolveNext(blocks[0], blocks)).toBe("b");
    expect(resolveNext(blocks[2], blocks)).toBeNull();
  });

  it("ramificação leva a caminhos diferentes", () => {
    const blocks = [decision("d", { x: "caminho-x", y: "caminho-y" }), text("caminho-x", { next: "fim" }), text("caminho-y", { next: "fim" }), text("fim")];
    expect(validateExperience({ blocks, secrets: { d: decisionSecret } }).valid).toBe(true);
    expect(resolveNext(blocks[0], blocks, "y")).toBe("caminho-y");
    expect(successors(blocks[0], blocks).sort()).toEqual(["caminho-x", "caminho-y"]);
  });

  it("detecta referência inválida e ramificação para alternativa inexistente", () => {
    const invalid = validateExperience({ blocks: [text("a", { next: "nao-existe" })], secrets: {} });
    expect(invalid.errors.map((item) => item.code)).toContain("invalidReference");
    const badBranch = validateExperience({ blocks: [decision("d", { z: null })], secrets: { d: decisionSecret } });
    expect(badBranch.errors.map((item) => item.code)).toContain("invalidBranch");
    const textBranch = validateExperience({ blocks: [text("a", { branches: { x: null } })], secrets: {} });
    expect(textBranch.errors.map((item) => item.code)).toContain("branchNotAllowed");
  });

  it("detecta etapas inacessíveis", () => {
    const result = validateExperience({ blocks: [text("a", { next: null }), text("orfa")], secrets: {} });
    expect(result.errors).toContainEqual(expect.objectContaining({ code: "unreachable", blockKey: "orfa" }));
  });

  it("detecta ciclo não intencional e aceita retorno marcado", () => {
    const loop = [decision("d", { x: "volta", y: null }), text("volta", { next: "d" })];
    const result = validateExperience({ blocks: loop, secrets: { d: decisionSecret } });
    expect(result.errors.map((item) => item.code)).toContain("cycle");
    const allowed = [decision("d", { x: "volta", y: null }), text("volta", { next: "d", allowLoop: true })];
    expect(validateExperience({ blocks: allowed, secrets: { d: decisionSecret } }).errors).toEqual([]);
  });

  it("detecta caminho sem saída", () => {
    const blocks = [text("a", { next: "b", allowLoop: true }), text("b", { next: "a", allowLoop: true })];
    expect(validateExperience({ blocks, secrets: {} }).errors.map((item) => item.code)).toContain("noExit");
  });

  it("exige gabarito coerente e comentário para cada decisão", () => {
    const missingSecret = validateExperience({ blocks: [choice("q")], secrets: {} });
    expect(missingSecret.errors.map((item) => item.code)).toContain("invalidSecret");
    const wrongId = validateExperience({ blocks: [choice("q")], secrets: { q: { correctOptionId: "z" } } });
    expect(wrongId.errors.map((item) => item.code)).toContain("inconsistent");
    const noComment = validateExperience({ blocks: [decision("d", {})], secrets: { d: { feedback: { x: "só X" } } } });
    expect(noComment.errors.some((item) => item.message.includes('"y"'))).toBe(true);
  });

  it("avisa quando faltam referências ou interação", () => {
    const result = validateExperience({ blocks: [text("a")], secrets: {} });
    expect(result.valid).toBe(true);
    expect(result.warnings.map((item) => item.code)).toEqual(["noReferences", "noInteraction"]);
  });

  it("pontuação final usa apenas a primeira tentativa", () => {
    expect(finalScore([
      { blockKey: "a", score: 0, attemptNumber: 1 },
      { blockKey: "a", score: 1, attemptNumber: 2 },
      { blockKey: "b", score: 1, attemptNumber: 1 },
      { blockKey: "c", score: null, attemptNumber: 1 }
    ])).toBe(50);
    expect(finalScore([])).toBeNull();
  });
});
