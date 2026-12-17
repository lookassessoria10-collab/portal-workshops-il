# IL Educação — Fase 4: motor de experiências

## Modelo

```
educationExperiences (identidade, slug, tipo, nível de acesso)
 └─ educationExperienceVersions (metadados versionados, estado editorial, entryBlockKey)
     └─ educationBlocks (blockKey estável, blockType, schemaVersion, position, props, navigation)
         └─ educationBlockSecrets (answerKey: gabarito, comentários, classificação de escolhas)
```

- `props` (público) e `answerKey` (protegido) são JSONB validados por Zod no registro central
  `lib/education/engine/blocks.ts`. Campos desconhecidos são recusados (`strict`).
- `navigation`: `{ next?: string | null, branches?: { [alternativa]: string | null }, allowLoop?: boolean }`.
  Sem `next`, segue a posição; `null` encerra.
- `blockKey` é estável entre versões (a cópia de versão preserva as chaves).

## Registro de blocos (schemaVersion 1)

| Tipo | Rótulo | Interativo | Gabarito (`answerKey`) |
| --- | --- | --- | --- |
| `richText` | Texto educacional (tom `default`/`note`/`simulation`) | – | – |
| `image` | Imagem | – | – |
| `progressiveReveal` | Revelação progressiva | – | – |
| `comparisonSlider` | Comparação visual por controle deslizante | – | – |
| `hotspotImage` | Imagem com pontos clicáveis (coordenadas relativas 0–1) | – | – |
| `timeline` | Linha do tempo (com marca obrigatória `isSimulation`) | – | – |
| `references` | Referências científicas (somente `https`, DOI validado) | – | – |
| `summary` | Resumo da aprendizagem | – | – |
| `multipleChoice` | Múltipla escolha | ✔ | `correctOptionId`, `feedback` por alternativa, `explanation` |
| `multipleResponse` | Múltiplas respostas | ✔ | `correctOptionIds`, `feedback`, `explanation` |
| `ordering` | Ordenação de etapas | ✔ | `correctOrder`, `explanation` |
| `matching` | Associação de elementos | ✔ | `pairs`, `explanation` |
| `branchingDecision` | Decisão com ramificação | ✔ | `feedback` (obrigatório por alternativa), `outcomes` (`recommended`/`acceptable`/`notRecommended`) |

Ainda não implementados (próximas etapas, conforme necessidade das demonstrações): vídeo,
animação, galeria, imagem com regiões, exploração por camadas, identificação visual e
explicação comentada como bloco próprio (hoje coberta por `richText` + `explanation`).
Para adicionar um tipo: definir schemas e `evaluate`/`accepts` (se interativo) em `blocks.ts`,
criar o renderizador em `components/education/player/block-views.tsx` e registrá-lo em
`experience-player.tsx`. Mudança incompatível = novo `schemaVersion`, mantendo o anterior.

Imagens: `mediaId` (registro em `educationMedia`; o servidor gera URL pública ou assinada de
15 min depois de confirmar o acesso) ou `src` restrito a arquivos `/educacao/...` do próprio
portal. Nenhuma URL externa arbitrária, HTML ou script é aceito; texto é renderizado como texto.

## Validação da experiência (`lib/education/engine/graph.ts`)

`validateExperience({ blocks, secrets, entryBlockKey })` retorna erros e avisos:

| Código | Situação |
| --- | --- |
| `empty`, `duplicateKey`, `unknownType` | estrutura |
| `invalidProps`, `invalidSecret`, `inconsistent` | props/gabarito inválidos ou incoerentes (ex.: alternativa correta inexistente, decisão sem comentário) |
| `invalidNavigation`, `invalidReference`, `invalidEntry` | regras de navegação, destino inexistente |
| `branchNotAllowed`, `invalidBranch` | ramificação fora de decisão ou para alternativa inexistente |
| `unreachable` | etapa inacessível a partir do início |
| `cycle` | ciclo não marcado com `allowLoop` |
| `noExit` | etapa a partir da qual não é possível concluir |
| avisos `noReferences`, `noInteraction` | qualidade editorial |

Será exigida (sem erros) antes de enviar para revisão e de publicar (Fase 5).

## Execução (`app/actions/education-player.ts`)

- `startExperienceAction(slug)`: confere o acesso no banco (`education_can_access_experience`
  com o cliente do usuário), retoma o progresso em andamento ou cria um novo na versão
  **publicada atual**, no bloco inicial.
- `submitBlockResponseAction(progressId, blockKey, response)`: só o dono do progresso, só a etapa
  atual, acesso reconferido (revogação vale no meio da experiência); lê o gabarito com
  service_role, corrige no servidor, grava `educationResponses` (tentativa numerada).
  - Pontuação e acerto enviados pelo navegador são recusados (schema estrito).
  - Com nova tentativa permitida, o gabarito **não** é revelado no 1º erro (só o comentário da
    alternativa escolhida); é revelado no acerto, sem nova tentativa ou a partir do 2º erro.
  - Decisões são definitivas (uma tentativa) e a escolha fica em `educationProgress.choices`.
- `advanceAction(progressId, fromBlockKey)`: exige resposta nas etapas interativas, relê a
  escolha do banco, resolve o próximo bloco no servidor e, no fim, conclui com a pontuação
  (média das **primeiras** tentativas, em %, privada ao aluno).
- Progresso fica preso à versão iniciada; se houver versão mais nova, o aluno é avisado e continua
  na antiga (a RLS da Fase 2 garante a leitura).

## Player (`components/education/player/*`)

Mostra a etapa atual, barra de progresso, comentário/explicação após a resposta e "Continuar".
Foco do teclado vai para a nova etapa; ordenação por botões subir/descer; associações por
`select`; pontos clicáveis são botões numerados; respeita `prefers-reduced-motion`.
Tela final com aproveitamento e opção de refazer.

## Testes

- `tests/education-engine.test.ts` (17): registro, schemas restritivos, correção de cada tipo,
  `accepts`, grafo (linear, ramificado, referência inválida, inacessível, ciclo, `allowLoop`,
  sem saída, gabarito incoerente), pontuação.
- `tests/education-player-actions.test.ts` (13): gabarito do banco, pontuação forjada recusada,
  revelação controlada, progresso de outro aluno, etapa fora de ordem, revogação no meio,
  decisão única e ramificação, conclusão e pontuação, início/retomada/versão não publicada.
  Usa `tests/helpers/fake-supabase.ts` (banco em memória; a RLS real é testada em SQL).
- `tests/education-player-ui.test.tsx` (8): interação dos blocos e texto sem HTML.
