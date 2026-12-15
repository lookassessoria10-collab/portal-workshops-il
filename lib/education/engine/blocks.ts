// Registro central dos tipos de bloco do motor de experiências.
//
// Cada tipo declara:
//  * propsSchema  — dados PÚBLICOS (vão ao navegador), em educationBlocks.props;
//  * secretSchema — gabarito/feedback (NUNCA vão ao navegador antes da resposta), em
//                   educationBlockSecrets.answerKey;
//  * responseSchema + evaluate — correção feita somente no servidor.
// Novos tipos entram aqui sem afetar experiências existentes; mudanças incompatíveis num tipo
// exigem novo schemaVersion (os anteriores continuam registrados para versões já publicadas).
// Nenhum bloco aceita HTML, JavaScript ou URLs arbitrárias de script.
import { z } from "zod";

const id = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/, "Use letras minúsculas, números, - ou _.");
const shortText = (max = 160) => z.string().trim().min(1).max(max);
const longText = (max = 4000) => z.string().trim().min(1).max(max);
const optionalText = (max = 600) => z.string().trim().max(max).optional();

// Imagem: arquivo cadastrado em educationMedia (mediaId) ou caminho estático do próprio portal.
// O servidor troca mediaId por uma URL temporária antes de enviar ao navegador.
export const imageRefSchema = z
  .object({
    mediaId: z.string().uuid().optional(),
    src: z
      .string()
      .regex(/^\/educacao\/[a-z0-9/_-]+\.(png|jpe?g|webp|svg)$/i, "Use uma mídia cadastrada ou um arquivo de /educacao/.")
      .optional(),
    alt: shortText(300),
    isSimulation: z.boolean().default(false)
  })
  .strict()
  .refine((value) => Boolean(value.mediaId) !== Boolean(value.src), "Informe mediaId ou src (apenas um).");
export type ImageRef = z.infer<typeof imageRefSchema>;

const option = z.object({ id, label: shortText(300) }).strict();
const uniqueIds = <T extends { id: string }>(items: T[]) => new Set(items.map((item) => item.id)).size === items.length;
const optionList = (min: number, max: number) =>
  z.array(option).min(min).max(max).refine(uniqueIds, "Identificadores repetidos.");

export type Evaluation = {
  isCorrect: boolean | null;
  score: number | null; // 0..1
  feedback: string | null;
  /** Detalhes revelados após a resposta (ex.: alternativa correta). */
  reveal: Record<string, unknown>;
  /** Escolha que define a ramificação, quando houver. */
  choice?: string;
};

type BlockDefinition<P extends z.ZodTypeAny, S extends z.ZodTypeAny, R extends z.ZodTypeAny> = {
  type: string;
  label: string;
  schemaVersion: number;
  interactive: boolean;
  propsSchema: P;
  secretSchema?: S;
  responseSchema?: R;
  /** Regras cruzadas entre props e gabarito (ex.: alternativa correta existe). */
  check?: (props: z.infer<P>, secret: z.infer<S> | undefined) => string[];
  /** A resposta só usa ids existentes no bloco? (evita gravar dados arbitrários). */
  accepts?: (props: z.infer<P>, response: z.infer<R>) => boolean;
  evaluate?: (props: z.infer<P>, secret: z.infer<S>, response: z.infer<R>) => Evaluation;
  /** Ids de opções que podem ramificar a navegação. */
  branchOptions?: (props: z.infer<P>) => string[];
};

function define<P extends z.ZodTypeAny, S extends z.ZodTypeAny = z.ZodTypeAny, R extends z.ZodTypeAny = z.ZodTypeAny>(
  definition: BlockDefinition<P, S, R>
) {
  return definition;
}

const optionIds = (props: { options: Array<{ id: string }> }) => props.options.map((item) => item.id);
const missing = (ids: string[], valid: string[], what: string) =>
  ids.filter((value) => !valid.includes(value)).map((value) => `${what} "${value}" não existe.`);

// ------------------------------------------------------------------ conteúdo
const richText = define({
  type: "richText",
  label: "Texto educacional",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z
    .object({ title: optionalText(160), body: longText(6000), tone: z.enum(["default", "note", "simulation"]).default("default") })
    .strict()
});

