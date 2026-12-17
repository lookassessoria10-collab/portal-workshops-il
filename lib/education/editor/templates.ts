// Modelos iniciais do editor. São ESTRUTURAS com textos de exemplo marcados "[Substituir: …]":
// não contêm conteúdo técnico, clínico, estudos ou referências. Imagens ficam vazias até a
// equipe escolher mídias licenciadas (a validação aponta o que falta antes da revisão).

export type TemplateBlock = {
  blockKey: string;
  blockType: string;
  props: Record<string, unknown>;
  answerKey?: Record<string, unknown>;
  navigation?: Record<string, unknown>;
};

export type ExperienceTemplate = {
  id: string;
  name: string;
  description: string;
  kind: string;
  isSimulation: boolean;
  blocks: TemplateBlock[];
};

const S = (what: string) => `[Substituir: ${what}]`;
const opts = (...labels: string[]) => labels.map((label, index) => ({ id: `alt-${index + 1}`, label }));
const refs: TemplateBlock = { blockKey: "referencias", blockType: "references", props: { items: [{ id: "ref-1", citation: S("referência verificável indicada pela equipe técnica") }] } };
const summary = (blockKey = "resumo"): TemplateBlock => ({ blockKey, blockType: "summary", props: { points: [S("ponto principal 1"), S("ponto principal 2")] } });
const blankImage = { alt: "", isSimulation: false };

