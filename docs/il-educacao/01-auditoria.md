# IL Educação — Fase 1: auditoria do repositório e plano técnico

Data: 2026-12-07 · Branch: `feature/il-educacao` (criada a partir de `main` em `94f842d`).

> **Limitação importante:** esta auditoria foi feita **somente a partir do repositório**
> (`supabase/migrations/001` a `006`, `supabase/storage.sql`, código e documentação).
> O banco de produção do Supabase **não foi consultado** (não há credenciais nesta execução,
> por decisão de segurança). A produção pode divergir do repositório: migrações aplicadas
> manualmente, políticas criadas pelo painel do Supabase, buckets alterados, configurações de
> Auth (cadastro aberto, confirmação de e-mail, modelos de e-mail) e grants padrão. Antes de
> aplicar a migração 007 em qualquer ambiente real, faça a comparação descrita na seção 9.

## 1. Pilha encontrada

| Item | Versão / uso |
| --- | --- |
| Next.js | 16.2.12, App Router, Turbopack, Server Components e Server Actions (`bodySizeLimit` 12 MB) |
| React | `latest` no `package.json` (19.x resolvido pelo lockfile) |
| TypeScript | 5.9, `tsc --noEmit` sem erros |
| Estilo | Tailwind 3.4 com tokens `il.*` (ouro `#c9a46a`, preto `#111111`, papel `#fbfaf8`…) e classes de "vidro" (`lg-panel`, `lg-dark`, `lg-sheen`, `lg-ambient`) em `app/globals.css` |
| Dados | Supabase (`@supabase/ssr` 0.7, `@supabase/supabase-js` 2.x), PostgreSQL |
| Validação | Zod 4, React Hook Form 7 |
| Gráficos | Recharts 3 (audiência e anúncios) |
| Testes | Vitest 3 + jsdom + Testing Library; 11 arquivos, 99 testes |
| Deploy | Vercel (`vercel.json`: `pnpm install` / `pnpm build`); doc alternativa para HostGator |

Observação de identidade visual: a especificação fala em "vermelho, preto e branco", mas o
código atual usa **preto + dourado (`il-gold`) + fundos claros**, sem vermelho institucional.
A IL Educação seguirá os tokens existentes; a inclusão de um vermelho fica **pendente de
aprovação** (ver relatório).

## 2. Rotas e grupos

```
app/
  (public)/            página inicial, /workshops, /workshops/[slug], /workshops/[slug]/inscricao,
                       /inscricao-recebida/[protocol], /politica-de-privacidade
  (internal)/          /login e /painel/** (workshops, inscrições, relatórios, anúncios,
                       configurações, audiência/exportar, sem-permissao) — layout force-dynamic
  actions/             Server Actions: auth, admin, ads, campaigns, public-registration,
                       registration-status, admin-assisted-registration
  api/                 /api/anuncios/[id], /api/audience, /api/health
  robots.ts, sitemap.ts
```

Não existe `/educacao` nem `/painel/educacao` → **sem conflito** com as rotas sugeridas.
Não existe `middleware.ts`/`proxy.ts`: a sessão do Supabase é lida em cada Server Component
via `createSupabaseServerClient()` (cookies), sem renovação centralizada de token.

## 3. Autenticação e permissões atuais

- `lib/supabase/server.ts`: `createSupabaseServerClient()` (chave publicável + cookies do
  usuário, sujeito a RLS) e `createSupabaseAdminClient()` (service role, ignora RLS, só servidor).
  O admin client é usado em ~57 pontos (consultas internas, auditoria, audiência, anúncios).
- `lib/auth.ts`: `getCurrentProfile()` usa `auth.getUser()` (validado no servidor) e busca
  `profiles`; `requireProfile(permission)` redireciona para `/login` ou `/painel/sem-permissao`.
- `lib/domain/permissions.ts`: papéis `admin | editor | support | readOnly` e 11 permissões.
- No banco: `is_internal()` = existe perfil ativo em `profiles` para `auth.uid()`;
  `current_profile_role()` e `is_admin()`. **Toda política interna depende de `is_internal()`**.

**Conclusão crítica:** qualquer linha em `profiles` torna o usuário "interno" e abre leitura de
inscrições, notas internas, contatos etc. Por isso alunos **nunca** podem ser inseridos em
`profiles`. A IL Educação usa o mesmo Supabase Auth, mas tabelas, funções e papéis próprios.