const image = define({
  type: "image",
  label: "Imagem",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z.object({ image: imageRefSchema, caption: optionalText(400), credit: optionalText(200) }).strict()
});

const progressiveReveal = define({
  type: "progressiveReveal",
  label: "Revelação progressiva",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z
    .object({
      title: optionalText(160),
      intro: optionalText(1000),
      steps: z.array(z.object({ id, label: shortText(120), content: longText(2000) }).strict()).min(2).max(12).refine(uniqueIds, "Identificadores repetidos.")
    })
    .strict()
});

const comparisonSlider = define({
  type: "comparisonSlider",
  label: "Comparação visual",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z
    .object({
      title: optionalText(160),
      before: imageRefSchema,
      after: imageRefSchema,
      beforeLabel: shortText(60),
      afterLabel: shortText(60),
      caption: optionalText(600)
    })
    .strict()
});

const hotspotImage = define({
  type: "hotspotImage",
  label: "Imagem com pontos clicáveis",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z
    .object({
      title: optionalText(160),
      image: imageRefSchema,
      // Coordenadas relativas (0–1) mantêm a posição em qualquer tamanho de tela.
      hotspots: z
        .array(z.object({ id, x: z.number().min(0).max(1), y: z.number().min(0).max(1), label: shortText(80), description: longText(1200) }).strict())
        .min(1)
        .max(20)
        .refine(uniqueIds, "Identificadores repetidos.")
    })
    .strict()
});

const timeline = define({
  type: "timeline",
  label: "Linha do tempo",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z
    .object({
      title: optionalText(160),
      isSimulation: z.boolean(),
      events: z
        .array(z.object({ id, label: shortText(60), title: shortText(160), description: longText(2000), image: imageRefSchema.optional() }).strict())
        .min(2)
        .max(12)
        .refine(uniqueIds, "Identificadores repetidos.")
    })
    .strict()
});