export const experienceTemplates: ExperienceTemplate[] = [
  {
    id: "caso-simulado",
    name: "Caso simulado",
    description: "Situação fictícia com informações progressivas, decisão ramificada e comentários.",
    kind: "simulatedCase",
    isSimulation: true,
    blocks: [
      { blockKey: "apresentacao", blockType: "richText", props: { title: S("título do caso fictício"), body: S("apresentação da personagem fictícia e do contexto"), tone: "simulation" } },
      {
        blockKey: "historico",
        blockType: "progressiveReveal",
        props: { title: "Informações do caso", steps: [{ id: "etapa-1", label: "Contexto", content: S("contexto") }, { id: "etapa-2", label: "Histórico simulado", content: S("histórico fictício") }, { id: "etapa-3", label: "Expectativas", content: S("expectativas da personagem") }] }
      },
      {
        blockKey: "decisao",
        blockType: "branchingDecision",
        props: { prompt: S("pergunta da decisão"), options: opts(S("escolha A"), S("escolha B")) },
        answerKey: { feedback: { "alt-1": S("comentário da escolha A"), "alt-2": S("comentário da escolha B") }, outcomes: {} },
        navigation: { branches: { "alt-1": "caminho-a", "alt-2": "caminho-b" } }
      },
      { blockKey: "caminho-a", blockType: "richText", props: { title: "Desdobramento", body: S("desdobramento educacional da escolha A"), tone: "simulation" }, navigation: { next: "pergunta-final" } },
      { blockKey: "caminho-b", blockType: "richText", props: { title: "Desdobramento", body: S("desdobramento educacional da escolha B"), tone: "simulation" }, navigation: { next: "pergunta-final" } },
      { blockKey: "pergunta-final", blockType: "multipleChoice", props: { prompt: S("pergunta de fixação"), options: opts(S("alternativa 1"), S("alternativa 2"), S("alternativa 3")), allowRetry: true }, answerKey: { correctOptionId: "alt-1", feedback: {}, explanation: S("explicação comentada") } },
      summary(),
      refs
    ]
  },
  {
    id: "anatomia",
    name: "Experiência de anatomia",
    description: "Imagem com pontos de interesse e exercício de identificação.",
    kind: "anatomy",
    isSimulation: false,
    blocks: [
      { blockKey: "introducao", blockType: "richText", props: { body: S("objetivo da exploração anatômica"), tone: "default" } },
      { blockKey: "exploracao", blockType: "hotspotImage", props: { title: "Explore a imagem", image: blankImage, hotspots: [{ id: "ponto-1", x: 0.4, y: 0.4, label: S("estrutura 1"), description: S("descrição revisada") }, { id: "ponto-2", x: 0.6, y: 0.6, label: S("estrutura 2"), description: S("descrição revisada") }] } },
      { blockKey: "identificacao", blockType: "matching", props: { prompt: "Associe cada estrutura à sua descrição.", left: [{ id: "esq-1", label: S("estrutura 1") }, { id: "esq-2", label: S("estrutura 2") }], right: [{ id: "dir-1", label: S("descrição 1") }, { id: "dir-2", label: S("descrição 2") }] }, answerKey: { pairs: { "esq-1": "dir-1", "esq-2": "dir-2" } } },
      summary(),
      refs
    ]
  },
  {
    id: "laboratorio",
    name: "Laboratório de produtos",
    description: "Comparação visual de materiais demonstrativos e pergunta conceitual.",
    kind: "productLab",
    isSimulation: false,
    blocks: [
      { blockKey: "aviso", blockType: "richText", props: { body: "Demonstração com material de simulação. O comportamento observado não representa automaticamente o comportamento no organismo.", tone: "note" } },
      { blockKey: "comparacao", blockType: "comparisonSlider", props: { title: S("o que será comparado"), before: blankImage, after: blankImage, beforeLabel: S("amostra A"), afterLabel: S("amostra B") } },
      { blockKey: "conceito", blockType: "multipleChoice", props: { prompt: S("pergunta sobre a propriedade observada"), options: opts(S("alternativa 1"), S("alternativa 2")), allowRetry: true }, answerKey: { correctOptionId: "alt-1", feedback: {}, explanation: S("explicação com fonte") } },
      summary(),
      refs
    ]
  },
  {
    id: "desafio-visual",
    name: "Desafio visual",
    description: "Atividade curta com perguntas, associação e respostas comentadas.",
    kind: "visualChallenge",
    isSimulation: false,
    blocks: [
      { blockKey: "q1", blockType: "multipleChoice", props: { prompt: S("pergunta 1"), options: opts(S("alternativa 1"), S("alternativa 2"), S("alternativa 3")), allowRetry: false }, answerKey: { correctOptionId: "alt-1", feedback: {}, explanation: S("comentário") } },
      { blockKey: "q2", blockType: "multipleResponse", props: { prompt: S("pergunta 2"), options: opts(S("alternativa 1"), S("alternativa 2"), S("alternativa 3")) }, answerKey: { correctOptionIds: ["alt-1", "alt-2"], feedback: {}, explanation: S("comentário") } },
      { blockKey: "q3", blockType: "matching", props: { prompt: S("associação"), left: [{ id: "esq-1", label: S("conceito 1") }, { id: "esq-2", label: S("conceito 2") }], right: [{ id: "dir-1", label: S("definição 1") }, { id: "dir-2", label: S("definição 2") }] }, answerKey: { pairs: { "esq-1": "dir-1", "esq-2": "dir-2" } } },
      summary()
    ]
  },
  {
    id: "aula-interativa",
    name: "Aula interativa",
    description: "Texto, revelação progressiva e verificação de aprendizagem.",
    kind: "interactiveLesson",
    isSimulation: false,
    blocks: [
      { blockKey: "abertura", blockType: "richText", props: { title: S("título"), body: S("introdução ao tema"), tone: "default" } },
      { blockKey: "conceitos", blockType: "progressiveReveal", props: { steps: [{ id: "etapa-1", label: S("conceito 1"), content: S("explicação") }, { id: "etapa-2", label: S("conceito 2"), content: S("explicação") }] } },
      { blockKey: "ordem", blockType: "ordering", props: { prompt: S("ordene as etapas"), items: [{ id: "item-1", label: S("etapa B") }, { id: "item-2", label: S("etapa A") }, { id: "item-3", label: S("etapa C") }] }, answerKey: { correctOrder: ["item-2", "item-1", "item-3"] } },
      summary(),
      refs
    ]
  },
  {
    id: "workshop-comentado",
    name: "Workshop comentado",
    description: "Trecho de workshop comentado com perguntas (o bloco de vídeo entra com a biblioteca).",
    kind: "commentedWorkshop",
    isSimulation: false,
    blocks: [
      { blockKey: "contexto", blockType: "richText", props: { title: S("workshop e especialista"), body: S("contexto do trecho selecionado"), tone: "default" } },
      { blockKey: "destaques", blockType: "progressiveReveal", props: { steps: [{ id: "etapa-1", label: "Destaque 1", content: S("comentário") }, { id: "etapa-2", label: "Destaque 2", content: S("comentário") }] } },
      { blockKey: "fixacao", blockType: "multipleChoice", props: { prompt: S("pergunta sobre o trecho"), options: opts(S("alternativa 1"), S("alternativa 2")), allowRetry: true }, answerKey: { correctOptionId: "alt-1", feedback: {} } },
      summary()
    ]
  },
  {
    id: "comparacao-tecnologias",
    name: "Comparação de tecnologias",
    description: "Características lado a lado com associação de conceitos.",
    kind: "technologyComparison",
    isSimulation: false,
    blocks: [
      { blockKey: "aviso", blockType: "richText", props: { body: "Características de produtos reais precisam de fonte verificável e respeitar as indicações autorizadas.", tone: "note" } },
      { blockKey: "caracteristicas", blockType: "matching", props: { prompt: S("associe cada tecnologia a uma característica documentada"), left: [{ id: "esq-1", label: S("tecnologia 1") }, { id: "esq-2", label: S("tecnologia 2") }], right: [{ id: "dir-1", label: S("característica 1") }, { id: "dir-2", label: S("característica 2") }] }, answerKey: { pairs: { "esq-1": "dir-1", "esq-2": "dir-2" } } },
      summary(),
      refs
    ]
  },
  {
    id: "linha-do-tempo",
    name: "Linha do tempo educacional",
    description: "Momentos de uma situação fictícia com interpretação.",
    kind: "timeline",
    isSimulation: true,
    blocks: [
      { blockKey: "linha", blockType: "timeline", props: { title: S("título"), isSimulation: true, events: [{ id: "momento-1", label: "Avaliação inicial", title: S("momento 1"), description: S("informações") }, { id: "momento-2", label: "Reavaliação", title: S("momento 2"), description: S("novas informações") }] } },
      { blockKey: "interpretacao", blockType: "multipleChoice", props: { prompt: S("pergunta de interpretação"), options: opts(S("alternativa 1"), S("alternativa 2")), allowRetry: true }, answerKey: { correctOptionId: "alt-1", feedback: {}, explanation: S("discussão dos desfechos possíveis") } },
      summary(),
      refs
    ]
  }
];

export function getTemplate(id: string) {
  return experienceTemplates.find((template) => template.id === id) ?? null;
}
