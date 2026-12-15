// Navegação e validação estrutural de uma versão de experiência.
// Usada antes de enviar para revisão/publicar (Fase 5) e pelo servidor ao avançar.
import { getBlockDefinition, navigationSchema, type BlockNavigation, type StoredBlock } from "./blocks";

export type GraphIssue = { code: string; message: string; blockKey?: string };

function orderBlocks(blocks: StoredBlock[]) {
  return [...blocks].sort((a, b) => a.position - b.position);
}

function parseNavigation(block: StoredBlock): BlockNavigation | null {
  const parsed = navigationSchema.safeParse(block.navigation ?? {});
  return parsed.success ? parsed.data : null;
}

function defaultNext(block: StoredBlock, ordered: StoredBlock[]) {
  const index = ordered.findIndex((item) => item.blockKey === block.blockKey);
  return ordered[index + 1]?.blockKey ?? null;
}

/** Próximo bloco considerando a escolha feita (para decisões). null = fim da experiência. */
export function resolveNext(block: StoredBlock, blocks: StoredBlock[], choice?: string | null): string | null {
  const ordered = orderBlocks(blocks);
  const navigation = parseNavigation(block) ?? {};
  if (choice && navigation.branches && choice in navigation.branches) return navigation.branches[choice] ?? null;
  if (navigation.next !== undefined) return navigation.next;
  return defaultNext(block, ordered);
}

/** Todos os destinos possíveis de um bloco (null = fim). */
export function successors(block: StoredBlock, blocks: StoredBlock[]): Array<string | null> {
  const ordered = orderBlocks(blocks);
  const navigation = parseNavigation(block) ?? {};
  const fallback = navigation.next !== undefined ? navigation.next : defaultNext(block, ordered);
  const definition = getBlockDefinition(block.blockType, block.schemaVersion);
  const parsedProps = definition?.propsSchema.safeParse(block.props);
  const options = definition?.branchOptions && parsedProps?.success ? definition.branchOptions(parsedProps.data) : [];
  if (!options.length || !navigation.branches) return [fallback];
  return [...new Set(options.map((option) => (option in navigation.branches! ? navigation.branches![option] : fallback)))];
}

export function entryKey(blocks: StoredBlock[], entryBlockKey?: string | null) {
  return entryBlockKey ?? orderBlocks(blocks)[0]?.blockKey ?? null;
}

export type ValidationResult = { valid: boolean; errors: GraphIssue[]; warnings: GraphIssue[] };