const references = define({
  type: "references",
  label: "Referências",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z
    .object({
      items: z
        .array(
          z
            .object({
              id,
              citation: longText(600),
              url: z.string().url().regex(/^https:\/\//, "Use https.").optional(),
              doi: z.string().regex(/^10\.\d{4,9}\/\S+$/, "DOI inválido.").optional()
            })
            .strict()
        )
        .min(1)
        .max(40)
        .refine(uniqueIds, "Identificadores repetidos.")
    })
    .strict()
});

const summary = define({
  type: "summary",
  label: "Resumo da aprendizagem",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z.object({ title: optionalText(160), points: z.array(shortText(400)).min(1).max(10), closing: optionalText(800) }).strict()
});

// ------------------------------------------------------------------ interativos
const multipleChoice = define({
  type: "multipleChoice",
  label: "Múltipla escolha",
  schemaVersion: 1,
  interactive: true,
  propsSchema: z.object({ prompt: longText(1000), image: imageRefSchema.optional(), options: optionList(2, 8), allowRetry: z.boolean().default(true) }).strict(),
  secretSchema: z.object({ correctOptionId: id, feedback: z.record(id, longText(1200)).default({}), explanation: optionalText(2000) }).strict(),
  responseSchema: z.object({ optionId: id }).strict(),
  accepts: (props, response) => optionIds(props).includes(response.optionId),
  check: (props, secret) => [
    ...(secret ? missing([secret.correctOptionId, ...Object.keys(secret.feedback)], optionIds(props), "Alternativa") : ["Gabarito ausente."])
  ],
  evaluate: (props, secret, response) => {
    const isCorrect = response.optionId === secret.correctOptionId;
    return {
      isCorrect,
      score: isCorrect ? 1 : 0,
      feedback: secret.feedback[response.optionId] ?? null,
      reveal: { correctOptionId: secret.correctOptionId, explanation: secret.explanation ?? null }
    };
  }
});

const multipleResponse = define({
  type: "multipleResponse",
  label: "Múltiplas respostas",
  schemaVersion: 1,
  interactive: true,
  propsSchema: z.object({ prompt: longText(1000), image: imageRefSchema.optional(), options: optionList(3, 10) }).strict(),
  secretSchema: z.object({ correctOptionIds: z.array(id).min(1), feedback: z.record(id, longText(1200)).default({}), explanation: optionalText(2000) }).strict(),
  responseSchema: z.object({ optionIds: z.array(id).min(1).max(10) }).strict(),
  accepts: (props, response) =>
    new Set(response.optionIds).size === response.optionIds.length && response.optionIds.every((value) => optionIds(props).includes(value)),
  check: (props, secret) => (secret ? missing([...secret.correctOptionIds, ...Object.keys(secret.feedback)], optionIds(props), "Alternativa") : ["Gabarito ausente."]),
  evaluate: (props, secret, response) => {
    const chosen = new Set(response.optionIds);
    const correct = new Set(secret.correctOptionIds);
    const hits = [...chosen].filter((value) => correct.has(value)).length;
    const wrong = chosen.size - hits;
    const isCorrect = hits === correct.size && wrong === 0;
    return {
      isCorrect,
      score: Math.max(0, (hits - wrong) / correct.size),
      feedback: isCorrect ? "Todas as alternativas corretas foram marcadas." : `${hits} de ${correct.size} corretas; ${wrong} incorreta(s).`,
      reveal: { correctOptionIds: secret.correctOptionIds, optionFeedback: secret.feedback, explanation: secret.explanation ?? null }
    };
  }
});

const ordering = define({
  type: "ordering",
  label: "Ordenação de etapas",
  schemaVersion: 1,
  interactive: true,
  propsSchema: z.object({ prompt: longText(1000), items: optionList(3, 10) }).strict(),
  secretSchema: z.object({ correctOrder: z.array(id).min(3), explanation: optionalText(2000) }).strict(),
  responseSchema: z.object({ order: z.array(id).min(3).max(10) }).strict(),
  accepts: (props, response) => {
    const ids = props.items.map((item) => item.id);
    return response.order.length === ids.length && new Set(response.order).size === ids.length && response.order.every((value) => ids.includes(value));
  },
  check: (props, secret) => {
    if (!secret) return ["Gabarito ausente."];
    const ids = props.items.map((item) => item.id);
    const errors = missing(secret.correctOrder, ids, "Item");
    if (secret.correctOrder.length !== ids.length || new Set(secret.correctOrder).size !== ids.length) errors.push("A ordem correta deve conter cada item uma vez.");
    return errors;
  },
  evaluate: (props, secret, response) => {
    const sameSet = response.order.length === secret.correctOrder.length && new Set(response.order).size === response.order.length && response.order.every((value) => secret.correctOrder.includes(value));
    const inPlace = sameSet ? response.order.filter((value, index) => secret.correctOrder[index] === value).length : 0;
    const isCorrect = sameSet && inPlace === secret.correctOrder.length;
    return {
      isCorrect,
      score: sameSet ? inPlace / secret.correctOrder.length : 0,
      feedback: isCorrect ? "Sequência correta." : `${inPlace} de ${secret.correctOrder.length} etapas na posição correta.`,
      reveal: { correctOrder: secret.correctOrder, explanation: secret.explanation ?? null }
    };
  }
});

const matching = define({
  type: "matching",
  label: "Associação de elementos",
  schemaVersion: 1,
  interactive: true,
  propsSchema: z.object({ prompt: longText(1000), left: optionList(2, 8), right: optionList(2, 10) }).strict(),
  secretSchema: z.object({ pairs: z.record(id, id), explanation: optionalText(2000) }).strict(),
  responseSchema: z.object({ pairs: z.record(id, id) }).strict(),
  accepts: (props, response) =>
    Object.entries(response.pairs).every(
      ([left, right]) => props.left.some((item) => item.id === left) && props.right.some((item) => item.id === right)
    ),
  check: (props, secret) => {
    if (!secret) return ["Gabarito ausente."];
    const left = props.left.map((item) => item.id);
    const errors = [...missing(Object.keys(secret.pairs), left, "Item"), ...missing(Object.values(secret.pairs), props.right.map((item) => item.id), "Par")];
    if (Object.keys(secret.pairs).length !== left.length) errors.push("Todo item da esquerda precisa de um par.");
    return errors;
  },
  evaluate: (props, secret, response) => {
    const keys = Object.keys(secret.pairs);
    const hits = keys.filter((key) => response.pairs[key] === secret.pairs[key]).length;
    const isCorrect = hits === keys.length;
    return {
      isCorrect,
      score: hits / keys.length,
      feedback: isCorrect ? "Todas as associações estão corretas." : `${hits} de ${keys.length} associações corretas.`,
      reveal: { pairs: secret.pairs, explanation: secret.explanation ?? null }
    };
  }
});

const branchingDecision = define({
  type: "branchingDecision",
  label: "Decisão com ramificação",
  schemaVersion: 1,
  interactive: true,
  propsSchema: z.object({ prompt: longText(1000), context: optionalText(2000), options: optionList(2, 6) }).strict(),
  secretSchema: z
    .object({
      feedback: z.record(id, longText(2000)),
      // Classificação educacional da escolha, elaborada e revisada previamente pela equipe.
      outcomes: z.record(id, z.enum(["recommended", "acceptable", "notRecommended"])).default({})
    })
    .strict(),
  responseSchema: z.object({ optionId: id }).strict(),
  accepts: (props, response) => optionIds(props).includes(response.optionId),
  check: (props, secret) => {
    if (!secret) return ["Comentários das escolhas ausentes."];
    const ids = optionIds(props);
    const errors = missing([...Object.keys(secret.feedback), ...Object.keys(secret.outcomes)], ids, "Alternativa");
    for (const value of ids) if (!secret.feedback[value]) errors.push(`Escreva o comentário da alternativa "${value}".`);
    return errors;
  },
  evaluate: (props, secret, response) => {
    const outcome = secret.outcomes[response.optionId];
    return {
      isCorrect: outcome ? outcome === "recommended" : null,
      score: outcome ? { recommended: 1, acceptable: 0.5, notRecommended: 0 }[outcome] : null,
      feedback: secret.feedback[response.optionId] ?? null,
      reveal: { outcome: outcome ?? null },
      choice: response.optionId
    };
  },
  branchOptions: (props) => optionIds(props)
});


const layeredImage = define({
  type: "layeredImage",
  label: "Exploração por camadas",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z
    .object({
      title: optionalText(160),
      base: imageRefSchema,
      // Camadas sobrepostas à base (imagens do mesmo tamanho, com transparência).
      layers: z
        .array(z.object({ id, label: shortText(80), description: optionalText(800), image: imageRefSchema, visibleByDefault: z.boolean().default(false) }).strict())
        .min(1)
        .max(8)
        .refine(uniqueIds, "Identificadores repetidos."),
      caption: optionalText(600)
    })
    .strict()
});

const animation = define({
  type: "animation",
  label: "Animação",
  schemaVersion: 1,
  interactive: false,
  propsSchema: z
    .object({
      title: optionalText(160),
      // Sequência de quadros controlada pelo aluno (sem código arbitrário).
      frames: z.array(z.object({ id, image: imageRefSchema, caption: optionalText(300) }).strict()).min(2).max(24).refine(uniqueIds, "Identificadores repetidos."),
      frameDurationMs: z.number().int().min(150).max(5000).default(700),
      caption: optionalText(600)
    })
    .strict()
});

// Identificação visual: o aluno clica na imagem; as áreas corretas ficam no gabarito.
const target = z.object({ id, x: z.number().min(0).max(1), y: z.number().min(0).max(1), radius: z.number().min(0.02).max(0.5) }).strict();
const visualIdentification = define({
  type: "visualIdentification",
  label: "Identificação visual",
  schemaVersion: 1,
  interactive: true,
  propsSchema: z.object({ prompt: longText(1000), image: imageRefSchema, allowRetry: z.boolean().default(true) }).strict(),
  secretSchema: z
    .object({
      targets: z.array(target).min(1).max(10).refine(uniqueIds, "Identificadores repetidos."),
      correctFeedback: optionalText(1200),
      incorrectFeedback: optionalText(1200),
      explanation: optionalText(2000)
    })
    .strict(),
  responseSchema: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).strict(),
  accepts: () => true,
  check: (_props, secret) => (secret ? [] : ["Defina ao menos uma área correta."]),
  evaluate: (_props, secret, response) => {
    // Distância em coordenadas relativas (imagem normalizada 0–1 nos dois eixos).
    const hit = secret.targets.find((item) => Math.hypot(item.x - response.x, item.y - response.y) <= item.radius);
    return {
      isCorrect: Boolean(hit),
      score: hit ? 1 : 0,
      feedback: (hit ? secret.correctFeedback : secret.incorrectFeedback) ?? null,
      reveal: { targets: secret.targets, explanation: secret.explanation ?? null }
    };
  }
});

