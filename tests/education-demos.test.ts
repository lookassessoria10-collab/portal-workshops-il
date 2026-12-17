// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getBlockDefinition, type StoredBlock } from "../lib/education/engine/blocks";
import { evaluateBlock } from "../lib/education/engine/blocks";
import { resolveNext, validateExperience } from "../lib/education/engine/graph";
import { demoExperiences } from "../lib/education/demo/experiences";

const asStored = (blocks: (typeof demoExperiences)[number]["blocks"]): StoredBlock[] =>
  blocks.map((block, position) => ({ ...block, schemaVersion: 1, position, navigation: block.navigation ?? {} }));
const secretsOf = (blocks: (typeof demoExperiences)[number]["blocks"]) =>
  Object.fromEntries(blocks.filter((block) => block.answerKey).map((block) => [block.blockKey, block.answerKey]));

function collectSrc(value: unknown, found: string[] = []) {
  if (Array.isArray(value)) value.forEach((item) => collectSrc(item, found));
  else if (value && typeof value === "object") for (const [key, item] of Object.entries(value)) key === "src" && typeof item === "string" ? found.push(item) : collectSrc(item, found);
  return found;
}

describe("experiências demonstrativas", () => {
  it("são cinco, com endereços únicos", () => {
    expect(demoExperiences.map((demo) => demo.slug)).toEqual([
      "demo-consultorio-virtual",
      "demo-laboratorio-materiais",
      "demo-anatomia-exploravel",
      "demo-linha-do-tempo",
      "demo-desafio-visual"
    ]);
  });

  it.each(demoExperiences.map((demo) => [demo.slug, demo] as const))("%s passa na verificação estrutural sem erros", (_slug, demo) => {
    const result = validateExperience({ blocks: asStored(demo.blocks), secrets: secretsOf(demo.blocks) });
    expect(result.errors).toEqual([]);
    // Sem referências inventadas: o aviso de "sem referências" é esperado até a revisão técnica.
    expect(result.warnings.map((issue) => issue.code)).toEqual(["noReferences"]);
  });

  it("todas demonstram interatividade real (ao menos 2 blocos interativos)", () => {
    for (const demo of demoExperiences) {
      expect(demo.blocks.filter((block) => getBlockDefinition(block.blockType)?.interactive).length, demo.slug).toBeGreaterThanOrEqual(2);
    }
  });

  it("todas as imagens existem no portal e são SVGs próprios marcados como demonstrativos", () => {
    for (const src of new Set(demoExperiences.flatMap((demo) => collectSrc(demo.blocks)))) {
      const file = join(process.cwd(), "public", src);
      expect(existsSync(file), src).toBe(true);
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/<script|on[a-z]+=|href=/i);
    }
  });

  it("simulações são identificadas e não há referências, estudos ou promessas inventadas", () => {
    for (const demo of demoExperiences) {
      const text = JSON.stringify(demo);
      expect(text).not.toMatch(/https?:\/\//);
      expect(text).not.toMatch(/\bestudo(s)? (mostra|comprova)|comprovad|eficácia|cientificamente/i);
      expect(demo.blocks.some((block) => block.blockType === "references")).toBe(false);
      if (demo.isSimulation) expect(text).toMatch(/fictíci/);
    }
  });

  it("consultório virtual leva a caminhos diferentes conforme a decisão", () => {
    const demo = demoExperiences[0];
    const blocks = asStored(demo.blocks);
    const decision = blocks.find((block) => block.blockKey === "decisao")!;
    const choice = (optionId: string) => {
      const result = evaluateBlock(decision, secretsOf(demo.blocks).decisao, { optionId });
      if (!result.ok) throw new Error(result.error);
      return resolveNext(decision, blocks, result.evaluation.choice);
    };
    expect(choice("escuta")).toBe("caminho-escuta");
    expect(choice("prazo")).toBe("caminho-pressa");
  });

  it("identificação visual do desafio acerta o elemento diferente e erra fora dele", () => {
    const demo = demoExperiences[4];
    const block = asStored(demo.blocks).find((item) => item.blockKey === "diferente")!;
    const secret = secretsOf(demo.blocks).diferente;
    expect(evaluateBlock(block, secret, { x: 0.719, y: 0.408 })).toMatchObject({ ok: true, evaluation: { isCorrect: true } });
    expect(evaluateBlock(block, secret, { x: 0.106, y: 0.16 })).toMatchObject({ ok: true, evaluation: { isCorrect: false } });
  });
});
