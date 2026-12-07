-- 007 · IL Educação — fundação (perfis, papéis, termos, conteúdo versionado, acessos,
--        convites, progresso, respostas, favoritos e auditoria educacional)
--
-- Migração SOMENTE ADITIVA:
--   * cria tabelas com prefixo "education", funções com prefixo education_ e três buckets;
--   * não altera, renomeia nem remove tabelas, colunas, políticas ou dados existentes;
--   * não insere nada em "profiles" e nenhuma função daqui escreve em "profiles".
--
-- Separação de privilégios: uma conta educacional (linha em "educationProfiles") NÃO torna o
-- usuário "interno" (public.is_internal() continua olhando apenas "profiles"). Papéis da
-- equipe educacional ficam em "educationStaffRoles" e não concedem acesso ao painel atual.
--
-- Escritas sensíveis (progresso, respostas, pontuação) não têm grant para alunos: são feitas
-- pelo servidor (service_role) depois de validar sessão e acesso. Gabaritos ficam em
-- "educationBlockSecrets", sem nenhum grant para anon/authenticated.
--
-- Rollback: ver docs/il-educacao/03-banco-de-dados.md (remove apenas objetos education*).

-- ---------------------------------------------------------------------------------------
-- Utilitário: updatedAt
-- ---------------------------------------------------------------------------------------
create or replace function public.education_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new."updatedAt" := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------------------
-- Perfis educacionais (independentes de "profiles")
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationProfiles" (
  id uuid primary key references auth.users(id) on delete cascade,
  "fullName" text not null check (char_length(trim("fullName")) between 3 and 120),
  profession text not null check (char_length(trim(profession)) between 2 and 80),
  state text check (state is null or state ~ '^[A-Z]{2}$'),
  city text check (city is null or char_length(city) <= 80),
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  "marketingOptInAt" timestamptz,
  status text not null default 'active' check (status in ('active','suspended','revoked')),
  "statusReason" text,
  "statusChangedAt" timestamptz,
  "statusChangedBy" uuid references auth.users(id) on delete set null,
  "deletionRequestedAt" timestamptz,
  "lastSeenAt" timestamptz,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create index if not exists "educationProfiles_status_idx" on public."educationProfiles" (status);

drop trigger if exists "educationProfiles_touch" on public."educationProfiles";
create trigger "educationProfiles_touch" before update on public."educationProfiles"
  for each row execute function public.education_touch_updated_at();

-- ---------------------------------------------------------------------------------------
-- Papéis da equipe educacional (separados de profiles.role)
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationStaffRoles" (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('educationAdmin','educationEditor','technicalReviewer')),
  "displayName" text,
  "isActive" boolean not null default true,
  "grantedBy" uuid references auth.users(id) on delete set null,
  "grantedAt" timestamptz not null default now(),
  "revokedAt" timestamptz,
  "revokedBy" uuid references auth.users(id) on delete set null,
  unique ("userId", role)
);

create index if not exists "educationStaffRoles_user_idx" on public."educationStaffRoles" ("userId") where "isActive";

-- ---------------------------------------------------------------------------------------
-- Funções de autorização educacionais
-- ---------------------------------------------------------------------------------------
create or replace function public.education_has_role(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public."educationStaffRoles" r
    where r."userId" = auth.uid() and r."isActive" and r."revokedAt" is null and r.role = any(p_roles)
  )
$$;

create or replace function public.education_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.education_has_role(array['educationAdmin','educationEditor','technicalReviewer'])
$$;

create or replace function public.education_can_edit()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.education_has_role(array['educationAdmin','educationEditor'])
$$;

create or replace function public.education_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.education_has_role(array['educationAdmin'])
$$;

create or replace function public.education_is_active_student()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public."educationProfiles" p where p.id = auth.uid() and p.status = 'active'
  )
$$;

-- ---------------------------------------------------------------------------------------
-- Termos de uso e privacidade (versões e aceites)
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationTermsVersions" (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('terms','privacy')),
  version text not null,
  title text not null,
  content text not null,
  "isCurrent" boolean not null default false,
  "legalApprovalStatus" text not null default 'pending' check ("legalApprovalStatus" in ('pending','approved')),
  "publishedAt" timestamptz not null default now(),
  "createdAt" timestamptz not null default now(),
  unique (kind, version)
);

create unique index if not exists "educationTermsVersions_current_idx"
  on public."educationTermsVersions" (kind) where "isCurrent";

create table if not exists public."educationTermsAcceptances" (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references auth.users(id) on delete cascade,
  "termsVersionId" uuid not null references public."educationTermsVersions"(id),
  "acceptedAt" timestamptz not null default now(),
  unique ("userId", "termsVersionId")
);

-- ---------------------------------------------------------------------------------------
-- Categorias educacionais (assuntos) — separadas das categorias de workshops
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationCategories" (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  "displayOrder" integer not null default 1,
  "isActive" boolean not null default true,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

drop trigger if exists "educationCategories_touch" on public."educationCategories";
create trigger "educationCategories_touch" before update on public."educationCategories"
  for each row execute function public.education_touch_updated_at();

-- ---------------------------------------------------------------------------------------
-- Mídias (metadados; arquivos nos buckets education-*)
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationMedia" (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('image','video','animation','document')),
  bucket text check (bucket is null or bucket in ('education-public','education-protected','education-materials')),
  "storagePath" text,
  "externalUrl" text check ("externalUrl" is null or "externalUrl" ~ '^https://'),
  "mimeType" text,
  "sizeBytes" bigint check ("sizeBytes" is null or "sizeBytes" > 0),
  width integer,
  height integer,
  "altText" text,
  credit text,
  license text,
  "isSimulation" boolean not null default false,
  "isSynthetic" boolean not null default false,
  "technicalReviewStatus" text not null default 'pending' check ("technicalReviewStatus" in ('pending','approved','rejected')),
  "createdBy" uuid references auth.users(id) on delete set null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  constraint "educationMedia_location" check (("storagePath" is not null and bucket is not null) or "externalUrl" is not null)
);

drop trigger if exists "educationMedia_touch" on public."educationMedia";
create trigger "educationMedia_touch" before update on public."educationMedia"
  for each row execute function public.education_touch_updated_at();

-- ---------------------------------------------------------------------------------------
-- Experiências, versões e blocos
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationExperiences" (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind text not null check (kind in ('simulatedCase','anatomy','productLab','visualChallenge','interactiveLesson','commentedWorkshop','technologyComparison','timeline')),
  "categoryId" uuid references public."educationCategories"(id),
  "accessLevel" text not null default 'free' check ("accessLevel" in ('public','free','premium')),
  "currentVersionId" uuid,
  "isSponsored" boolean not null default false,
  "sponsorNote" text,
  "createdBy" uuid references auth.users(id) on delete set null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "archivedAt" timestamptz
);