Achados preexistentes (não corrigidos nesta execução, apenas registrados):

1. `loginAction` aceita `next` que comece com `/`; um valor como `//exemplo.com` pode gerar
   redirecionamento aberto. Recomenda-se validar `next.startsWith("/") && !next.startsWith("//")`.
2. `loginAction` marca o cookie de equipe (exclusão da audiência) para qualquer conta que
   autentique em `/login`, inclusive uma futura conta de aluno. O login educacional terá ação
   própria e não define esse cookie.
3. Se o cadastro público do Supabase Auth estiver habilitado em produção, qualquer pessoa já
   pode criar um usuário Auth hoje; isso é inofensivo para o painel (sem linha em `profiles`),
   mas precisa ser verificado no painel do Supabase antes de abrir o cadastro educacional
   (exigir confirmação de e-mail).
4. `pnpm lint` falha: `next lint` foi removido no Next 16 ("Invalid project directory … /lint").
5. O README cita `.env.example`, que não existe no repositório.

## 4. Banco de dados (segundo as migrações)

| Migração | Conteúdo |
| --- | --- |
| 001 | 16 tabelas (`profiles`, `units`, `venues`, `instructors`, `categories`, `workshops`, `workshopInstructors`, `formFields`, `registrations`, `registrationAnswers`, `registrationStatusHistory`, `contactLogs`, `internalNotes`, `messageTemplates`, `auditLogs`, `appSettings`), índices, RLS em todas, funções `current_profile_role/is_internal/is_admin` (security definer), políticas e seeds |
| 002 | capa de workshop (path/dimensões/alt), campos extras de inscrição, limite do bucket de capas |
| 003 | `unitName`/`locationName` em texto livre |
| 004 | turnos (`shiftSelectionEnabled`, `shiftOptions` jsonb) e `selectedShift` |
| 005 | audiência: 7 tabelas `portalAudience*`, `revoke all` de anon/authenticated, funções definer com `grant execute` explícito, relatórios e limpeza |
| 006 | anúncios: `adCampaigns`, `adDailyStats`, bucket público `ad-creatives`, funções de evento/relatório |
| `storage.sql` | buckets `workshop-covers` (público) e `internal-exports` (privado) e políticas |

Padrões a preservar: nomes de tabela/coluna em **camelCase entre aspas**, funções em
**snake_case**, migrações aditivas com `if not exists`, `revoke all … from anon, authenticated`
seguido de grants explícitos (padrão das migrações 005/006), funções `security definer` com
`set search_path = public`.

Observações:
- `auditLogs."actorId"` referencia `profiles(id)`: revisores externos e alunos não têm perfil
  interno, então ações educacionais não cabem bem nessa tabela → `educationAuditLogs` própria.
- `categories` é a taxonomia dos workshops; usar a mesma tabela para assuntos educacionais
  misturaria semânticas do catálogo público → `educationCategories` própria.
- `instructors` é pública para leitura quando ativa → reutilizável como autor/especialista.
- As tabelas da 001 não revogam os grants padrão do Supabase para `anon`/`authenticated`;
  a proteção é exclusivamente RLS. Correto, mas qualquer política permissiva futura vira
  exposição direta.

## 5. Funcionalidades existentes reaproveitáveis

| Área | Onde | Reuso na IL Educação |
| --- | --- | --- |
| Shells visuais | `components/public/public-shell.tsx`, `components/internal/internal-shell.tsx` | Landing pública dentro do `PublicShell`; painel educacional dentro do `InternalShell` (novo item de menu) |
| UI básica | `components/ui/button.tsx`, `components/ui/field.tsx` | Formulários de cadastro/login |
| Cartões de métrica, filtros, gráfico, CSV | `components/internal/metric-card.tsx`, `components/internal/audience/*`, `lib/audience/csv.ts`, `lib/audience/periods.ts` | Métricas educacionais (Fase 8), mesmo padrão e fuso `America/Bahia` |
| Anúncios | `lib/ads/placements.ts`, `adCampaigns` | Divulgar a IL Educação apontando `targetUrl` para `/educacao` — **sem alteração de código** |
| Campanhas | `lib/domain/campaigns.ts`, `messageTemplates` | Modelo "Convite IL Educação" com link do convite; envio continua **manual** (WhatsApp aberto pela equipe; o sistema não envia mensagens) |
| Workshops / inscrições | `workshops`, `registrations` | Convites gerados para inscrições selecionadas; vínculo conta↔workshop **somente** após resgate de convite (nunca por coincidência de e-mail/telefone) |
| Instrutores | `instructors` | Autor/especialista das experiências (`authorInstructorId`) |
| Auditoria | padrão de `auditLogs` | Replicado em `educationAuditLogs` |
| Upload de capa | `components/internal/workshop-cover-upload.tsx`, `lib/images/dimensions.ts` | Base para upload de mídias educacionais (Fase 5) |

