# IL Educação — Relatório de execução (2026-12-07)

Execução autônoma agendada, sem supervisão. Escopo: Fase 1 + Fase 2 (Fase 3 só se as
anteriores estivessem concluídas, testadas **e enviadas**).

## ⚠️ Situação do envio (leia primeiro)

- Branch local: **`feature/il-educacao`** (criada a partir de `main` em `94f842d`).
- **O `git push` foi recusado pelo GitHub (HTTP 403)**: o Claude não tem acesso de escrita a
  `lookassessoria10-collab/portal-workshops-il` nesta conta ("repo_not_connected"). Não é um
  problema de nome de branch; nenhum outro nome funcionaria. Nada foi enviado ao GitHub.
- Para liberar: instalar o Claude GitHub App no repositório
  (https://github.com/apps/claude/installations/select_target) ou reconectar o GitHub em
  claude.ai → Configurações → Conectores. Depois, rodar `git push -u origin feature/il-educacao`.
- Para não perder o trabalho (o contêiner é descartável), um *git bundle* da branch foi enviado
  como arquivo nesta sessão. Para restaurar:
  `git fetch il-educacao.bundle feature/il-educacao:feature/il-educacao`.
- Como as fases não puderam ser enviadas, **a Fase 3 não foi iniciada** (regra 2 da execução).
- Commits: `46e447f` (Fase 1), `85b2d44` (Fase 2) e, em seguida, o commit deste relatório
  (o hash final aparece em `git log -1` da branch e na mensagem de entrega da sessão).

## Fase 1 — Auditoria e arquitetura ✅

- `docs/il-educacao/01-auditoria.md`: pilha, rotas, autenticação, migrações 001–006, storage,
  componentes reaproveitáveis, riscos, linha de base e checklist de comparação com a produção.
- `docs/il-educacao/02-arquitetura.md`: princípios, camadas, fluxo de dados e decisões.
- Achados principais:
  - `public.is_internal()` considera interno **qualquer** usuário com linha em `profiles` →
    alunos jamais podem ir para `profiles`. Toda a área educacional usa tabelas próprias.
  - Rotas `/educacao` e `/painel/educacao` não existem → sem conflito.
  - Identidade visual real: preto + dourado (`il-gold`) + fundos claros; não há vermelho.
  - Problemas preexistentes (não corrigidos, fora do escopo): possível redirecionamento aberto
    em `loginAction` (`next` começando com `//`); `loginAction` marca cookie de equipe para
    qualquer conta; `pnpm lint` quebrado no Next 16; `.env.example` citado no README não existe.

## Fase 2 — Banco, autenticação e permissões ✅ (exceto envio)

- `supabase/migrations/007_education_foundation.sql` (aditiva e idempotente): 20 tabelas
  `education*`, funções de autorização, fluxo editorial com imutabilidade por gatilho,
  convites com hash SHA-256 e limite de tentativas, acessos por benefícios, progresso fixado
  na versão, gabaritos isolados, auditoria própria, RLS + `revoke all` + grants mínimos,
  3 buckets próprios, termos iniciais marcados como rascunho jurídico e 4 categorias neutras.
- `lib/education/*`: permissões, acesso, máquina editorial, convites, contratos Zod, sessão.
- `app/actions/education-auth.ts`: cadastro (só e-mail e senha), login, recuperação, nova
  senha, saída, perfil + aceite de termos, preferências, pedido de exclusão, resgate de convite.
- `app/(public)/educacao/confirmar/route.ts`: confirmação de e-mail/recuperação (PKCE e token_hash).
- Testes: `tests/education-*.test.ts` (44 testes) e `supabase/tests/education_rls.test.sql`
  (93 verificações reais em PostgreSQL) com `scripts/test-education-db.sh` (`pnpm test:db`).
- Documentação: `03-banco-de-dados.md` (tabelas, diagrama, relações, storage, rollback) e
  `04-autenticacao-e-permissoes.md` (fluxos e matriz de permissões).

## Resultados de testes e build

| Verificação | Antes | Depois da Fase 2 |
| --- | --- | --- |
| `pnpm test` | 11 arquivos, 99 testes ✅ | 14 arquivos, 143 testes ✅ (99 anteriores sem regressão) |
| `npx tsc --noEmit` | ✅ | ✅ |
| `pnpm build` (variáveis fictícias) | ✅ 32 rotas | ✅ + `/educacao/confirmar` |
| `pnpm lint` | ❌ preexistente (`next lint` inexistente) | ❌ inalterado |
| `pnpm test:db` (PostgreSQL 16 local + stub do Supabase) | — | ✅ 93/93; 001→007 aplicadas e 007 reaplicada sem erro |

Os avisos `cookies was called outside a request scope` no stderr de `shift-registration.test.ts`
são preexistentes e não falham os testes.

O que o teste SQL comprova, entre outros: aluno não lê inscrições (nem a própria), respostas,
notas internas, contatos, `profiles`, `auditLogs`, configurações, modelos, audiência e
anúncios; não se insere em `profiles`; não altera o próprio status; não se concede papel nem
acesso premium; não grava progresso/pontuação; não lê gabaritos, rascunhos, convites ou dados
de outro aluno; revisor externo e editor educacional não acessam o portal; admin do portal não
vira editor educacional automaticamente; autor não aprova a própria versão; nem o servidor
altera versão publicada; progresso permanece na versão iniciada após nova publicação;
convites inválidos/expirados/revogados/esgotados/repetidos e limite de tentativas; expiração,
revogação e início futuro de acessos; suspensão bloqueia conteúdo; suporte interno continua
lendo inscrições normalmente.

## Decisões e justificativas

| Decisão | Justificativa |
| --- | --- |
| Tabelas próprias para perfis, papéis, categorias e auditoria | evitar elevação de privilégio via `is_internal()` e `auditLogs.actorId → profiles` |
| Admin do portal pode conceder papéis educacionais, mas não os tem implicitamente | *bootstrap* sem mistura de permissões |
| Gabaritos em tabela separada sem grant a visitantes | proteção no banco, não na consulta |
| Escrita de progresso/respostas só pelo servidor | correção e pontuação no servidor; aluno não altera nota |
| Estado editorial só por função + gatilhos de imutabilidade | nenhuma substituição silenciosa, nem por `service_role` |
| Cadastro em duas etapas (e-mail/senha → completar perfil) | dados mínimos e nenhum uso de `user_metadata` |
| Convites: token aleatório de 256 bits, só o hash no banco, uso único para inscrições | requisitos de segurança; vínculo ao workshop só por posse do link |
| Tabelas de produtos, biblioteca, desafios, eventos e feedback adiadas | criar estrutura quando a fase correspondente a usar |
| Publicação agendada adiada | precisa de job agendado; publicação imediata pela função |
| Sem vídeos no Storage | decidir infraestrutura de vídeo (Fase 7) sem contratar serviço |

## Limitações

- **Banco de produção não consultado** (sem credenciais, por regra). A produção pode divergir
  das migrações 001–006; a comparação deve ser feita por humano (checklist em `01-auditoria.md` §9).
- Validação das migrações em PostgreSQL 16 local com *stub* do Supabase (papéis, `auth.uid()`,
  `storage`), não em um projeto Supabase real. Supabase CLI indisponível no ambiente.
- Configurações do Supabase Auth (confirmação de e-mail, URLs de redirecionamento, modelos de
  e-mail, cadastro aberto) não verificadas.
- Backup/PITR da produção não verificado.
- Páginas de interface (`/educacao/entrar`, `/cadastro`, `/boas-vindas`, `/convite` etc.) ainda
  não existem: as Server Actions e redirecionamentos já apontam para elas (Fase 3).

## Riscos identificados

1. **Preview da Vercel × produção**: se as variáveis de *Preview* forem as de produção, o push
   desta branch gera um preview que usa o Supabase real. O código novo não executa migrações nem
   escreve dados sozinho, mas `/educacao/confirmar` e as ações usariam o Auth de produção
   (contas reais criadas por testes). Recomenda-se projeto Supabase separado para Preview antes
   do push, ou desativar previews automáticos dessa branch.
2. Aplicar a 007 em produção sem comparar o estado real do banco.
3. Modelos de e-mail do Supabase são compartilhados entre painel e área educacional.
4. Cadastro público aberto no Auth exige confirmação de e-mail e, de preferência, CAPTCHA.

## Itens que precisam de aprovação humana

- Liberar o acesso de escrita do Claude ao repositório (ou fazer o push manualmente).
- Textos de termos de uso e privacidade (há apenas rascunhos marcados como pendentes).
- Lista de profissões e campos do perfil (atual: nome, profissão, UF/cidade opcionais).
- Uso (ou não) de vermelho na identidade visual; o código atual usa preto e dourado.
- Configuração do Supabase Auth e de um projeto Supabase de staging/preview.
- Aplicação da 007 em qualquer banco real e concessão do primeiro `educationAdmin`.
- Infraestrutura de vídeo (Supabase Storage × serviço de streaming) e direitos de uso.
- Política de retenção e processo de exclusão de conta.

## Próximos passos sugeridos

- **Fase 3**: landing `/educacao` dentro do `PublicShell` com demonstração pública curta;
  item "IL Educação" no menu sem tirar o destaque de "Workshops"; páginas `entrar`, `cadastro`,
  `boas-vindas`, `nova-senha`, `convite`, `termos`, `privacidade`, `acesso-suspenso`,
  `sem-permissao`; grupo de rotas do aluno com `requireEducationStudent`; adicionar `/educacao`
  ao `sitemap`/`robots`.
- **Fase 4**: registro central de blocos (Zod por `blockType` + `schemaVersion`), validação de
  grafo (referências inválidas, ciclos, inacessíveis), correção no servidor lendo
  `educationBlockSecrets` com `service_role`, gravação de progresso/respostas.
- **Fase 5**: painel `/painel/educacao` (editor, revisão, publicação via funções SQL).
- **Fases 6–8**: migrações 008+ para produtos, desafios, biblioteca, eventos e feedback;
  métricas reaproveitando `components/internal/audience/*` e fuso America/Bahia.
- Corrigir os achados preexistentes (redirecionamento aberto no login, `pnpm lint`).

---

## Atualização de 2026-12-15 — Fase 3 (autorizada pelo responsável na sessão)

O responsável pediu para seguir mesmo com o push bloqueado. A Fase 3 foi implementada localmente
na mesma branch. Detalhes em `05-fase3-pagina-publica-e-area-do-aluno.md`.

- Landing `/educacao` com demonstração interativa neutra (comparador, decisão com feedback
  comentado, revelação progressiva); link "IL Educação" no menu e rodapé sem tirar o destaque
  de "Workshops".
- Páginas de conta: entrar (com recuperação), cadastro, nova senha, boas-vindas (perfil + termos),
  convite, termos, privacidade, acesso suspenso, sem permissão.
- Área do aluno `(education)`: início, experiências (por assunto), detalhe da experiência,
  meus estudos, favoritos e perfil (preferências e pedido de exclusão), com proteção por página.
- `PublicShell`: props `trackAudience` e `showExitIntent` (padrões preservam o comportamento
  atual); no celular estreito o cabeçalho mostra só o logo.

| Verificação | Resultado |
| --- | --- |
| `pnpm test` | 15 arquivos, **150 testes** ✅ |
| `npx tsc --noEmit` | ✅ |
| `pnpm build` | ✅ (17 rotas `/educacao*` novas) |
| `pnpm test:db` | ✅ 93/93 |
| Playwright (desktop + iPhone 13) | sem erros de console, sem rolagem horizontal; `/educacao/inicio` sem sessão → `/educacao/entrar` |

Pendências novas para aprovação: textos da landing (descrição de formatos e do acesso),
lista de profissões, ocultação do texto "IL Distribuidora" no cabeçalho em telas < 420 px.

Envio: o push continua recusado (403). Restaurar do bundle enviado na sessão e fazer o push
manualmente, ou liberar o Claude GitHub App no repositório.

---

## Atualização de 2026-12-15 — envio liberado e Fase 4 (motor de experiências)

- Acesso ao GitHub reconectado pelo responsável; a branch `feature/il-educacao` foi enviada
  com as Fases 1–3. ⚠️ Conferir se o preview automático da Vercel usa variáveis de produção.
- Fase 4 concluída (detalhes em `06-motor-de-experiencias.md`): registro central de 13 tipos de
  bloco com Zod, separação props × gabarito, validação do grafo (referências, ciclos,
  inacessíveis, sem saída), correção e navegação no servidor, progresso preso à versão,
  player acessível integrado à página da experiência.

| Verificação | Resultado |
| --- | --- |
| `pnpm test` | 18 arquivos, **188 testes** ✅ |
| `npx tsc --noEmit` / `pnpm build` | ✅ |
| `pnpm test:db` | ✅ 93/93 |
| Verificação visual dos blocos (página temporária, removida) | sem erros de console |

Decisões para aprovação: pontuação final = média das primeiras tentativas (privada); gabarito
revelado no acerto ou a partir do 2º erro; decisões ramificadas são definitivas.
Próximo: Fase 5 (editor administrativo e revisão técnica no painel), usando `validateExperience`
como bloqueio para envio à revisão e publicação.

---

## Atualização de 2026-12-15 — Fase 5 (editor administrativo e revisão técnica)

Detalhes e manual em `07-editor-e-revisao-tecnica.md`.

- Painel `/painel/educacao` (visão geral, experiências, editor, fila de revisão, mídias) com
  moldura própria, acessível a revisores externos sem perfil interno; link no menu do portal.
- Editor visual sem JSON: 13 tipos de bloco com formulários gerados, gabarito em área protegida,
  navegação/ramificações por seleção, posicionamento de pontos clicando na imagem, verificação ao
  vivo, prévia com o motor real, salvamento atômico com controle de edição simultânea.
- 8 modelos iniciais editáveis (apenas marcadores "[Substituir: …]"), duplicação de experiência,
  nova versão a partir da publicada, configurações (acesso, assunto, patrocínio, ocultar).
- Fluxo de revisão com bloqueio por erros de verificação, revisor ≠ autor, publicação só por
  administrador educacional, histórico e auditoria.
- Migração **008** (aditiva): `education_save_draft` (security invoker) e `education_write_audit`.

| Verificação | Resultado |
| --- | --- |
| `pnpm test` | 19 arquivos, **205 testes** ✅ |
| `npx tsc --noEmit` / `pnpm build` | ✅ |
| `pnpm test:db` | ✅ **106/106** (93 da 007 + 13 da 008) |
| Playwright (editor e prévia com dados fictícios, página temporária removida) | sem erros de console |

Pendências para aprovação: gestão de papéis por tela (hoje via SQL); publicação agendada;
aprovação de mídias (campo de revisão técnica existe, falta a tela de aprovação).
Aplicar 007 e 008 em banco real continua dependendo de autorização.

---

## Atualização de 2026-12-15 — Fase 6 (experiências demonstrativas)

Detalhes em `08-experiencias-demonstrativas.md`.

- Cinco experiências completas do ponto de vista funcional (consultório virtual com ramificação,
  laboratório de materiais fictícios com comparação e animação, exploração em camadas com
  identificação visual, linha do tempo simulada, desafio visual), importáveis pelo painel
  **como rascunho** — dependem de revisão técnica e publicação humana.
- Três novos blocos: exploração por camadas, animação por quadros e identificação visual
  (correção no servidor, acessível pelo teclado). Motor com 16 tipos.
- Ilustrações SVG próprias e neutras em `public/educacao/demo/`.
- Correção de layout no celular (associação alargava o cartão).

| Verificação | Resultado |
| --- | --- |
| `pnpm test` | 20 arquivos, **219 testes** ✅ |
| `npx tsc --noEmit` / `pnpm build` | ✅ |
| `pnpm test:db` | ✅ 106/106 |
| Playwright (iPhone 13) | 5 demos percorridas até o fim na prévia, sem erros e sem rolagem horizontal |

Pendências para aprovação: textos das demos (condutas profissionais gerais escritas como
demonstração), substituição do esquema de marcadores por atlas licenciado, nível de acesso
das demos (gratuito por padrão).