create index if not exists "educationExperiences_category_idx" on public."educationExperiences" ("categoryId");

drop trigger if exists "educationExperiences_touch" on public."educationExperiences";
create trigger "educationExperiences_touch" before update on public."educationExperiences"
  for each row execute function public.education_touch_updated_at();

create table if not exists public."educationExperienceWorkshops" (
  "experienceId" uuid not null references public."educationExperiences"(id) on delete cascade,
  "workshopId" uuid not null references public.workshops(id) on delete cascade,
  "createdAt" timestamptz not null default now(),
  primary key ("experienceId", "workshopId")
);

create table if not exists public."educationExperienceVersions" (
  id uuid primary key default gen_random_uuid(),
  "experienceId" uuid not null references public."educationExperiences"(id) on delete cascade,
  "versionNumber" integer not null check ("versionNumber" > 0),
  "basedOnVersionId" uuid references public."educationExperienceVersions"(id) on delete set null,
  "editorialStatus" text not null default 'draft'
    check ("editorialStatus" in ('draft','inReview','changesRequested','approved','published','archived')),
  title text not null check (char_length(trim(title)) between 3 and 160),
  summary text,
  "learningObjective" text,
  difficulty text not null default 'introductory' check (difficulty in ('introductory','intermediate','advanced')),
  "estimatedMinutes" integer check ("estimatedMinutes" is null or "estimatedMinutes" between 1 and 240),
  "coverMediaId" uuid references public."educationMedia"(id) on delete set null,
  "authorInstructorId" uuid references public.instructors(id) on delete set null,
  "authorName" text,
  "references" jsonb not null default '[]'::jsonb check (jsonb_typeof("references") = 'array'),
  "isSimulation" boolean not null default false,
  "contentSchemaVersion" integer not null default 1,
  "entryBlockKey" text,
  "changeSummary" text,
  "createdBy" uuid references auth.users(id) on delete set null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "submittedAt" timestamptz,
  "reviewedAt" timestamptz,
  "reviewerId" uuid references auth.users(id) on delete set null,
  "approvedAt" timestamptz,
  "approvedBy" uuid references auth.users(id) on delete set null,
  "publishedAt" timestamptz,
  "publishedBy" uuid references auth.users(id) on delete set null,
  "archivedAt" timestamptz,
  unique ("experienceId", "versionNumber"),
  constraint "educationExperienceVersions_published_requires_approval" check (
    "editorialStatus" not in ('approved','published') or ("approvedAt" is not null and "approvedBy" is not null)
  ),
  constraint "educationExperienceVersions_published_at" check (
    "editorialStatus" <> 'published' or "publishedAt" is not null
  )
);

-- No máximo uma versão "em trabalho" por experiência (evita rascunhos paralelos).
create unique index if not exists "educationExperienceVersions_one_open_idx"
  on public."educationExperienceVersions" ("experienceId")
  where "editorialStatus" in ('draft','inReview','changesRequested','approved');

create index if not exists "educationExperienceVersions_status_idx"
  on public."educationExperienceVersions" ("editorialStatus");

do $$
begin
  alter table public."educationExperiences"
    add constraint "educationExperiences_currentVersion_fk"
    foreign key ("currentVersionId") references public."educationExperienceVersions"(id) on delete set null;
exception when duplicate_object then null;
end $$;

create table if not exists public."educationBlocks" (
  id uuid primary key default gen_random_uuid(),
  "versionId" uuid not null references public."educationExperienceVersions"(id) on delete cascade,
  "blockKey" text not null check ("blockKey" ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  "blockType" text not null check ("blockType" ~ '^[a-zA-Z][a-zA-Z0-9]{1,63}$'),
  "schemaVersion" integer not null default 1 check ("schemaVersion" > 0),
  position integer not null check (position >= 0),
  props jsonb not null default '{}'::jsonb check (jsonb_typeof(props) = 'object'),
  navigation jsonb not null default '{}'::jsonb check (jsonb_typeof(navigation) = 'object'),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  unique ("versionId", "blockKey"),
  unique ("versionId", position) deferrable initially immediate
);

create index if not exists "educationBlocks_version_idx" on public."educationBlocks" ("versionId", position);

drop trigger if exists "educationBlocks_touch" on public."educationBlocks";
create trigger "educationBlocks_touch" before update on public."educationBlocks"
  for each row execute function public.education_touch_updated_at();

-- Gabaritos, feedback por alternativa e regras de pontuação. Nunca enviados ao navegador
-- antes da resposta; nenhum grant para anon/authenticated (apenas equipe via RLS e servidor).
create table if not exists public."educationBlockSecrets" (
  "blockId" uuid primary key references public."educationBlocks"(id) on delete cascade,
  "answerKey" jsonb not null default '{}'::jsonb check (jsonb_typeof("answerKey") = 'object'),
  "updatedAt" timestamptz not null default now()
);

create table if not exists public."educationReviews" (
  id uuid primary key default gen_random_uuid(),
  "versionId" uuid not null references public."educationExperienceVersions"(id) on delete cascade,
  "reviewerId" uuid references auth.users(id) on delete set null,
  decision text not null check (decision in ('submitted','changesRequested','approved','published','archived','withdrawn')),
  note text,
  "createdAt" timestamptz not null default now()
);

create index if not exists "educationReviews_version_idx" on public."educationReviews" ("versionId", "createdAt");

-- ---------------------------------------------------------------------------------------
-- Acessos (benefícios) — base para gratuito, premium, temporário, por workshop, manual,
-- assinatura futura e patrocínio. Independente de fornecedor de pagamento.
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationInvitations" (
  id uuid primary key default gen_random_uuid(),
  "tokenHash" text not null unique check ("tokenHash" ~ '^[0-9a-f]{64}$'),
  label text not null,
  origin text not null check (origin in ('workshop','manual','campaign','pilot')),
  "cohortLabel" text,
  "workshopId" uuid references public.workshops(id) on delete set null,
  "registrationId" uuid references public.registrations(id) on delete set null,
  "grantScopeType" text not null default 'allPremium' check ("grantScopeType" in ('allPremium','category','experience')),
  "grantScopeId" uuid,
  "accessDurationDays" integer check ("accessDurationDays" is null or "accessDurationDays" between 1 and 3650),
  "expiresAt" timestamptz not null,
  "maxUses" integer not null default 1 check ("maxUses" between 1 and 1000),
  "useCount" integer not null default 0 check ("useCount" >= 0),
  "revokedAt" timestamptz,
  "revokedBy" uuid references auth.users(id) on delete set null,
  "createdBy" uuid references auth.users(id) on delete set null,
  "createdAt" timestamptz not null default now(),
  constraint "educationInvitations_scope" check (("grantScopeType" = 'allPremium') = ("grantScopeId" is null)),
  constraint "educationInvitations_uses" check ("useCount" <= "maxUses")
);

