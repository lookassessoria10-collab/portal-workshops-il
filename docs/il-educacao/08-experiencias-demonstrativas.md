# IL Educação — Fase 6: experiências demonstrativas

## Como disponibilizar

1. No painel educacional (`/painel/educacao`), um editor ou administrador educacional clica em
   **Importar experiências demonstrativas**. As cinco são criadas como **rascunho** (as que já
   existem pelo endereço são ignoradas). Nada é publicado automaticamente.
2. Cada uma passa pelo fluxo normal: revisão técnica (revisor diferente do autor) → aprovação →
   publicação pelo administrador educacional.
3. Todas usam acesso **gratuito** (exigem conta). Ajuste em "Configurações" se desejar outro nível.

## As cinco experiências

| Endereço | Formato | Blocos principais | O que demonstra |
| --- | --- | --- | --- |
| `demo-consultorio-virtual` | Caso simulado | imagem, revelação progressiva, decisão ramificada (3 escolhas → 2 caminhos), múltiplas respostas, resumo | personagem fictícia, informações progressivas, comentários por escolha, desfechos diferentes |
| `demo-laboratorio-materiais` | Laboratório | comparação deslizante, animação de 5 quadros, múltipla escolha, associação | materiais fictícios A/B; o que uma observação em bancada permite (e não permite) concluir |
| `demo-anatomia-exploravel` | Anatomia | camadas, pontos clicáveis, identificação visual, associação | dinâmica do atlas com **esquema de marcadores** (não é imagem anatômica) |
| `demo-linha-do-tempo` | Linha do tempo | linha do tempo simulada (5 momentos), múltipla escolha, ordenação | evolução de uma situação fictícia e reavaliação diante de informação nova |
| `demo-desafio-visual` | Desafio visual | identificação visual, múltipla escolha com imagem, associação, ordenação, "mito ou verdade" | atividade curta, sem ranking |

Conteúdo: personagens virtuais (Marina, Helena), materiais demonstrativos e marcadores neutros.
Não há estudos, referências, especialistas, produtos ou dados clínicos — por isso a verificação
avisa "sem referências", de propósito. Textos de conduta profissional (escuta, alinhamento de
expectativas, registro, não prometer resultado) são gerais e **dependem de aprovação técnica**.

Ilustrações: SVGs próprios em `public/educacao/demo/`, gerados para o projeto, com a legenda
"Ilustração demonstrativa — não representa produto, tecido, pessoa real ou resultado".
Substitua por mídias licenciadas (biblioteca de mídias) quando houver material aprovado.

## Novos tipos de bloco

| Tipo | Uso |
| --- | --- |
| `layeredImage` — Exploração por camadas | imagem base + até 8 camadas sobrepostas, liga/desliga, transparência, explicação por camada |
| `animation` — Animação | 2–24 quadros com reproduzir/pausar e controle deslizante; com "reduzir movimento" o avanço é manual |
| `visualIdentification` — Identificação visual | o aluno marca um ponto (mouse ou setas do teclado); áreas corretas ficam no gabarito e são conferidas no servidor (área proporcional à imagem) |

Todos têm formulário no editor (as áreas corretas são posicionadas clicando na imagem).
Com isso o motor tem 16 tipos. Continuam pendentes: vídeo e galeria (com a biblioteca de
workshops) e imagem com regiões poligonais.

## Verificação

- `tests/education-demos.test.ts`: as 5 passam na verificação sem erros, têm ≥ 2 blocos
  interativos, imagens existem e não contêm script, simulações identificadas, sem links/estudos
  inventados, ramificação do consultório e acerto/erro da identificação visual.
- `tests/education-player-ui.test.tsx`: camadas, animação e identificação pelo teclado.
- Playwright (iPhone 13): as 5 percorridas do início ao fim na prévia do motor, sem erros e sem
  rolagem horizontal. Corrigido no caminho: o `select` da associação alargava o cartão no celular.
