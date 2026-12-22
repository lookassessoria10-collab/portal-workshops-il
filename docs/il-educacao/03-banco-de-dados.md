# IL Educação — Banco de dados (migração 007)

Arquivo: `supabase/migrations/007_education_foundation.sql`. Somente aditiva e idempotente
(foi aplicada duas vezes seguidas no teste local sem erro).

## Tabelas criadas e necessidade

| Tabela | Por que existe | Quem lê | Quem escreve |
| --- | --- | --- | --- |
| `educationProfiles` | perfil do aluno, separado de `profiles` | o próprio aluno; admin educacional | aluno (colunas não sensíveis); servidor (status) |
| `educationStaffRoles` | papéis `educationAdmin`, `educationEditor`, `technicalReviewer` | o próprio; admins | admin educacional ou admin do portal |
| `educationTermsVersions` | versões de termos/privacidade | todos (vigentes) | migração/servidor |
| `educationTermsAcceptances` | registro da versão aceita | o próprio; admin educacional | função `education_accept_terms` |
| `educationCategories` | assuntos educacionais | todos (ativas) | editores |
| `educationMedia` | metadados de imagens, vídeos externos e PDFs (licença, crédito, simulação, sintético, revisão técnica) | equipe | editores |
| `educationExperiences` | identidade estável (slug, tipo, categoria, nível de acesso, versão atual) | catálogo publicado; equipe | editores (exceto `currentVersionId`) |
| `educationExperienceWorkshops` | vínculo N:N com `workshops` | equipe | editores |
| `educationExperienceVersions` | metadados versionados + estado editorial + autoria/revisão/publicação | metadados publicados; equipe | editores em rascunho; estado só por função |
| `educationBlocks` | sequência de blocos tipados (`props` e `navigation` em JSONB validados por Zod) | quem tem acesso; equipe | editores em rascunho |
| `educationBlockSecrets` | gabaritos, feedback por alternativa, regras de pontuação | **equipe e servidor apenas** | editores em rascunho |
| `educationReviews` | histórico de envio/revisão/aprovação/publicação | equipe | função de transição |
| `educationInvitations` | convites (hash SHA-256, validade, usos, origem, workshop, inscrição alvo, escopo e duração do acesso, coorte do piloto) | admin educacional | admin educacional; contador só pela função |
| `educationAccessGrants` | benefícios: gratuito/premium/temporário/por workshop/manual/assinatura/patrocínio | o próprio; admin | admin (manual/workshop/patrocínio); função (convite) |
| `educationInvitationRedemptions` | quem resgatou qual convite (liga a conta ao workshop **somente** via convite) | o próprio; admin | função |
| `educationInvitationAttempts` | limite de tentativas de resgate (10 falhas/15 min) | ninguém via API | função |
| `educationProgress` | progresso fixado na versão (bloco atual, visitados, escolhas, pontuação) | o próprio | **servidor** |
| `educationResponses` | respostas por bloco, correção e tentativa | o próprio | **servidor** |
| `educationFavorites` | favoritos | o próprio | o próprio (só de experiências visíveis) |
| `educationAuditLogs` | auditoria educacional (ator em `auth.users`) | admin educacional | funções/servidor |

Adiadas para as fases em que serão usadas (para não criar estrutura sem uso):
`educationProducts` (Fase 6, laboratório), biblioteca de vídeos (Fase 7),
`educationChallenges`/agenda de desafios (Fase 6), `educationEvents` e `educationFeedback`
(Fase 8, métricas e piloto).

## Diagrama (relações principais)

```mermaid
erDiagram
  auth_users ||--o| profiles : "equipe interna (existente)"
  auth_users ||--o| educationProfiles : "aluno"
  auth_users ||--o{ educationStaffRoles : "equipe educacional"
  educationCategories ||--o{ educationExperiences : ""
  educationExperiences ||--o{ educationExperienceVersions : "versões"
  educationExperiences }o--o| educationExperienceVersions : "currentVersionId"
  educationExperiences ||--o{ educationExperienceWorkshops : ""
  workshops ||--o{ educationExperienceWorkshops : "existente"
  instructors ||--o{ educationExperienceVersions : "autor (existente)"
  educationExperienceVersions ||--o{ educationBlocks : ""
  educationBlocks ||--o| educationBlockSecrets : "gabarito"
  educationExperienceVersions ||--o{ educationReviews : ""
  educationMedia ||--o{ educationExperienceVersions : "capa"
  workshops ||--o{ educationInvitations : ""
  registrations ||--o{ educationInvitations : "alvo (interno)"
  educationInvitations ||--o{ educationInvitationRedemptions : ""
  educationInvitations ||--o{ educationAccessGrants : ""
  auth_users ||--o{ educationAccessGrants : ""
  auth_users ||--o{ educationProgress : ""
  educationExperienceVersions ||--o{ educationProgress : "versão fixada"
  educationProgress ||--o{ educationResponses : ""
  auth_users ||--o{ educationFavorites : ""
  auth_users ||--o{ educationTermsAcceptances : ""
  educationTermsVersions ||--o{ educationTermsAcceptances : ""
```

## Relação com as tabelas existentes

- **Nenhuma tabela existente é alterada.** Apenas novas chaves estrangeiras *partindo* das novas
  tabelas para `workshops`, `registrations`, `instructors` e `auth.users`.
- `registrations` nunca é lida pelo aluno. O vínculo conta↔workshop nasce do resgate do convite
  (posse do link enviado ao canal do participante), nunca por coincidência de nome/e-mail/telefone.
- `categories`, `auditLogs` e `profiles` não são usadas (motivos em `02-arquitetura.md`).