// ------------------------------------------------------------------ registro
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDefinition = BlockDefinition<any, any, any>;

const definitions: AnyDefinition[] = [
  richText,
  image,
  progressiveReveal,
  comparisonSlider,
  hotspotImage,
  timeline,
  multipleChoice,
  multipleResponse,
  ordering,
  matching,
  branchingDecision,
  references,
  summary,
  layeredImage,
  animation,
  visualIdentification
];

const registry = new Map(definitions.map((definition) => [`${definition.type}@${definition.schemaVersion}`, definition]));

export function getBlockDefinition(type: string, schemaVersion = 1): AnyDefinition | null {
  return registry.get(`${type}@${schemaVersion}`) ?? null;
}

export function listBlockTypes() {
  return definitions.map(({ type, label, schemaVersion, interactive }) => ({ type, label, schemaVersion, interactive }));
}

export const navigationSchema = z
  .object({
    /** Próximo bloco; null encerra; ausente = próximo pela posição. */
    next: z.string().nullable().optional(),
    /** Para decisões: alternativa → próximo bloco (null encerra). */
    branches: z.record(z.string(), z.string().nullable()).optional(),
    /** Marca um retorno intencional (ex.: "tente outro caminho"), aceito pela validação de ciclos. */
    allowLoop: z.boolean().optional()
  })
  .strict();