create index if not exists "educationInvitations_workshop_idx" on public."educationInvitations" ("workshopId");

create table if not exists public."educationAccessGrants" (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('invitation','manual','workshop','subscription','sponsorship')),
  "scopeType" text not null check ("scopeType" in ('allPremium','category','experience')),
  "scopeId" uuid,
  "startsAt" timestamptz not null default now(),
  "endsAt" timestamptz,
  "revokedAt" timestamptz,
  "revokedBy" uuid references auth.users(id) on delete set null,
  "revokeReason" text,
  "invitationId" uuid references public."educationInvitations"(id) on delete set null,
  "workshopId" uuid references public.workshops(id) on delete set null,
  note text,
  "grantedBy" uuid references auth.users(id) on delete set null,
  "createdAt" timestamptz not null default now(),
  constraint "educationAccessGrants_scope" check (("scopeType" = 'allPremium') = ("scopeId" is null)),
  constraint "educationAccessGrants_period" check ("endsAt" is null or "endsAt" > "startsAt")
);

create index if not exists "educationAccessGrants_user_idx" on public."educationAccessGrants" ("userId") where "revokedAt" is null;

create table if not exists public."educationInvitationRedemptions" (
  id uuid primary key default gen_random_uuid(),
  "invitationId" uuid not null references public."educationInvitations"(id) on delete cascade,
  "userId" uuid not null references auth.users(id) on delete cascade,
  "accessGrantId" uuid references public."educationAccessGrants"(id) on delete set null,
  "redeemedAt" timestamptz not null default now(),
  unique ("invitationId", "userId")
);

create table if not exists public."educationInvitationAttempts" (
  id bigint generated always as identity primary key,
  "userId" uuid not null references auth.users(id) on delete cascade,
  succeeded boolean not null,
  "attemptedAt" timestamptz not null default now()
);

create index if not exists "educationInvitationAttempts_user_idx"
  on public."educationInvitationAttempts" ("userId", "attemptedAt");

-- ---------------------------------------------------------------------------------------
-- Progresso, respostas e favoritos (do aluno)
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationProgress" (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references auth.users(id) on delete cascade,
  "experienceId" uuid not null references public."educationExperiences"(id) on delete cascade,
  "versionId" uuid not null references public."educationExperienceVersions"(id),
  status text not null default 'inProgress' check (status in ('inProgress','completed','abandoned')),
  "currentBlockKey" text,
  "visitedBlockKeys" text[] not null default '{}',
  choices jsonb not null default '{}'::jsonb check (jsonb_typeof(choices) = 'object'),
  score numeric(6,2),
  "startedAt" timestamptz not null default now(),
  "lastActivityAt" timestamptz not null default now(),
  "completedAt" timestamptz
);

create unique index if not exists "educationProgress_one_open_idx"
  on public."educationProgress" ("userId", "experienceId") where status = 'inProgress';
create index if not exists "educationProgress_user_idx" on public."educationProgress" ("userId", "lastActivityAt" desc);
create index if not exists "educationProgress_version_idx" on public."educationProgress" ("versionId");

create table if not exists public."educationResponses" (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references auth.users(id) on delete cascade,
  "progressId" uuid not null references public."educationProgress"(id) on delete cascade,
  "versionId" uuid not null references public."educationExperienceVersions"(id),
  "blockKey" text not null,
  response jsonb not null,
  "isCorrect" boolean,
  score numeric(6,2),
  "attemptNumber" integer not null default 1 check ("attemptNumber" > 0),
  "createdAt" timestamptz not null default now()
);

create index if not exists "educationResponses_progress_idx" on public."educationResponses" ("progressId", "blockKey");

create table if not exists public."educationFavorites" (
  "userId" uuid not null references auth.users(id) on delete cascade,
  "experienceId" uuid not null references public."educationExperiences"(id) on delete cascade,
  "createdAt" timestamptz not null default now(),
  primary key ("userId", "experienceId")
);

-- ---------------------------------------------------------------------------------------
-- Auditoria educacional (auditLogs.actorId referencia profiles; revisores externos e
-- alunos não têm perfil interno, por isso a tabela própria)
-- ---------------------------------------------------------------------------------------
create table if not exists public."educationAuditLogs" (
  id bigint generated always as identity primary key,
  "actorUserId" uuid references auth.users(id) on delete set null,
  action text not null,
  "entityType" text not null,
  "entityId" uuid,
  details jsonb not null default '{}'::jsonb,
  "createdAt" timestamptz not null default now()
);

create index if not exists "educationAuditLogs_entity_idx" on public."educationAuditLogs" ("entityType", "entityId");

-- ---------------------------------------------------------------------------------------
-- Funções de acesso a conteúdo
-- ---------------------------------------------------------------------------------------

-- Benefício válido agora para (usuário, experiência)? Considera início, expiração e revogação.
create or replace function public.education_user_has_grant(p_user uuid, p_experience_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1
    from public."educationAccessGrants" g
    join public."educationExperiences" e on e.id = p_experience_id
    where g."userId" = p_user
      and g."revokedAt" is null
      and g."startsAt" <= now()
      and (g."endsAt" is null or g."endsAt" > now())
      and (
        g."scopeType" = 'allPremium'
        or (g."scopeType" = 'experience' and g."scopeId" = e.id)
        or (g."scopeType" = 'category' and g."scopeId" = e."categoryId")
      )
  )
$$;

-- O usuário atual pode abrir o CONTEÚDO (blocos) da experiência?
create or replace function public.education_can_access_experience(p_experience_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public."educationExperiences" e
    where e.id = p_experience_id
      and (
        e."accessLevel" = 'public'
        or (e."accessLevel" = 'free' and public.education_is_active_student())
        or (e."accessLevel" = 'premium' and public.education_is_active_student()
            and public.education_user_has_grant(auth.uid(), e.id))
      )
  )
$$;

-- O usuário atual pode ver os METADADOS desta versão (título, resumo, capa)?
-- Versão atual publicada de experiência não arquivada, ou versão em que o aluno tem progresso.
create or replace function public.education_can_see_version(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1
    from public."educationExperienceVersions" v
    join public."educationExperiences" e on e.id = v."experienceId"
    where v.id = p_version_id
      and v."editorialStatus" in ('published','archived')
      and v."publishedAt" is not null
      and (
        (e."currentVersionId" = v.id and e."archivedAt" is null
          and (e."accessLevel" = 'public' or public.education_is_active_student()))
        or (public.education_is_active_student() and exists(
          select 1 from public."educationProgress" p
          where p."versionId" = v.id and p."userId" = auth.uid()))
      )
  )