## Regras garantidas pelo banco

- Estado editorial só muda por `education_transition_version()`; `UPDATE` direto é recusado
  por gatilho — inclusive para `service_role`.
- Versões e blocos `inReview`/`approved`/`published`/`archived` são imutáveis (gatilho).
  Alterar conteúdo publicado = `education_create_version_from()` → nova versão rascunho.
- O autor não aprova a própria versão; pedido de ajuste exige justificativa.
- Exceção (009): admin educacional com `educationStaffRoles.canPublishDirectly` publica sem revisão.
  A permissão é por pessoa, só muda direto no banco, e a publicação fica registrada como "sem revisão".
- Ao publicar, a versão anterior vira `archived`, mas continua visível a quem já tem progresso nela.
- Uma única versão "em trabalho" por experiência (índice único parcial).
- Um único progresso `inProgress` por aluno e experiência.
- Benefícios validam início, expiração e revogação em SQL (`education_user_has_grant`).

## Funções

| Função | Tipo | Executável por |
| --- | --- | --- |
| `education_has_role`, `education_is_staff`, `education_can_edit`, `education_is_admin`, `education_is_active_student` | definer, leitura | anon, authenticated (usadas em políticas) |
| `education_can_access_experience`, `education_can_see_version`, `education_can_read_version_content`, `education_version_is_editable` | definer, leitura | idem |
| `education_user_has_grant(user, exp)` | definer | **somente service_role** (consulta acessos de qualquer usuário) |
| `education_transition_version`, `education_create_version_from` | definer, escrita | authenticated (checam papel internamente) |
| `education_accept_terms`, `education_has_accepted_current_terms`, `education_redeem_invitation`, `education_request_account_deletion` | definer | authenticated |

## Storage

| Bucket | Público | Limite | Tipos | Uso |
| --- | --- | --- | --- | --- |
| `education-public` | sim | 5 MB | jpeg/png/webp | capas autorizadas para divulgação |
| `education-protected` | não | 10 MB | jpeg/png/webp | imagens educacionais e recursos de simulação |
| `education-materials` | não | 20 MB | pdf | materiais complementares |

SVG não é aceito (pode conter script). Alunos não têm política de leitura nos buckets privados:
o servidor valida o acesso e gera URL assinada de curta duração (Fase 4/7). Isso não impede que
um usuário autorizado copie ou grave o conteúdo exibido. Vídeos não vão para o Storage por ora
(decisão de infraestrutura pendente; ver relatório).

## Como testar localmente

```bash
pnpm test:db   # requer PostgreSQL local (createdb/psql); NUNCA apontar para o Supabase
```

O script cria um banco descartável, aplica `supabase/tests/00_supabase_stub.sql` (papéis
`anon`/`authenticated`/`service_role`, `auth.uid()`, `storage.*`), as migrações 001→007,
`storage.sql`, reaplica a 007 (idempotência) e executa `supabase/tests/education_rls.test.sql`
(93 verificações). O stub não é o Supabase real: confirme também em um projeto Supabase de
testes antes da produção.

## Aplicação em produção (quando aprovado)

1. Backup/PITR confirmado no painel do Supabase.
2. Rodar as consultas da seção 9 de `01-auditoria.md` e comparar com o repositório.
3. Aplicar 007 primeiro em um projeto Supabase de *staging*; rodar o checklist de segurança.
4. Aplicar 007 em produção pelo SQL Editor (transação única).
5. Conceder o primeiro `educationAdmin` (como admin do portal, pelo SQL Editor):
   `insert into public."educationStaffRoles" ("userId", role) values ('<uuid>', 'educationAdmin');`

## Rollback

A versão atual do portal não depende de nenhum objeto da 007, então reverter o código basta
para desligar a área educacional. Para remover os objetos (perde dados educacionais —
**exportar antes**):

```sql
begin;
drop table if exists public."educationResponses", public."educationProgress", public."educationFavorites",
  public."educationInvitationRedemptions", public."educationInvitationAttempts", public."educationAccessGrants",
  public."educationInvitations", public."educationReviews", public."educationBlockSecrets", public."educationBlocks",
  public."educationExperienceWorkshops" cascade;
update public."educationExperiences" set "currentVersionId" = null;
drop table if exists public."educationExperienceVersions", public."educationExperiences", public."educationMedia",
  public."educationCategories", public."educationTermsAcceptances", public."educationTermsVersions",
  public."educationStaffRoles", public."educationProfiles", public."educationAuditLogs" cascade;
drop function if exists public.education_redeem_invitation(text), public.education_transition_version(uuid, text, text),
  public.education_create_version_from(uuid), public.education_accept_terms(uuid),
  public.education_has_accepted_current_terms(), public.education_request_account_deletion(),
  public.education_can_read_version_content(uuid), public.education_can_see_version(uuid),
  public.education_can_access_experience(uuid), public.education_user_has_grant(uuid, uuid),
  public.education_version_is_editable(uuid), public.education_is_active_student(), public.education_is_admin(),
  public.education_can_edit(), public.education_is_staff(), public.education_has_role(text[]),
  public.education_guard_block(), public.education_guard_version(), public.education_in_transition(),
  public.education_touch_updated_at();
drop policy if exists "education public files read" on storage.objects;
drop policy if exists "education staff files read" on storage.objects;
drop policy if exists "education editors files insert" on storage.objects;
drop policy if exists "education editors files update" on storage.objects;
drop policy if exists "education editors files delete" on storage.objects;
-- Buckets: esvaziar pelo painel do Supabase antes de remover education-public/protected/materials.
commit;
```

Contas criadas no Auth por alunos permanecem em `auth.users` e não têm acesso ao painel.
