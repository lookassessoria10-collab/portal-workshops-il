// Descrição dos campos de cada tipo de bloco para o editor visual (sem JSON nem código).
// "props" vão ao aluno; "secret" é o gabarito protegido (painel separado no editor).

export type FieldSpec =
  | { kind: "text" | "textarea"; key: string; label: string; help?: string; optional?: boolean; max?: number }
  | { kind: "boolean"; key: string; label: string; help?: string }
  | { kind: "number"; key: string; label: string; min: number; max: number; step: number }
  | { kind: "select"; key: string; label: string; options: Array<{ value: string; label: string }> }
  | { kind: "image"; key: string; label: string; optional?: boolean }
  | { kind: "strings"; key: string; label: string; help?: string; min: number; max: number }
  | { kind: "list"; key: string; label: string; itemLabel: string; idPrefix: string; min: number; max: number; fields: FieldSpec[]; picker?: "hotspots" }
  // Campos de gabarito que referenciam itens de uma lista das props (por id).
  | { kind: "optionSelect"; key: string; label: string; source: string }
  | { kind: "optionMulti"; key: string; label: string; source: string }
  | { kind: "optionTexts"; key: string; label: string; source: string; help?: string; optional?: boolean }
  | { kind: "optionOutcomes"; key: string; label: string; source: string }
  | { kind: "order"; key: string; label: string; source: string }
  | { kind: "pairs"; key: string; label: string; left: string; right: string };

export type BlockEditorSpec = {
  type: string;
  label: string;
  description: string;
  group: "conteudo" | "visual" | "pergunta";
  props: FieldSpec[];
  secret?: FieldSpec[];
  defaults: () => { props: Record<string, unknown>; answerKey?: Record<string, unknown> };
};

const optionsField = (min: number, max: number): FieldSpec => ({
  kind: "list",
  key: "options",
  label: "Alternativas",
  itemLabel: "Alternativa",
  idPrefix: "alt",
  min,
  max,
  fields: [{ kind: "text", key: "label", label: "Texto da alternativa", max: 300 }]
});
const explanation: FieldSpec = { kind: "textarea", key: "explanation", label: "Explicação comentada (mostrada após a resposta)", optional: true, max: 2000 };
const twoOptions = () => [
  { id: "alt-1", label: "Alternativa 1" },
  { id: "alt-2", label: "Alternativa 2" }
];