## 6. Riscos de integração

1. **Elevação de privilégio** via `profiles` → mitigado por tabelas próprias e testes SQL que
   provam que um aluno não lê `registrations`, `internalNotes`, `profiles`, `auditLogs` etc.
2. **Preview da Vercel apontando para produção**: se as variáveis de ambiente de *Preview* forem
   as mesmas de *Production*, o push desta branch pode gerar um preview que lê o banco real
   (o código novo não executa migrações, mas páginas novas consultariam tabelas que ainda não
   existem e falhariam). Recomenda-se um projeto Supabase separado para Preview.
3. **Divergência produção × repositório** (seção 9).
4. **Gabaritos** vazando ao navegador → tabela separada `educationBlockSecrets` sem nenhum
   grant para `anon`/`authenticated`; correção no servidor.
5. **Versões publicadas alteradas silenciosamente** → bloqueio no banco: blocos e conteúdo só
   são editáveis em versões `draft`/`changesRequested`; mudanças de estado apenas por função.
6. **Conteúdo jurídico/clínico**: termos, privacidade e conteúdo técnico exigem aprovação
   humana; a migração cria apenas versões de termos marcadas como rascunho.

## 7. Plano técnico (resumo)

- **Mesmo Supabase Auth**, perfis educacionais em `educationProfiles`, papéis de equipe em
  `educationStaffRoles` (`educationAdmin`, `educationEditor`, `technicalReviewer`), aluno =
  perfil educacional ativo. Nenhuma função educacional consulta ou altera `profiles`.
- **Acesso por benefícios** (`educationAccessGrants`): vários acessos simultâneos, início,
  expiração e revogação validados no banco e no servidor; independente de gateway de pagamento.
- **Convites** com token aleatório de 256 bits, armazenado só como SHA-256; resgate por função
  `security definer` com bloqueio de linha, limite de usos, expiração, revogação e limite de
  tentativas.
- **Experiências versionadas**: `educationExperiences` → `educationExperienceVersions` →
  `educationBlocks` (props públicas em JSONB validado por Zod) + `educationBlockSecrets`
  (gabaritos). Progresso fixado na versão.
- **Eventos e métricas** em tabelas próprias, sem tocar na audiência atual.
- Rotas: `app/(public)/educacao` (landing e páginas públicas), grupo próprio para a área do
  aluno e `app/(internal)/painel/educacao` para o painel.

Detalhes: `02-arquitetura.md`, `03-banco-de-dados.md`, `04-autenticacao-e-permissoes.md`.

## 8. Linha de base (antes de qualquer alteração)

| Verificação | Resultado |
| --- | --- |
| `pnpm install` | ok |
| `pnpm test` | 11 arquivos, **99 testes aprovados** |
| `pnpm build` (variáveis fictícias) | ok, 32 rotas |
| `npx tsc --noEmit` | ok |
| `pnpm lint` | **falha preexistente** (`next lint` inexistente no Next 16) |
| Ambiente isolado | PostgreSQL 16 local disponível no contêiner (usado para validar migrações com um *stub* do Supabase); Docker presente, Supabase CLI ausente |
| Backup/restauração do banco real | não verificável nesta execução — confirmar no painel do Supabase (PITR/backups diários) antes de aplicar 007 |

## 9. Checklist de comparação com a produção (somente leitura, a executar por humano)

```sql
-- tabelas e colunas
select table_name, column_name, data_type from information_schema.columns
 where table_schema = 'public' order by 1, ordinal_position;
-- políticas
select schemaname, tablename, policyname, cmd, roles, qual, with_check from pg_policies
 where schemaname in ('public','storage') order by 1,2,3;
-- funções
select proname, prosecdef, proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' order by 1;
-- buckets
select id, public, file_size_limit, allowed_mime_types from storage.buckets;
-- nenhuma tabela "education*" deve existir antes da 007
select tablename from pg_tables where schemaname = 'public' and tablename ilike 'education%';
```