export function validateExperience(input: {
  blocks: StoredBlock[];
  secrets: Record<string, unknown>; // por blockKey
  entryBlockKey?: string | null;
}): ValidationResult {
  const errors: GraphIssue[] = [];
  const warnings: GraphIssue[] = [];
  const blocks = orderBlocks(input.blocks);
  const keys = new Set<string>();

  if (!blocks.length) errors.push({ code: "empty", message: "A experiência não tem blocos." });

  for (const block of blocks) {
    if (keys.has(block.blockKey)) errors.push({ code: "duplicateKey", message: `Identificador repetido: ${block.blockKey}.`, blockKey: block.blockKey });
    keys.add(block.blockKey);
  }

  for (const block of blocks) {
    const at = { blockKey: block.blockKey };
    const definition = getBlockDefinition(block.blockType, block.schemaVersion);
    if (!definition) {
      errors.push({ code: "unknownType", message: `Tipo de bloco desconhecido: ${block.blockType} v${block.schemaVersion}.`, ...at });
      continue;
    }
    const props = definition.propsSchema.safeParse(block.props);
    if (!props.success) {
      for (const issue of props.error.issues) errors.push({ code: "invalidProps", message: `${definition.label}: ${issue.path.join(".") || "bloco"} — ${issue.message}`, ...at });
    }
    let secret: unknown;
    if (definition.secretSchema) {
      const parsed = definition.secretSchema.safeParse(input.secrets[block.blockKey]);
      if (!parsed.success) errors.push({ code: "invalidSecret", message: `${definition.label}: gabarito ausente ou inválido.`, ...at });
      else secret = parsed.data;
    }
    if (props.success && definition.check) {
      for (const message of definition.check(props.data, secret)) errors.push({ code: "inconsistent", message: `${definition.label}: ${message}`, ...at });
    }

    const navigation = parseNavigation(block);
    if (!navigation) {
      errors.push({ code: "invalidNavigation", message: "Regras de navegação inválidas.", ...at });
      continue;
    }
    const targets = [navigation.next, ...Object.values(navigation.branches ?? {})].filter((value): value is string => typeof value === "string");
    for (const target of targets) {
      if (!keys.has(target)) {
        errors.push({ code: "invalidReference", message: `Destino inexistente: ${target}.`, ...at });
      }
    }
    if (navigation.branches) {
      if (!definition.branchOptions) {
        errors.push({ code: "branchNotAllowed", message: "Somente decisões podem ter ramificações.", ...at });
      } else if (props.success) {
        const options = definition.branchOptions(props.data);
        for (const option of Object.keys(navigation.branches)) {
          if (!options.includes(option)) errors.push({ code: "invalidBranch", message: `Ramificação para alternativa inexistente: ${option}.`, ...at });
        }
      }
    }
  }
  if (errors.some((issue) => ["invalidNavigation", "invalidReference", "duplicateKey"].includes(issue.code))) {
    return { valid: false, errors, warnings };
  }

  const entry = entryKey(blocks, input.entryBlockKey);
  if (entry && !keys.has(entry)) {
    errors.push({ code: "invalidEntry", message: `Bloco inicial inexistente: ${entry}.` });
    return { valid: false, errors, warnings };
  }
  const byKey = new Map(blocks.map((block) => [block.blockKey, block]));

  // Alcançabilidade a partir do início.
  const reachable = new Set<string>();
  const queue = entry ? [entry] : [];
  while (queue.length) {
    const key = queue.shift()!;
    if (reachable.has(key)) continue;
    reachable.add(key);
    for (const next of successors(byKey.get(key)!, blocks)) if (next && !reachable.has(next)) queue.push(next);
  }
  for (const block of blocks) {
    if (!reachable.has(block.blockKey)) errors.push({ code: "unreachable", message: "Etapa inacessível a partir do início.", blockKey: block.blockKey });
  }

  // Ciclos: aresta de retorno só é aceita se o bloco de origem marcar allowLoop.
  const state = new Map<string, "visiting" | "done">();
  const visit = (key: string) => {
    state.set(key, "visiting");
    const block = byKey.get(key)!;
    for (const next of successors(block, blocks)) {
      if (!next) continue;
      if (state.get(next) === "visiting") {
        if (!parseNavigation(block)?.allowLoop) errors.push({ code: "cycle", message: `Ciclo não intencional: ${key} → ${next}.`, blockKey: key });
      } else if (!state.has(next)) {
        visit(next);
      }
    }
    state.set(key, "done");
  };
  if (entry) visit(entry);

  // Toda etapa alcançável precisa conseguir chegar ao fim.
  const canFinish = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const block of blocks) {
      if (canFinish.has(block.blockKey)) continue;
      if (successors(block, blocks).some((next) => next === null || canFinish.has(next))) {
        canFinish.add(block.blockKey);
        changed = true;
      }
    }
  }
  for (const key of reachable) {
    if (!canFinish.has(key)) errors.push({ code: "noExit", message: "A partir desta etapa não é possível concluir a experiência.", blockKey: key });
  }

  if (!blocks.some((block) => block.blockType === "references")) {
    warnings.push({ code: "noReferences", message: "Sem bloco de referências. Inclua as fontes antes da revisão técnica." });
  }
  if (!blocks.some((block) => getBlockDefinition(block.blockType, block.schemaVersion)?.interactive)) {
    warnings.push({ code: "noInteraction", message: "Nenhum bloco interativo: a experiência fica apenas expositiva." });
  }

  return { valid: errors.length === 0, errors, warnings };
}

/** Pontuação final em % (0–100): média das PRIMEIRAS tentativas dos blocos pontuáveis (desestimula chutes). */
export function finalScore(responses: Array<{ blockKey: string; score: number | null; attemptNumber: number }>) {
  const firsts = responses.filter((item) => item.attemptNumber === 1 && item.score !== null);
  if (!firsts.length) return null;
  return Math.round((firsts.reduce((sum, item) => sum + (item.score ?? 0), 0) / firsts.length) * 100);
}