export const blockEditorSpecs: BlockEditorSpec[] = [
  {
    type: "richText",
    label: "Texto educacional",
    description: "Parágrafos de texto. Use tom “simulação” para situações fictícias.",
    group: "conteudo",
    props: [
      { kind: "text", key: "title", label: "Título", optional: true, max: 160 },
      { kind: "textarea", key: "body", label: "Texto", help: "Deixe uma linha em branco entre parágrafos.", max: 6000 },
      { kind: "select", key: "tone", label: "Tom", options: [{ value: "default", label: "Padrão" }, { value: "note", label: "Destaque" }, { value: "simulation", label: "Simulação fictícia" }] }
    ],
    defaults: () => ({ props: { body: "Escreva aqui o texto.", tone: "default" } })
  },
  {
    type: "image",
    label: "Imagem",
    description: "Imagem licenciada da biblioteca de mídias.",
    group: "visual",
    props: [
      { kind: "image", key: "image", label: "Imagem" },
      { kind: "text", key: "caption", label: "Legenda", optional: true, max: 400 },
      { kind: "text", key: "credit", label: "Crédito / licença", optional: true, max: 200 }
    ],
    defaults: () => ({ props: { image: { alt: "", isSimulation: false } } })
  },
  {
    type: "progressiveReveal",
    label: "Revelação progressiva",
    description: "Informações liberadas aos poucos pelo aluno.",
    group: "conteudo",
    props: [
      { kind: "text", key: "title", label: "Título", optional: true, max: 160 },
      { kind: "textarea", key: "intro", label: "Introdução", optional: true, max: 1000 },
      {
        kind: "list",
        key: "steps",
        label: "Etapas",
        itemLabel: "Etapa",
        idPrefix: "etapa",
        min: 2,
        max: 12,
        fields: [
          { kind: "text", key: "label", label: "Nome da etapa", max: 120 },
          { kind: "textarea", key: "content", label: "Conteúdo", max: 2000 }
        ]
      }
    ],
    defaults: () => ({ props: { steps: [{ id: "etapa-1", label: "Etapa 1", content: "Conteúdo." }, { id: "etapa-2", label: "Etapa 2", content: "Conteúdo." }] } })
  },
  {
    type: "comparisonSlider",
    label: "Comparação visual",
    description: "Duas imagens comparadas por controle deslizante.",
    group: "visual",
    props: [
      { kind: "text", key: "title", label: "Título", optional: true, max: 160 },
      { kind: "image", key: "before", label: "Imagem da esquerda" },
      { kind: "text", key: "beforeLabel", label: "Rótulo da esquerda", max: 60 },
      { kind: "image", key: "after", label: "Imagem da direita" },
      { kind: "text", key: "afterLabel", label: "Rótulo da direita", max: 60 },
      { kind: "textarea", key: "caption", label: "Legenda", optional: true, max: 600 }
    ],
    defaults: () => ({ props: { before: { alt: "", isSimulation: false }, after: { alt: "", isSimulation: false }, beforeLabel: "A", afterLabel: "B" } })
  },
  {
    type: "hotspotImage",
    label: "Imagem com pontos clicáveis",
    description: "Clique na imagem para posicionar cada ponto.",
    group: "visual",
    props: [
      { kind: "text", key: "title", label: "Título", optional: true, max: 160 },
      { kind: "image", key: "image", label: "Imagem" },
      {
        kind: "list",
        key: "hotspots",
        label: "Pontos",
        itemLabel: "Ponto",
        idPrefix: "ponto",
        min: 1,
        max: 20,
        picker: "hotspots",
        fields: [
          { kind: "text", key: "label", label: "Nome", max: 80 },
          { kind: "textarea", key: "description", label: "Explicação", max: 1200 },
          { kind: "number", key: "x", label: "Posição horizontal (0–1)", min: 0, max: 1, step: 0.01 },
          { kind: "number", key: "y", label: "Posição vertical (0–1)", min: 0, max: 1, step: 0.01 }
        ]
      }
    ],
    defaults: () => ({ props: { image: { alt: "", isSimulation: false }, hotspots: [{ id: "ponto-1", x: 0.5, y: 0.5, label: "Ponto 1", description: "Explicação." }] } })
  },
  {
    type: "timeline",
    label: "Linha do tempo",
    description: "Momentos de uma situação (marque se for simulação).",
    group: "visual",
    props: [
      { kind: "text", key: "title", label: "Título", optional: true, max: 160 },
      { kind: "boolean", key: "isSimulation", label: "Situação fictícia (exibe o selo de simulação)" },
      {
        kind: "list",
        key: "events",
        label: "Momentos",
        itemLabel: "Momento",
        idPrefix: "momento",
        min: 2,
        max: 12,
        fields: [
          { kind: "text", key: "label", label: "Rótulo curto", max: 60 },
          { kind: "text", key: "title", label: "Título", max: 160 },
          { kind: "textarea", key: "description", label: "Descrição", max: 2000 },
          { kind: "image", key: "image", label: "Imagem", optional: true }
        ]
      }
    ],
    defaults: () => ({
      props: { isSimulation: true, events: [{ id: "momento-1", label: "Início", title: "Momento 1", description: "Descrição." }, { id: "momento-2", label: "Depois", title: "Momento 2", description: "Descrição." }] }
    })
  },
  {
    type: "multipleChoice",
    label: "Múltipla escolha",
    description: "Uma alternativa correta, com comentário por alternativa.",
    group: "pergunta",
    props: [
      { kind: "textarea", key: "prompt", label: "Pergunta", max: 1000 },
      { kind: "image", key: "image", label: "Imagem", optional: true },
      optionsField(2, 8),
      { kind: "boolean", key: "allowRetry", label: "Permitir nova tentativa após erro" }
    ],
    secret: [
      { kind: "optionSelect", key: "correctOptionId", label: "Alternativa correta", source: "options" },
      { kind: "optionTexts", key: "feedback", label: "Comentário de cada alternativa", source: "options", optional: true },
      explanation
    ],
    defaults: () => ({ props: { prompt: "Escreva a pergunta.", options: twoOptions(), allowRetry: true }, answerKey: { correctOptionId: "alt-1", feedback: {} } })
  },
  {
    type: "multipleResponse",
    label: "Múltiplas respostas",
    description: "Mais de uma alternativa correta.",
    group: "pergunta",
    props: [
      { kind: "textarea", key: "prompt", label: "Pergunta", max: 1000 },
      { kind: "image", key: "image", label: "Imagem", optional: true },
      optionsField(3, 10)
    ],
    secret: [
      { kind: "optionMulti", key: "correctOptionIds", label: "Alternativas corretas", source: "options" },
      { kind: "optionTexts", key: "feedback", label: "Comentário de cada alternativa", source: "options", optional: true },
      explanation
    ],
    defaults: () => ({
      props: { prompt: "Escreva a pergunta.", options: [...twoOptions(), { id: "alt-3", label: "Alternativa 3" }] },
      answerKey: { correctOptionIds: ["alt-1"], feedback: {} }
    })
  },
  {
    type: "ordering",
    label: "Ordenação de etapas",
    description: "O aluno coloca itens na ordem. Cadastre-os embaralhados.",
    group: "pergunta",
    props: [
      { kind: "textarea", key: "prompt", label: "Enunciado", max: 1000 },
      { kind: "list", key: "items", label: "Itens (na ordem em que o aluno verá)", itemLabel: "Item", idPrefix: "item", min: 3, max: 10, fields: [{ kind: "text", key: "label", label: "Texto", max: 300 }] }
    ],
    secret: [{ kind: "order", key: "correctOrder", label: "Ordem correta", source: "items" }, explanation],
    defaults: () => ({
      props: { prompt: "Ordene as etapas.", items: [{ id: "item-1", label: "Item 1" }, { id: "item-2", label: "Item 2" }, { id: "item-3", label: "Item 3" }] },
      answerKey: { correctOrder: ["item-1", "item-2", "item-3"] }
    })
  },
  {
    type: "matching",
    label: "Associação de elementos",
    description: "Ligar cada item da esquerda a um da direita.",
    group: "pergunta",
    props: [
      { kind: "textarea", key: "prompt", label: "Enunciado", max: 1000 },
      { kind: "list", key: "left", label: "Itens da esquerda", itemLabel: "Item", idPrefix: "esq", min: 2, max: 8, fields: [{ kind: "text", key: "label", label: "Texto", max: 300 }] },
      { kind: "list", key: "right", label: "Itens da direita", itemLabel: "Item", idPrefix: "dir", min: 2, max: 10, fields: [{ kind: "text", key: "label", label: "Texto", max: 300 }] }
    ],
    secret: [{ kind: "pairs", key: "pairs", label: "Pares corretos", left: "left", right: "right" }, explanation],
    defaults: () => ({
      props: { prompt: "Associe os elementos.", left: [{ id: "esq-1", label: "Item A" }, { id: "esq-2", label: "Item B" }], right: [{ id: "dir-1", label: "Par 1" }, { id: "dir-2", label: "Par 2" }] },
      answerKey: { pairs: { "esq-1": "dir-1", "esq-2": "dir-2" } }
    })
  },
  {
    type: "branchingDecision",
    label: "Decisão com ramificação",
    description: "Cada escolha recebe um comentário e pode levar a outro caminho.",
    group: "pergunta",
    props: [
      { kind: "textarea", key: "context", label: "Contexto", optional: true, max: 2000 },
      { kind: "textarea", key: "prompt", label: "Pergunta da decisão", max: 1000 },
      { ...(optionsField(2, 6) as Extract<FieldSpec, { kind: "list" }>), label: "Escolhas" }
    ],
    secret: [
      { kind: "optionTexts", key: "feedback", label: "Comentário de cada escolha (obrigatório)", source: "options" },
      { kind: "optionOutcomes", key: "outcomes", label: "Classificação educacional de cada escolha", source: "options" }
    ],
    defaults: () => ({ props: { prompt: "Qual decisão tomar?", options: twoOptions() }, answerKey: { feedback: { "alt-1": "Comentário.", "alt-2": "Comentário." }, outcomes: {} } })
  },
  {
    type: "layeredImage",
    label: "Exploração por camadas",
    description: "Imagem base com camadas sobrepostas que o aluno liga e desliga.",
    group: "visual",
    props: [
      { kind: "text", key: "title", label: "Título", optional: true, max: 160 },
      { kind: "image", key: "base", label: "Imagem base" },
      {
        kind: "list",
        key: "layers",
        label: "Camadas (imagens do mesmo tamanho, com transparência)",
        itemLabel: "Camada",
        idPrefix: "camada",
        min: 1,
        max: 8,
        fields: [
          { kind: "text", key: "label", label: "Nome", max: 80 },
          { kind: "textarea", key: "description", label: "Explicação", optional: true, max: 800 },
          { kind: "image", key: "image", label: "Imagem da camada" },
          { kind: "boolean", key: "visibleByDefault", label: "Visível ao abrir" }
        ]
      },
      { kind: "textarea", key: "caption", label: "Legenda", optional: true, max: 600 }
    ],
    defaults: () => ({ props: { base: { alt: "", isSimulation: false }, layers: [{ id: "camada-1", label: "Camada 1", image: { alt: "", isSimulation: false }, visibleByDefault: false }] } })
  },
  {
    type: "animation",
    label: "Animação",
    description: "Sequência de quadros com reprodução e controle deslizante.",
    group: "visual",
    props: [
      { kind: "text", key: "title", label: "Título", optional: true, max: 160 },
      {
        kind: "list",
        key: "frames",
        label: "Quadros",
        itemLabel: "Quadro",
        idPrefix: "quadro",
        min: 2,
        max: 24,
        fields: [
          { kind: "image", key: "image", label: "Imagem do quadro" },
          { kind: "text", key: "caption", label: "Legenda do quadro", optional: true, max: 300 }
        ]
      },
      { kind: "number", key: "frameDurationMs", label: "Duração de cada quadro (ms)", min: 150, max: 5000, step: 50 },
      { kind: "textarea", key: "caption", label: "Legenda", optional: true, max: 600 }
    ],
    defaults: () => ({ props: { frames: [{ id: "quadro-1", image: { alt: "", isSimulation: false } }, { id: "quadro-2", image: { alt: "", isSimulation: false } }], frameDurationMs: 700 } })
  },
  {
    type: "visualIdentification",
    label: "Identificação visual",
    description: "O aluno clica na imagem; a área correta fica no gabarito.",
    group: "pergunta",
    props: [
      { kind: "textarea", key: "prompt", label: "Enunciado", max: 1000 },
      { kind: "image", key: "image", label: "Imagem" },
      { kind: "boolean", key: "allowRetry", label: "Permitir nova tentativa após erro" }
    ],
    secret: [
      {
        kind: "list",
        key: "targets",
        label: "Áreas corretas (clique na imagem para posicionar)",
        itemLabel: "Área",
        idPrefix: "area",
        min: 1,
        max: 10,
        picker: "hotspots",
        fields: [
          { kind: "number", key: "x", label: "Centro horizontal (0–1)", min: 0, max: 1, step: 0.01 },
          { kind: "number", key: "y", label: "Centro vertical (0–1)", min: 0, max: 1, step: 0.01 },
          { kind: "number", key: "radius", label: "Raio (0,02–0,5)", min: 0.02, max: 0.5, step: 0.01 }
        ]
      },
      { kind: "textarea", key: "correctFeedback", label: "Comentário para acerto", optional: true, max: 1200 },
      { kind: "textarea", key: "incorrectFeedback", label: "Comentário para erro", optional: true, max: 1200 },
      explanation
    ],
    defaults: () => ({ props: { prompt: "Marque na imagem…", image: { alt: "", isSimulation: false }, allowRetry: true }, answerKey: { targets: [{ id: "area-1", x: 0.5, y: 0.5, radius: 0.1 }] } })
  },
  {
    type: "references",
    label: "Referências",
    description: "Fontes verificáveis (somente as reais, informadas pela equipe técnica).",
    group: "conteudo",
    props: [
      {
        kind: "list",
        key: "items",
        label: "Referências",
        itemLabel: "Referência",
        idPrefix: "ref",
        min: 1,
        max: 40,
        fields: [
          { kind: "textarea", key: "citation", label: "Citação completa", max: 600 },
          { kind: "text", key: "url", label: "Link (https)", optional: true },
          { kind: "text", key: "doi", label: "DOI", optional: true }
        ]
      }
    ],
    defaults: () => ({ props: { items: [{ id: "ref-1", citation: "Informe a referência." }] } })
  },
  {
    type: "summary",
    label: "Resumo da aprendizagem",
    description: "Pontos principais ao final.",
    group: "conteudo",
    props: [
      { kind: "text", key: "title", label: "Título", optional: true, max: 160 },
      { kind: "strings", key: "points", label: "Pontos principais", help: "Um ponto por linha.", min: 1, max: 10 },
      { kind: "textarea", key: "closing", label: "Fechamento", optional: true, max: 800 }
    ],
    defaults: () => ({ props: { points: ["Ponto principal."] } })
  }
];

export function getEditorSpec(type: string) {
  return blockEditorSpecs.find((spec) => spec.type === type) ?? null;
}

/** Gera um identificador estável e único para um novo bloco. */
export function nextBlockKey(type: string, existing: string[]) {
  const base = type.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`).replace(/^-/, "");
  let index = 1;
  while (existing.includes(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}

/** Próximo id livre para um item de lista (alternativa, etapa…). */
export function nextItemId(prefix: string, items: Array<{ id?: unknown }>) {
  const used = new Set(items.map((item) => String(item.id ?? "")));
  let index = items.length + 1;
  while (used.has(`${prefix}-${index}`)) index += 1;
  return `${prefix}-${index}`;
}