export type BlockNavigation = z.infer<typeof navigationSchema>;

export type StoredBlock = {
  blockKey: string;
  blockType: string;
  schemaVersion: number;
  position: number;
  props: unknown;
  navigation: unknown;
};

export type ClientBlock = { blockKey: string; blockType: string; schemaVersion: number; props: Record<string, unknown>; interactive: boolean };

/** Prepara o bloco para o navegador: só props públicas validadas (navegação e gabarito ficam no servidor). */
export function toClientBlock(block: StoredBlock): ClientBlock | null {
  const definition = getBlockDefinition(block.blockType, block.schemaVersion);
  if (!definition) return null;
  const parsed = definition.propsSchema.safeParse(block.props);
  if (!parsed.success) return null;
  return { blockKey: block.blockKey, blockType: block.blockType, schemaVersion: block.schemaVersion, props: parsed.data, interactive: definition.interactive };
}

export type EvaluateResult = { ok: true; evaluation: Evaluation } | { ok: false; error: string };

/** Correção no servidor. Valida resposta, props e gabarito antes de avaliar. */
export function evaluateBlock(block: StoredBlock, secret: unknown, response: unknown): EvaluateResult {
  const definition = getBlockDefinition(block.blockType, block.schemaVersion);
  if (!definition?.interactive || !definition.evaluate || !definition.responseSchema || !definition.secretSchema) {
    return { ok: false, error: "Este bloco não recebe respostas." };
  }
  const props = definition.propsSchema.safeParse(block.props);
  const key = definition.secretSchema.safeParse(secret);
  const answer = definition.responseSchema.safeParse(response);
  if (!props.success || !key.success) return { ok: false, error: "Bloco com configuração inválida." };
  if (!answer.success) return { ok: false, error: "Resposta inválida." };
  if (definition.accepts && !definition.accepts(props.data, answer.data)) return { ok: false, error: "Resposta com alternativa desconhecida." };
  return { ok: true, evaluation: definition.evaluate(props.data, key.data, answer.data) };
}