$$;

-- Conteúdo (blocos) da versão: precisa ver a versão E ter acesso à experiência.
create or replace function public.education_can_read_version_content(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.education_can_see_version(p_version_id)
     and public.education_can_access_experience(
       (select v."experienceId" from public."educationExperienceVersions" v where v.id = p_version_id))
$$;

create or replace function public.education_version_is_editable(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public."educationExperienceVersions" v
    where v.id = p_version_id and v."editorialStatus" in ('draft','changesRequested')
  )
$$;

-- ---------------------------------------------------------------------------------------
-- Imutabilidade editorial (vale inclusive para service_role, pois são gatilhos)
-- ---------------------------------------------------------------------------------------
create or replace function public.education_in_transition()
returns boolean
language sql
stable
as $$
  select coalesce(current_setting('education.transition', true), '') = 'on'
$$;

create or replace function public.education_guard_version()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if public.education_in_transition() then
    if tg_op = 'UPDATE' then new."updatedAt" := now(); end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new."editorialStatus" <> 'draft' or new."approvedAt" is not null or new."approvedBy" is not null
       or new."publishedAt" is not null or new."submittedAt" is not null then
      raise exception 'Novas versões começam como rascunho.' using errcode = 'check_violation';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old."editorialStatus" not in ('draft','changesRequested') then
      raise exception 'Versão % não pode ser editada (estado %). Crie uma nova versão.', old.id, old."editorialStatus"
        using errcode = 'check_violation';
    end if;
    if new."editorialStatus" is distinct from old."editorialStatus"
       or new."experienceId" is distinct from old."experienceId"
       or new."versionNumber" is distinct from old."versionNumber"
       or new."createdBy" is distinct from old."createdBy"
       or new."submittedAt" is distinct from old."submittedAt"
       or new."reviewedAt" is distinct from old."reviewedAt"
       or new."reviewerId" is distinct from old."reviewerId"
       or new."approvedAt" is distinct from old."approvedAt"
       or new."approvedBy" is distinct from old."approvedBy"
       or new."publishedAt" is distinct from old."publishedAt"
       or new."publishedBy" is distinct from old."publishedBy" then
      raise exception 'Estado editorial só muda por education_transition_version().' using errcode = 'check_violation';
    end if;
    new."updatedAt" := now();
    return new;
  end if;

  -- DELETE: apenas rascunhos nunca publicados
  if old."editorialStatus" <> 'draft' or old."publishedAt" is not null then
    raise exception 'Somente rascunhos podem ser excluídos.' using errcode = 'check_violation';
  end if;
  return old;
end $$;

drop trigger if exists "educationExperienceVersions_guard" on public."educationExperienceVersions";
create trigger "educationExperienceVersions_guard"
  before insert or update or delete on public."educationExperienceVersions"
  for each row execute function public.education_guard_version();

create or replace function public.education_guard_block()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_version uuid;
  v_status text;
begin
  if public.education_in_transition() then
    return coalesce(new, old);
  end if;
  if tg_table_name = 'educationBlocks' then
    v_version := coalesce(new."versionId", old."versionId");
    if tg_op = 'UPDATE' and new."versionId" is distinct from old."versionId" then
      raise exception 'Um bloco não pode mudar de versão.' using errcode = 'check_violation';
    end if;
  else
    select b."versionId" into v_version from public."educationBlocks" b
     where b.id = coalesce(new."blockId", old."blockId");
  end if;
  select v."editorialStatus" into v_status from public."educationExperienceVersions" v where v.id = v_version;
  -- Exclusão em cascata de um rascunho: a versão pode já não existir.
  if v_status is null and tg_op = 'DELETE' then
    return old;
  end if;
  if v_status is null or v_status not in ('draft','changesRequested') then
    raise exception 'Blocos de versões em revisão, aprovadas ou publicadas são imutáveis.' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists "educationBlocks_guard" on public."educationBlocks";
create trigger "educationBlocks_guard" before insert or update or delete on public."educationBlocks"
  for each row execute function public.education_guard_block();

drop trigger if exists "educationBlockSecrets_guard" on public."educationBlockSecrets";
create trigger "educationBlockSecrets_guard" before insert or update or delete on public."educationBlockSecrets"
  for each row execute function public.education_guard_block();

-- ---------------------------------------------------------------------------------------
-- Fluxo editorial
-- ---------------------------------------------------------------------------------------
create or replace function public.education_transition_version(p_version_id uuid, p_to text, p_note text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v record;
  v_from text;
  v_can_edit boolean := public.education_can_edit();
  v_can_review boolean := public.education_has_role(array['educationAdmin','technicalReviewer']);
  v_is_admin boolean := public.education_is_admin();
  v_decision text;
begin
  if v_uid is null then
    raise exception 'Sessão obrigatória.' using errcode = 'insufficient_privilege';
  end if;

  select * into v from public."educationExperienceVersions" where id = p_version_id for update;
  if not found then
    raise exception 'Versão não encontrada.' using errcode = 'no_data_found';
  end if;
  v_from := v."editorialStatus";

  if (v_from in ('draft','changesRequested') and p_to = 'inReview' and v_can_edit) then
    v_decision := 'submitted';
  elsif (v_from = 'inReview' and p_to = 'draft' and v_can_edit) then
    v_decision := 'withdrawn';
  elsif (v_from = 'inReview' and p_to in ('changesRequested','approved') and v_can_review) then
    -- Revisão técnica por outra pessoa: o autor da versão não aprova o próprio conteúdo.
    if v."createdBy" = v_uid then
      raise exception 'O autor não pode revisar a própria versão.' using errcode = 'insufficient_privilege';
    end if;
    if p_to = 'changesRequested' and coalesce(trim(p_note), '') = '' then
      raise exception 'Descreva os ajustes solicitados.' using errcode = 'check_violation';
    end if;
    v_decision := p_to;
  elsif (v_from = 'approved' and p_to = 'published' and v_is_admin) then
    v_decision := 'published';
  elsif (v_from in ('approved','published') and p_to = 'archived' and v_is_admin) then
    v_decision := 'archived';
  else
    raise exception 'Transição % → % não permitida para este usuário.', v_from, p_to using errcode = 'insufficient_privilege';
  end if;

  perform set_config('education.transition', 'on', true);

  if p_to = 'published' then
    -- A versão publicada anterior é arquivada, mas continua acessível a quem já tem
    -- progresso nela (education_can_see_version).
    update public."educationExperienceVersions"
       set "editorialStatus" = 'archived', "archivedAt" = now()
     where "experienceId" = v."experienceId" and "editorialStatus" = 'published' and id <> v.id;
  end if;

  update public."educationExperienceVersions" set
    "editorialStatus" = p_to,
    "submittedAt" = case when p_to = 'inReview' then now() else "submittedAt" end,
    "reviewedAt" = case when p_to in ('changesRequested','approved') then now() else "reviewedAt" end,
    "reviewerId" = case when p_to in ('changesRequested','approved') then v_uid else "reviewerId" end,
    "approvedAt" = case when p_to = 'approved' then now() when p_to in ('draft','inReview','changesRequested') then null else "approvedAt" end,
    "approvedBy" = case when p_to = 'approved' then v_uid when p_to in ('draft','inReview','changesRequested') then null else "approvedBy" end,
    "publishedAt" = case when p_to = 'published' then now() else "publishedAt" end,
    "publishedBy" = case when p_to = 'published' then v_uid else "publishedBy" end,
    "archivedAt" = case when p_to = 'archived' then now() else "archivedAt" end
  where id = v.id;

  if p_to = 'published' then
    update public."educationExperiences" set "currentVersionId" = v.id where id = v."experienceId";
  elsif p_to = 'archived' then
    update public."educationExperiences" set "currentVersionId" = null
     where id = v."experienceId" and "currentVersionId" = v.id;
  end if;

  perform set_config('education.transition', 'off', true);

  insert into public."educationReviews" ("versionId", "reviewerId", decision, note)
  values (v.id, v_uid, v_decision, nullif(trim(coalesce(p_note, '')), ''));

  insert into public."educationAuditLogs" ("actorUserId", action, "entityType", "entityId", details)
  values (v_uid, 'version.' || v_decision, 'educationExperienceVersion', v.id,
          jsonb_build_object('from', v_from, 'to', p_to, 'experienceId', v."experienceId"));

  return p_to;
end $$;

-- Nova versão (rascunho) a partir de outra: copia metadados, blocos e gabaritos.
create or replace function public.education_create_version_from(p_version_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v record;
  v_new uuid;
  b record;
  v_new_block uuid;
begin
  if v_uid is null or not public.education_can_edit() then
    raise exception 'Sem permissão para criar versões.' using errcode = 'insufficient_privilege';
  end if;
  select * into v from public."educationExperienceVersions" where id = p_version_id;
  if not found then
    raise exception 'Versão não encontrada.' using errcode = 'no_data_found';
  end if;

  insert into public."educationExperienceVersions" (
    "experienceId", "versionNumber", "basedOnVersionId", title, summary, "learningObjective",
    difficulty, "estimatedMinutes", "coverMediaId", "authorInstructorId", "authorName",
    "references", "isSimulation", "contentSchemaVersion", "entryBlockKey", "createdBy")
  select v."experienceId",
         (select coalesce(max("versionNumber"), 0) + 1 from public."educationExperienceVersions" where "experienceId" = v."experienceId"),
         v.id, v.title, v.summary, v."learningObjective", v.difficulty, v."estimatedMinutes",
         v."coverMediaId", v."authorInstructorId", v."authorName", v."references", v."isSimulation",
         v."contentSchemaVersion", v."entryBlockKey", v_uid
  returning id into v_new;

  for b in select * from public."educationBlocks" where "versionId" = v.id order by position loop
    insert into public."educationBlocks" ("versionId", "blockKey", "blockType", "schemaVersion", position, props, navigation)
    values (v_new, b."blockKey", b."blockType", b."schemaVersion", b.position, b.props, b.navigation)
    returning id into v_new_block;
    insert into public."educationBlockSecrets" ("blockId", "answerKey")
    select v_new_block, s."answerKey" from public."educationBlockSecrets" s where s."blockId" = b.id;
  end loop;

  insert into public."educationAuditLogs" ("actorUserId", action, "entityType", "entityId", details)
  values (v_uid, 'version.created', 'educationExperienceVersion', v_new, jsonb_build_object('basedOn', v.id));
  return v_new;
end $$;

-- ---------------------------------------------------------------------------------------
-- Termos, convites e exclusão de conta
-- ---------------------------------------------------------------------------------------
create or replace function public.education_accept_terms(p_terms_version_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sessão obrigatória.' using errcode = 'insufficient_privilege';
  end if;
  if not exists(select 1 from public."educationTermsVersions" where id = p_terms_version_id and "isCurrent") then
    raise exception 'Versão de termos inválida.' using errcode = 'check_violation';
  end if;
  insert into public."educationTermsAcceptances" ("userId", "termsVersionId")
  values (auth.uid(), p_terms_version_id)
  on conflict ("userId", "termsVersionId") do nothing;
end $$;

create or replace function public.education_has_accepted_current_terms()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists(
    select 1 from public."educationTermsVersions" t
    where t."isCurrent"
      and not exists(select 1 from public."educationTermsAcceptances" a
                     where a."termsVersionId" = t.id and a."userId" = auth.uid())
  )
$$;

-- Resgate de convite. Recebe o token em claro (vindo do link), compara apenas o SHA-256.
-- Retorna {"status": "ok"|"invalid"|"unavailable"|"alreadyRedeemed"|"rateLimited"|"profileRequired"|"unauthenticated"}.
-- "invalid" e "unavailable" são propositalmente genéricos.
create or replace function public.education_redeem_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
  inv record;
  v_grant uuid;
  v_ends timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('status', 'unauthenticated');
  end if;
  if not public.education_is_active_student() then
    return jsonb_build_object('status', 'profileRequired');
  end if;
  if (select count(*) from public."educationInvitationAttempts"
       where "userId" = v_uid and not succeeded and "attemptedAt" > now() - interval '15 minutes') >= 10 then
    return jsonb_build_object('status', 'rateLimited');
  end if;
  if p_token is null or char_length(trim(p_token)) not between 16 and 128 then
    insert into public."educationInvitationAttempts" ("userId", succeeded) values (v_uid, false);
    return jsonb_build_object('status', 'invalid');
  end if;

  v_hash := encode(sha256(convert_to(trim(p_token), 'UTF8')), 'hex');
  select * into inv from public."educationInvitations" where "tokenHash" = v_hash for update;
  if not found then
    insert into public."educationInvitationAttempts" ("userId", succeeded) values (v_uid, false);
    return jsonb_build_object('status', 'invalid');
  end if;
  if exists(select 1 from public."educationInvitationRedemptions" where "invitationId" = inv.id and "userId" = v_uid) then
    return jsonb_build_object('status', 'alreadyRedeemed');
  end if;
  if inv."revokedAt" is not null or inv."expiresAt" <= now() or inv."useCount" >= inv."maxUses" then
    insert into public."educationInvitationAttempts" ("userId", succeeded) values (v_uid, false);
    return jsonb_build_object('status', 'unavailable');
  end if;

  v_ends := case when inv."accessDurationDays" is null then null else now() + make_interval(days => inv."accessDurationDays") end;

  insert into public."educationAccessGrants" ("userId", source, "scopeType", "scopeId", "startsAt", "endsAt", "invitationId", "workshopId")
  values (v_uid, 'invitation', inv."grantScopeType", inv."grantScopeId", now(), v_ends, inv.id, inv."workshopId")
  returning id into v_grant;

  insert into public."educationInvitationRedemptions" ("invitationId", "userId", "accessGrantId")
  values (inv.id, v_uid, v_grant);

  update public."educationInvitations" set "useCount" = "useCount" + 1 where id = inv.id;
  insert into public."educationInvitationAttempts" ("userId", succeeded) values (v_uid, true);
  insert into public."educationAuditLogs" ("actorUserId", action, "entityType", "entityId", details)
  values (v_uid, 'invitation.redeemed', 'educationInvitation', inv.id, jsonb_build_object('grantId', v_grant));

  return jsonb_build_object('status', 'ok', 'grantId', v_grant, 'endsAt', v_ends);
end $$;

create or replace function public.education_request_account_deletion()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public."educationProfiles" set "deletionRequestedAt" = coalesce("deletionRequestedAt", now())
   where id = auth.uid();
  if found then
    insert into public."educationAuditLogs" ("actorUserId", action, "entityType", "entityId")
    values (auth.uid(), 'profile.deletionRequested', 'educationProfile', auth.uid());
  end if;
end $$;

-- ---------------------------------------------------------------------------------------
-- RLS e grants (padrão das migrações 005/006: revoga tudo e concede o mínimo)
-- ---------------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'educationProfiles','educationStaffRoles','educationTermsVersions','educationTermsAcceptances',
    'educationCategories','educationMedia','educationExperiences','educationExperienceWorkshops',
    'educationExperienceVersions','educationBlocks','educationBlockSecrets','educationReviews',
    'educationInvitations','educationAccessGrants','educationInvitationRedemptions',
    'educationInvitationAttempts','educationProgress','educationResponses','educationFavorites',
    'educationAuditLogs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Perfis: o aluno lê e cria o próprio; atualiza apenas colunas não sensíveis.
grant select on public."educationProfiles" to authenticated;
grant insert (id, "fullName", profession, state, city, preferences, "marketingOptInAt") on public."educationProfiles" to authenticated;
grant update ("fullName", profession, state, city, preferences, "marketingOptInAt", "lastSeenAt") on public."educationProfiles" to authenticated;
drop policy if exists "education own profile read" on public."educationProfiles";
create policy "education own profile read" on public."educationProfiles" for select to authenticated
  using (id = auth.uid() or public.education_is_admin());
drop policy if exists "education own profile insert" on public."educationProfiles";
create policy "education own profile insert" on public."educationProfiles" for insert to authenticated
  with check (id = auth.uid() and status = 'active');
drop policy if exists "education own profile update" on public."educationProfiles";
create policy "education own profile update" on public."educationProfiles" for update to authenticated
  using (id = auth.uid() and status <> 'revoked') with check (id = auth.uid());

-- Papéis da equipe: cada um vê os próprios; admin educacional ou admin do portal gerenciam.
grant select, insert, update on public."educationStaffRoles" to authenticated;
drop policy if exists "education staff roles read" on public."educationStaffRoles";
create policy "education staff roles read" on public."educationStaffRoles" for select to authenticated
  using ("userId" = auth.uid() or public.education_is_admin() or public.is_admin());
drop policy if exists "education staff roles insert" on public."educationStaffRoles";
create policy "education staff roles insert" on public."educationStaffRoles" for insert to authenticated
  with check (public.education_is_admin() or public.is_admin());
drop policy if exists "education staff roles update" on public."educationStaffRoles";
create policy "education staff roles update" on public."educationStaffRoles" for update to authenticated
  using (public.education_is_admin() or public.is_admin())
  with check (public.education_is_admin() or public.is_admin());

-- Termos: leitura pública da versão vigente; aceites só pela função; aluno lê os próprios.
grant select on public."educationTermsVersions" to anon, authenticated;
drop policy if exists "education terms public read" on public."educationTermsVersions";
create policy "education terms public read" on public."educationTermsVersions" for select to anon, authenticated
  using ("isCurrent" or public.education_is_staff());
grant select on public."educationTermsAcceptances" to authenticated;
drop policy if exists "education own acceptances" on public."educationTermsAcceptances";
create policy "education own acceptances" on public."educationTermsAcceptances" for select to authenticated
  using ("userId" = auth.uid() or public.education_is_admin());

-- Categorias: leitura pública das ativas; edição pela equipe editorial.
grant select on public."educationCategories" to anon, authenticated;
grant insert, update on public."educationCategories" to authenticated;
drop policy if exists "education categories read" on public."educationCategories";
create policy "education categories read" on public."educationCategories" for select to anon, authenticated
  using ("isActive" or public.education_is_staff());
drop policy if exists "education categories insert" on public."educationCategories";
create policy "education categories insert" on public."educationCategories" for insert to authenticated
  with check (public.education_can_edit());
drop policy if exists "education categories update" on public."educationCategories";
create policy "education categories update" on public."educationCategories" for update to authenticated
  using (public.education_can_edit()) with check (public.education_can_edit());

-- Mídias: somente equipe. Alunos recebem URLs assinadas geradas pelo servidor.
grant select, insert, update on public."educationMedia" to authenticated;
drop policy if exists "education media staff read" on public."educationMedia";
create policy "education media staff read" on public."educationMedia" for select to authenticated
  using (public.education_is_staff());
drop policy if exists "education media staff insert" on public."educationMedia";
create policy "education media staff insert" on public."educationMedia" for insert to authenticated
  with check (public.education_can_edit());
drop policy if exists "education media staff update" on public."educationMedia";
create policy "education media staff update" on public."educationMedia" for update to authenticated
  using (public.education_can_edit()) with check (public.education_can_edit());

-- Experiências: catálogo visível (inclusive premium bloqueado, para vitrine); equipe edita.
grant select on public."educationExperiences" to anon, authenticated;
grant insert, update on public."educationExperiences" to authenticated;
drop policy if exists "education experiences read" on public."educationExperiences";
create policy "education experiences read" on public."educationExperiences" for select to anon, authenticated
  using (
    public.education_is_staff()
    or ("currentVersionId" is not null and public.education_can_see_version("currentVersionId"))
    or exists(select 1 from public."educationProgress" p
               where p."experienceId" = "educationExperiences".id and p."userId" = auth.uid())
  );
drop policy if exists "education experiences insert" on public."educationExperiences";
create policy "education experiences insert" on public."educationExperiences" for insert to authenticated
  with check (public.education_can_edit() and "currentVersionId" is null);
drop policy if exists "education experiences update" on public."educationExperiences";
create policy "education experiences update" on public."educationExperiences" for update to authenticated
  using (public.education_can_edit()) with check (public.education_can_edit());
-- currentVersionId só muda pela função de transição
revoke update on public."educationExperiences" from authenticated;
grant update (slug, kind, "categoryId", "accessLevel", "isSponsored", "sponsorNote", "archivedAt") on public."educationExperiences" to authenticated;

grant select, insert, delete on public."educationExperienceWorkshops" to authenticated;
drop policy if exists "education experience workshops staff" on public."educationExperienceWorkshops";
create policy "education experience workshops staff" on public."educationExperienceWorkshops" for all to authenticated
  using (public.education_is_staff()) with check (public.education_can_edit());

-- Versões: metadados visíveis conforme education_can_see_version; edição só em rascunho.
grant select on public."educationExperienceVersions" to anon, authenticated;
grant insert, update, delete on public."educationExperienceVersions" to authenticated;
drop policy if exists "education versions read" on public."educationExperienceVersions";
create policy "education versions read" on public."educationExperienceVersions" for select to anon, authenticated
  using (public.education_is_staff() or public.education_can_see_version(id));
drop policy if exists "education versions insert" on public."educationExperienceVersions";
create policy "education versions insert" on public."educationExperienceVersions" for insert to authenticated
  with check (public.education_can_edit() and "createdBy" = auth.uid());
drop policy if exists "education versions update" on public."educationExperienceVersions";
create policy "education versions update" on public."educationExperienceVersions" for update to authenticated
  using (public.education_can_edit() and "editorialStatus" in ('draft','changesRequested'))
  with check (public.education_can_edit());
drop policy if exists "education versions delete" on public."educationExperienceVersions";
create policy "education versions delete" on public."educationExperienceVersions" for delete to authenticated
  using (public.education_can_edit() and "editorialStatus" = 'draft');

-- Blocos: conteúdo exige acesso; edição só em versões editáveis.
grant select on public."educationBlocks" to anon, authenticated;
grant insert, update, delete on public."educationBlocks" to authenticated;
drop policy if exists "education blocks read" on public."educationBlocks";
create policy "education blocks read" on public."educationBlocks" for select to anon, authenticated
  using (public.education_is_staff() or public.education_can_read_version_content("versionId"));
drop policy if exists "education blocks write" on public."educationBlocks";
create policy "education blocks write" on public."educationBlocks" for all to authenticated
  using (public.education_can_edit() and public.education_version_is_editable("versionId"))
  with check (public.education_can_edit() and public.education_version_is_editable("versionId"));

-- Gabaritos: SOMENTE equipe (e servidor). Nenhum acesso de aluno ou visitante.
grant select, insert, update, delete on public."educationBlockSecrets" to authenticated;
drop policy if exists "education secrets staff read" on public."educationBlockSecrets";
create policy "education secrets staff read" on public."educationBlockSecrets" for select to authenticated
  using (public.education_is_staff());
drop policy if exists "education secrets staff write" on public."educationBlockSecrets";
create policy "education secrets staff write" on public."educationBlockSecrets" for all to authenticated
  using (public.education_can_edit()) with check (public.education_can_edit());

-- Revisões: equipe lê; inserção somente pela função de transição.
grant select on public."educationReviews" to authenticated;
drop policy if exists "education reviews staff read" on public."educationReviews";
create policy "education reviews staff read" on public."educationReviews" for select to authenticated
  using (public.education_is_staff());

-- Convites: somente admin educacional (o servidor também exige papel interno para
-- convites ligados a inscrições). O hash nunca é exibido a alunos.
grant select, insert on public."educationInvitations" to authenticated;
grant update ("revokedAt", "revokedBy", label, "cohortLabel") on public."educationInvitations" to authenticated;
drop policy if exists "education invitations admin read" on public."educationInvitations";
create policy "education invitations admin read" on public."educationInvitations" for select to authenticated
  using (public.education_is_admin());
drop policy if exists "education invitations admin insert" on public."educationInvitations";
create policy "education invitations admin insert" on public."educationInvitations" for insert to authenticated
  with check (public.education_is_admin() and "useCount" = 0 and "revokedAt" is null);
drop policy if exists "education invitations admin update" on public."educationInvitations";
create policy "education invitations admin update" on public."educationInvitations" for update to authenticated
  using (public.education_is_admin()) with check (public.education_is_admin());

-- Acessos: aluno lê os próprios; admin educacional concede/revoga.
grant select, insert on public."educationAccessGrants" to authenticated;
grant update ("revokedAt", "revokedBy", "revokeReason", "endsAt", note) on public."educationAccessGrants" to authenticated;
drop policy if exists "education grants read" on public."educationAccessGrants";
create policy "education grants read" on public."educationAccessGrants" for select to authenticated
  using ("userId" = auth.uid() or public.education_is_admin());
drop policy if exists "education grants admin insert" on public."educationAccessGrants";
create policy "education grants admin insert" on public."educationAccessGrants" for insert to authenticated
  with check (public.education_is_admin() and source in ('manual','workshop','sponsorship'));
drop policy if exists "education grants admin update" on public."educationAccessGrants";
create policy "education grants admin update" on public."educationAccessGrants" for update to authenticated
  using (public.education_is_admin()) with check (public.education_is_admin());

grant select on public."educationInvitationRedemptions" to authenticated;
drop policy if exists "education redemptions read" on public."educationInvitationRedemptions";
create policy "education redemptions read" on public."educationInvitationRedemptions" for select to authenticated
  using ("userId" = auth.uid() or public.education_is_admin());

-- Tentativas: nenhum acesso direto (apenas função/servidor).

-- Progresso e respostas: aluno lê os próprios; escrita só pelo servidor (service_role).
grant select on public."educationProgress" to authenticated;
drop policy if exists "education own progress" on public."educationProgress";
create policy "education own progress" on public."educationProgress" for select to authenticated
  using ("userId" = auth.uid());
grant select on public."educationResponses" to authenticated;
drop policy if exists "education own responses" on public."educationResponses";
create policy "education own responses" on public."educationResponses" for select to authenticated
  using ("userId" = auth.uid());

-- Favoritos: aluno gerencia os próprios, apenas de experiências que consegue ver.
grant select, insert, delete on public."educationFavorites" to authenticated;
drop policy if exists "education own favorites read" on public."educationFavorites";
create policy "education own favorites read" on public."educationFavorites" for select to authenticated
  using ("userId" = auth.uid());
drop policy if exists "education own favorites insert" on public."educationFavorites";
create policy "education own favorites insert" on public."educationFavorites" for insert to authenticated
  with check (
    "userId" = auth.uid() and public.education_is_active_student()
    and exists(select 1 from public."educationExperiences" e
               where e.id = "experienceId" and e."currentVersionId" is not null
                 and public.education_can_see_version(e."currentVersionId"))
  );
drop policy if exists "education own favorites delete" on public."educationFavorites";
create policy "education own favorites delete" on public."educationFavorites" for delete to authenticated
  using ("userId" = auth.uid());

-- Auditoria educacional: leitura pelo admin educacional; escrita por funções/servidor.
grant select on public."educationAuditLogs" to authenticated;
drop policy if exists "education audit admin read" on public."educationAuditLogs";
create policy "education audit admin read" on public."educationAuditLogs" for select to authenticated
  using (public.education_is_admin());

-- ---------------------------------------------------------------------------------------
-- Execução de funções
-- ---------------------------------------------------------------------------------------
revoke all on function public.education_has_role(text[]) from public;
revoke all on function public.education_is_staff() from public;
revoke all on function public.education_can_edit() from public;
revoke all on function public.education_is_admin() from public;
revoke all on function public.education_is_active_student() from public;
revoke all on function public.education_user_has_grant(uuid, uuid) from public, anon, authenticated;
revoke all on function public.education_can_access_experience(uuid) from public;
revoke all on function public.education_can_see_version(uuid) from public;
revoke all on function public.education_can_read_version_content(uuid) from public;
revoke all on function public.education_version_is_editable(uuid) from public;
revoke all on function public.education_transition_version(uuid, text, text) from public, anon;
revoke all on function public.education_create_version_from(uuid) from public, anon;
revoke all on function public.education_accept_terms(uuid) from public, anon;
revoke all on function public.education_has_accepted_current_terms() from public, anon;
revoke all on function public.education_redeem_invitation(text) from public, anon;
revoke all on function public.education_request_account_deletion() from public, anon;

-- Funções usadas em políticas precisam ser executáveis por quem consulta.
grant execute on function public.education_has_role(text[]) to anon, authenticated, service_role;
grant execute on function public.education_is_staff() to anon, authenticated, service_role;
grant execute on function public.education_can_edit() to anon, authenticated, service_role;
grant execute on function public.education_is_admin() to anon, authenticated, service_role;
grant execute on function public.education_is_active_student() to anon, authenticated, service_role;
grant execute on function public.education_user_has_grant(uuid, uuid) to service_role;
grant execute on function public.education_can_access_experience(uuid) to anon, authenticated, service_role;
grant execute on function public.education_can_see_version(uuid) to anon, authenticated, service_role;
grant execute on function public.education_can_read_version_content(uuid) to anon, authenticated, service_role;
grant execute on function public.education_version_is_editable(uuid) to authenticated, service_role;
grant execute on function public.education_transition_version(uuid, text, text) to authenticated;
grant execute on function public.education_create_version_from(uuid) to authenticated;
grant execute on function public.education_accept_terms(uuid) to authenticated;
grant execute on function public.education_has_accepted_current_terms() to authenticated;
grant execute on function public.education_redeem_invitation(text) to authenticated;
grant execute on function public.education_request_account_deletion() to authenticated;

-- ---------------------------------------------------------------------------------------
-- Storage: buckets próprios (não reutiliza o bucket público de capas de workshops)
-- ---------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('education-public', 'education-public', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('education-protected', 'education-protected', false, 10485760, array['image/jpeg','image/png','image/webp']),
  ('education-materials', 'education-materials', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;

do $$
begin
  create policy "education public files read" on storage.objects for select
    using (bucket_id = 'education-public');
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "education staff files read" on storage.objects for select to authenticated
    using (bucket_id in ('education-protected','education-materials') and public.education_is_staff());
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "education editors files insert" on storage.objects for insert to authenticated
    with check (bucket_id in ('education-public','education-protected','education-materials') and public.education_can_edit());
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "education editors files update" on storage.objects for update to authenticated
    using (bucket_id in ('education-public','education-protected','education-materials') and public.education_can_edit())
    with check (bucket_id in ('education-public','education-protected','education-materials') and public.education_can_edit());
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "education editors files delete" on storage.objects for delete to authenticated
    using (bucket_id in ('education-public','education-protected','education-materials') and public.education_can_edit());
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------------------
-- Dados iniciais mínimos (sem conteúdo técnico; termos marcados como pendentes)
-- ---------------------------------------------------------------------------------------
insert into public."educationTermsVersions" (kind, version, title, content, "isCurrent", "legalApprovalStatus")
values
  ('terms', '0.1-rascunho', 'Termos de uso da IL Educação (rascunho)',
   'RASCUNHO PENDENTE DE APROVAÇÃO JURÍDICA. A IL Educação é um ambiente exclusivamente educacional. As simulações usam situações e pacientes fictícios e não substituem formação prática supervisionada, avaliação profissional, diagnóstico ou prescrição. É proibido enviar dados ou imagens de pacientes reais.',
   true, 'pending'),
  ('privacy', '0.1-rascunho', 'Aviso de privacidade da IL Educação (rascunho)',
   'RASCUNHO PENDENTE DE APROVAÇÃO JURÍDICA. Coletamos apenas os dados necessários para a conta educacional (nome, profissão, e-mail e, opcionalmente, cidade e UF), o progresso nas experiências e as preferências de estudo. Você pode solicitar a exclusão da conta a qualquer momento.',
   true, 'pending')
on conflict (kind, version) do nothing;

insert into public."educationCategories" (name, slug, description, "displayOrder") values
  ('Anatomia', 'anatomia', 'Estruturas e referências anatômicas (conteúdo sujeito a revisão técnica).', 1),
  ('Materiais e tecnologias', 'materiais-e-tecnologias', 'Características de materiais e tecnologias.', 2),
  ('Casos simulados', 'casos-simulados', 'Situações fictícias para treinar raciocínio.', 3),
  ('Workshops comentados', 'workshops-comentados', 'Trechos selecionados dos workshops da IL.', 4)
on conflict (slug) do nothing;
