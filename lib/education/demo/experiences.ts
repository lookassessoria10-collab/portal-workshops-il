// Cinco experiências demonstrativas (Fase 6). Conteúdo NEUTRO e FICTÍCIO, criado para mostrar
// a dinâmica da plataforma: personagens virtuais, materiais demonstrativos e esquemas com
// marcadores. Não contém estudos, referências, especialistas, propriedades de produtos ou dados
// clínicos. São importadas como RASCUNHO e só chegam aos alunos depois da revisão técnica.
import type { TemplateBlock } from "@/lib/education/editor/templates";

export type DemoExperience = {
  slug: string;
  title: string;
  kind: string;
  accessLevel: "public" | "free" | "premium";
  categorySlug: string | null;
  isSimulation: boolean;
  summary: string;
  learningObjective: string;
  estimatedMinutes: number;
  blocks: TemplateBlock[];
};

const img = (file: string, alt: string, isSimulation = false) => ({ src: `/educacao/demo/${file}`, alt, isSimulation });
export const DEMO_NOTE = "Experiência demonstrativa criada pelo sistema — exige revisão técnica antes da publicação.";

export const demoExperiences: DemoExperience[] = [
  {
    slug: "demo-consultorio-virtual",
    title: "Consultório virtual: a primeira conversa",
    kind: "simulatedCase",
    accessLevel: "free",
    categorySlug: "casos-simulados",
    isSimulation: true,
    summary: "Acompanhe o primeiro atendimento de uma personagem fictícia e veja como cada decisão muda o rumo da conversa.",
    learningObjective: "Reconhecer a importância da escuta, do alinhamento de expectativas e do registro antes de qualquer conduta.",
    estimatedMinutes: 8,
    blocks: [
      {
        blockKey: "apresentacao",
        blockType: "richText",
        props: {
          title: "Conheça Marina",
          body: "Marina é uma personagem fictícia de 38 anos criada para esta simulação. Nenhuma informação pertence a uma pessoa real.\n\nEla chega para uma primeira conversa. Você vai receber as informações aos poucos e decidir como conduzir o atendimento.",
          tone: "simulation"
        }
      },
      { blockKey: "personagem", blockType: "image", props: { image: img("consultorio-personagem.svg", "Ilustração neutra representando a personagem fictícia Marina", true), caption: "Personagem virtual — ilustração demonstrativa." } },
      {
        blockKey: "historico",
        blockType: "progressiveReveal",
        props: {
          title: "O que Marina conta",
          intro: "Revele as informações na ordem em que surgem na conversa.",
          steps: [
            { id: "motivo", label: "Motivo da procura", content: "Marina diz que quer “parecer menos cansada” para um evento daqui a três semanas." },
            { id: "historico", label: "Histórico simulado", content: "Conta que nunca fez procedimentos estéticos e que tem dormido pouco nos últimos meses." },
            { id: "expectativas", label: "Expectativas", content: "Mostra fotos de referência de redes sociais e pergunta se pode “ficar igual”." }
          ]
        }
      },
      {
        blockKey: "decisao",
        blockType: "branchingDecision",
        props: {
          context: "Você já ouviu o motivo da procura, o histórico informado e as expectativas de Marina.",
          prompt: "Qual deve ser o próximo passo da conversa?",
          options: [
            { id: "escuta", label: "Aprofundar a escuta e alinhar expectativas realistas antes de falar em qualquer conduta" },
            { id: "prazo", label: "Propor algo imediatamente para “garantir” o resultado antes do evento" },
            { id: "fotos", label: "Usar as fotos de referência como meta de resultado" }
          ]
        },
        answerKey: {
          feedback: {
            escuta: "Boa escolha. Entender o que “cansada” significa para Marina e explicar limites e possibilidades vem antes de qualquer decisão profissional.",
            prazo: "Na simulação, a pressa e a promessa de resultado aumentam o risco de frustração. Nenhum resultado deve ser apresentado como garantido.",
            fotos: "Fotos de outras pessoas não são uma meta adequada: cada pessoa é única, e imagens de redes sociais podem ser editadas."
          },
          outcomes: { escuta: "recommended", prazo: "notRecommended", fotos: "notRecommended" }
        },
        navigation: { branches: { escuta: "caminho-escuta", prazo: "caminho-pressa", fotos: "caminho-pressa" } }
      },
      {
        blockKey: "caminho-escuta",
        blockType: "richText",
        props: { title: "Desdobramento", body: "Ao perguntar mais, você descobre que parte da expectativa de Marina está ligada ao sono e ao estresse — fatores que nenhuma conduta isolada resolve.\n\nVocês combinam os próximos passos com clareza sobre o que é possível e o que não é.", tone: "simulation" },
        navigation: { next: "registro" }
      },
      {
        blockKey: "caminho-pressa",
        blockType: "richText",
        props: { title: "Desdobramento", body: "Nesta versão fictícia da história, Marina aceita a proposta, mas uma semana depois diz que esperava outra coisa.\n\nO desfecho ilustra como decisões sem alinhamento de expectativas costumam gerar frustração para a pessoa e para o profissional.", tone: "simulation" },
        navigation: { next: "registro" }
      },
      {
        blockKey: "registro",
        blockType: "multipleResponse",
        props: {
          prompt: "Quais informações devem ficar registradas ao final desta primeira conversa?",
          options: [
            { id: "expectativas", label: "As expectativas declaradas por Marina" },
            { id: "historico", label: "O histórico informado por ela" },
            { id: "orientacoes", label: "As orientações dadas e os limites explicados" },
            { id: "promessa", label: "Uma promessa de resultado para o evento" }
          ]
        },
        answerKey: {
          correctOptionIds: ["expectativas", "historico", "orientacoes"],
          feedback: { promessa: "Promessas de resultado não devem ser feitas — muito menos registradas como compromisso." },
          explanation: "Registrar expectativas, histórico e orientações ajuda a retomar a conversa, avaliar mudanças e evitar mal-entendidos."
        }
      },
      {
        blockKey: "resumo",
        blockType: "summary",
        props: {
          points: ["Escutar e alinhar expectativas vem antes de qualquer conduta.", "Nenhum resultado deve ser apresentado como garantido.", "O registro da conversa protege a pessoa e o profissional."],
          closing: "Simulação educacional fictícia. Não substitui formação prática supervisionada."
        }
      }
    ]
  },
  {
    slug: "demo-laboratorio-materiais",
    title: "Laboratório de materiais demonstrativos",
    kind: "productLab",
    accessLevel: "free",
    categorySlug: "materiais-e-tecnologias",
    isSimulation: false,
    summary: "Compare dois materiais fictícios em bancada e descubra o que uma observação física permite — e não permite — concluir.",
    learningObjective: "Diferenciar a observação de propriedades físicas em bancada de conclusões sobre comportamento no organismo.",
    estimatedMinutes: 6,
    blocks: [
      {
        blockKey: "aviso",
        blockType: "richText",
        props: { title: "Antes de começar", body: "Os materiais A e B são fictícios e foram criados só para esta demonstração. Eles não representam nenhum produto comercializado.\n\nUma demonstração em bancada não prevê, por si só, o comportamento de um material no organismo.", tone: "note" }
      },
      {
        blockKey: "comparacao",
        blockType: "comparisonSlider",
        props: {
          title: "Observe as duas amostras",
          before: img("lab-amostra-a.svg", "Amostra demonstrativa A com partículas distribuídas em grade regular"),
          after: img("lab-amostra-b.svg", "Amostra demonstrativa B com partículas de tamanhos e posições irregulares"),
          beforeLabel: "Amostra A",
          afterLabel: "Amostra B",
          caption: "Arraste devagar e compare tamanho e espaçamento das partículas."
        }
      },
      {
        blockKey: "homogeneidade",
        blockType: "multipleChoice",
        props: { prompt: "Qual amostra apresenta distribuição mais homogênea das partículas?", options: [{ id: "a", label: "Amostra A" }, { id: "b", label: "Amostra B" }, { id: "igual", label: "As duas são iguais" }], allowRetry: true },
        answerKey: { correctOptionId: "a", feedback: { b: "Repare que na amostra B tamanhos e distâncias variam bastante.", igual: "Compare o espaçamento entre vizinhos nas duas metades do comparador." }, explanation: "Na amostra A, tamanho e espaçamento se repetem; na B, variam." }
      },
      {
        blockKey: "espalhamento",
        blockType: "animation",
        props: {
          title: "Teste de espalhamento em superfície",
          frames: [1, 2, 3, 4, 5].map((index) => ({ id: `t${index}`, image: img(`lab-espalhamento-${index}.svg`, `Quadro ${index}: gotas dos materiais A e B na superfície de teste`), caption: `Tempo ${(index - 1) * 15} s` })),
          frameDurationMs: 900,
          caption: "Animação demonstrativa com materiais fictícios."
        }
      },
      {
        blockKey: "velocidade",
        blockType: "multipleChoice",
        props: { prompt: "No teste demonstrativo, qual material se espalhou mais rapidamente pela superfície?", options: [{ id: "a", label: "Material A" }, { id: "b", label: "Material B" }], allowRetry: true },
        answerKey: { correctOptionId: "a", explanation: "A área ocupada pelo material A cresce mais a cada quadro." }
      },
      {
        blockKey: "conclusoes",
        blockType: "matching",
        props: {
          prompt: "Associe cada observação ao que ela permite concluir.",
          left: [{ id: "esp", label: "Espalhamento mais rápido na bancada" }, { id: "hom", label: "Distribuição homogênea das partículas" }, { id: "banc", label: "Resultado obtido em bancada" }],
          right: [{ id: "sup", label: "Comportamento diferente nesta superfície de teste" }, { id: "apar", label: "Descreve a aparência da amostra observada" }, { id: "org", label: "Não prevê, sozinho, o comportamento no organismo" }]
        },
        answerKey: { pairs: { esp: "sup", hom: "apar", banc: "org" }, explanation: "Observações físicas são úteis para comparar materiais, mas conclusões clínicas exigem evidência própria." }
      },
      {
        blockKey: "resumo",
        blockType: "summary",
        props: { points: ["Compare amostras sob as mesmas condições.", "Descreva o que foi observado sem extrapolar.", "Propriedades de produtos reais exigem fonte verificável."] }
      }
    ]
  },
  {
    slug: "demo-anatomia-exploravel",
    title: "Exploração em camadas (esquema demonstrativo)",
    kind: "anatomy",
    accessLevel: "free",
    categorySlug: "anatomia",
    isSimulation: false,
    summary: "Experimente camadas, pontos interativos e exercícios de identificação com um esquema neutro de marcadores.",
    learningObjective: "Conhecer a dinâmica de exploração por camadas e de identificação visual que será usada no atlas anatômico.",
    estimatedMinutes: 6,
    blocks: [
      {
        blockKey: "aviso",
        blockType: "richText",
        props: { body: "Esta experiência usa um esquema com marcadores demonstrativos (camada A, regiões B e C, linhas D). Ele NÃO é uma imagem anatômica e não deve ser usado como referência.\n\nO atlas definitivo usará imagens licenciadas e revisadas por especialistas.", tone: "note" }
      },
      {
        blockKey: "camadas",
        blockType: "layeredImage",
        props: {
          title: "Ligue e desligue as camadas",
          base: img("camadas-base.svg", "Esquema demonstrativo com contorno oval"),
          layers: [
            { id: "a", label: "Camada A", description: "Contorno tracejado interno. Marcador demonstrativo.", image: img("camadas-1.svg", "Contorno tracejado da camada A"), visibleByDefault: true },
            { id: "bc", label: "Regiões B e C", description: "Duas regiões circulares simétricas. Marcadores demonstrativos.", image: img("camadas-2.svg", "Regiões circulares B e C"), visibleByDefault: false },
            { id: "d", label: "Linhas D", description: "Linhas de referência vertical e horizontal. Marcadores demonstrativos.", image: img("camadas-3.svg", "Linhas de referência D"), visibleByDefault: false }
          ]
        }
      },
      {
        blockKey: "pontos",
        blockType: "hotspotImage",
        props: {
          title: "Pontos de interesse",
          image: img("camadas-base.svg", "Esquema demonstrativo com contorno oval"),
          hotspots: [
            { id: "b", x: 0.375, y: 0.44, label: "Região B", description: "Posição da região B no esquema. Aqui entrará a descrição revisada por especialista." },
            { id: "c", x: 0.625, y: 0.44, label: "Região C", description: "Posição da região C, simétrica à B." },
            { id: "d", x: 0.5, y: 0.68, label: "Cruzamento das linhas D", description: "Ponto em que as linhas de referência se cruzam." }
          ]
        }
      },
      {
        blockKey: "identificar",
        blockType: "visualIdentification",
        props: { prompt: "Sem as camadas, marque no esquema a posição da Região C.", image: img("camadas-base.svg", "Esquema demonstrativo com contorno oval, sem marcações"), allowRetry: true },
        answerKey: {
          targets: [{ id: "c", x: 0.625, y: 0.44, radius: 0.09 }],
          correctFeedback: "Isso! A Região C fica à direita, na mesma altura da Região B.",
          incorrectFeedback: "Ainda não. Lembre-se da camada “Regiões B e C”: a C fica à direita.",
          explanation: "Exercícios de reconhecimento sem rótulos ajudam a fixar posições relativas."
        }
      },
      {
        blockKey: "associar",
        blockType: "matching",
        props: {
          prompt: "Associe cada marcador à sua forma no esquema.",
          left: [{ id: "a", label: "Camada A" }, { id: "b", label: "Região B" }, { id: "d", label: "Linhas D" }],
          right: [{ id: "trac", label: "Contorno tracejado" }, { id: "circ", label: "Círculo à esquerda" }, { id: "cruz", label: "Linhas cruzadas" }]
        },
        answerKey: { pairs: { a: "trac", b: "circ", d: "cruz" } }
      },
      { blockKey: "resumo", blockType: "summary", props: { points: ["Camadas permitem isolar estruturas.", "Pontos de interesse trazem explicações no contexto.", "Identificar sem rótulos ajuda a fixar o conteúdo."] } }
    ]
  },
  {
    slug: "demo-linha-do-tempo",
    title: "Linha do tempo simulada: acompanhando Helena",
    kind: "timeline",
    accessLevel: "free",
    categorySlug: "casos-simulados",
    isSimulation: true,
    summary: "Acompanhe momentos de uma situação fictícia, perceba o que muda entre eles e interprete as novas informações.",
    learningObjective: "Interpretar informações reveladas ao longo do tempo e reconhecer quando um planejamento precisa ser revisto.",
    estimatedMinutes: 7,
    blocks: [
      {
        blockKey: "apresentacao",
        blockType: "richText",
        props: { title: "Uma situação fictícia", body: "Helena é uma personagem virtual. Os momentos a seguir são uma simulação educacional: não representam um caso real nem resultados de qualquer produto ou procedimento.", tone: "simulation" }
      },
      {
        blockKey: "linha",
        blockType: "timeline",
        props: {
          title: "Momentos do acompanhamento",
          isSimulation: true,
          events: [
            { id: "inicial", label: "Avaliação inicial", title: "Primeira conversa", description: "Helena relata suas expectativas e seu histórico. O profissional registra as informações e combina um retorno." },
            { id: "desenvolvimento", label: "Desenvolvimento", title: "Período entre encontros", description: "Helena segue as orientações combinadas e anota dúvidas para o retorno." },
            { id: "novidade", label: "Nova informação", title: "Uma mudança de planos", description: "Antes do retorno, Helena avisa que vai se mudar de cidade e só poderá voltar em quatro meses." },
            { id: "reavaliacao", label: "Reavaliação", title: "Retorno", description: "No retorno, os registros iniciais são comparados com o que foi combinado e com a nova realidade de Helena." },
            { id: "desfechos", label: "Discussão", title: "Possíveis desfechos", description: "Diferentes caminhos são discutidos. Nenhum desfecho é garantido; cada escolha tem vantagens e limitações." }
          ]
        }
      },
      {
        blockKey: "interpretar",
        blockType: "multipleChoice",
        props: {
          prompt: "Diante da nova informação do terceiro momento, qual atitude é mais coerente?",
          options: [
            { id: "rever", label: "Rever o planejamento combinado e registrar a mudança" },
            { id: "manter", label: "Manter tudo como estava, sem considerar a mudança" },
            { id: "antecipar", label: "Antecipar etapas para “compensar” a ausência" }
          ],
          allowRetry: true
        },
        answerKey: {
          correctOptionId: "rever",
          feedback: { manter: "Ignorar uma informação nova pode tornar o planejamento inadequado.", antecipar: "Apressar etapas para compensar a ausência não é uma solução educacionalmente adequada." },
          explanation: "Informações novas pedem reavaliação e registro. O planejamento existe para ser revisto quando a realidade muda."
        }
      },
      {
        blockKey: "ordenar",
        blockType: "ordering",
        props: {
          prompt: "Coloque os momentos da história de Helena na ordem em que aconteceram.",
          items: [
            { id: "reavaliacao", label: "Retorno e comparação com os registros" },
            { id: "inicial", label: "Primeira conversa e registro" },
            { id: "novidade", label: "Aviso da mudança de cidade" },
            { id: "desenvolvimento", label: "Período seguindo as orientações" }
          ]
        },
        answerKey: { correctOrder: ["inicial", "desenvolvimento", "novidade", "reavaliacao"] }
      },
      { blockKey: "resumo", blockType: "summary", props: { points: ["Situações mudam com o tempo.", "Novas informações pedem reavaliação.", "Registros permitem comparar momentos com segurança."], closing: "Simulação educacional fictícia." } }
    ]
  },
  {
    slug: "demo-desafio-visual",
    title: "Desafio visual rápido",
    kind: "visualChallenge",
    accessLevel: "free",
    categorySlug: null,
    isSimulation: false,
    summary: "Cinco perguntas curtas de observação, associação e “mito ou verdade”. Sem ranking: o resultado é só seu.",
    learningObjective: "Praticar observação atenta e revisar conceitos sobre como a plataforma apoia o estudo.",
    estimatedMinutes: 4,
    blocks: [
      {
        blockKey: "diferente",
        blockType: "visualIdentification",
        props: { prompt: "Encontre e marque o elemento diferente do padrão.", image: img("desafio-padrao.svg", "Grade de círculos dourados com um elemento de forma diferente"), allowRetry: true },
        answerKey: { targets: [{ id: "quadrado", x: 0.72, y: 0.41, radius: 0.06 }], correctFeedback: "Encontrou! É o único quadrado da grade.", incorrectFeedback: "Procure com calma: um elemento tem outra forma e outra cor." }
      },
      {
        blockKey: "regular",
        blockType: "multipleChoice",
        props: { prompt: "A amostra da imagem mostra uma distribuição regular?", image: img("lab-amostra-b.svg", "Amostra demonstrativa com partículas irregulares"), options: [{ id: "sim", label: "Sim" }, { id: "nao", label: "Não" }, { id: "talvez", label: "Não é possível afirmar" }], allowRetry: false },
        answerKey: { correctOptionId: "nao", explanation: "Tamanhos e distâncias variam bastante: a distribuição é irregular." }
      },
      {
        blockKey: "recursos",
        blockType: "matching",
        props: {
          prompt: "Associe cada recurso da IL Educação ao que ele ajuda a treinar.",
          left: [{ id: "comp", label: "Comparador visual" }, { id: "dec", label: "Decisão ramificada" }, { id: "linha", label: "Linha do tempo" }],
          right: [{ id: "dif", label: "Observar diferenças" }, { id: "cons", label: "Entender consequências de escolhas" }, { id: "evol", label: "Acompanhar a evolução de uma situação" }]
        },
        answerKey: { pairs: { comp: "dif", dec: "cons", linha: "evol" } }
      },
      {
        blockKey: "leitura",
        blockType: "ordering",
        props: {
          prompt: "Ordene as etapas de uma boa leitura de imagem.",
          items: [{ id: "concluir", label: "Só então concluir" }, { id: "todo", label: "Observar o todo" }, { id: "excecoes", label: "Procurar exceções" }, { id: "padrao", label: "Identificar o padrão" }]
        },
        answerKey: { correctOrder: ["todo", "padrao", "excecoes", "concluir"] }
      },
      {
        blockKey: "mito",
        blockType: "multipleChoice",
        props: { prompt: "Mito ou verdade: uma simulação educacional substitui a prática supervisionada.", options: [{ id: "mito", label: "Mito" }, { id: "verdade", label: "Verdade" }], allowRetry: false },
        answerKey: { correctOptionId: "mito", explanation: "Simulações ajudam a estudar e revisar, mas não substituem formação prática supervisionada." }
      },
      { blockKey: "resumo", blockType: "summary", props: { points: ["Observe o todo antes dos detalhes.", "Procure exceções ao padrão.", "Simulação complementa — não substitui — a prática supervisionada."] } }
    ]
  }
];
