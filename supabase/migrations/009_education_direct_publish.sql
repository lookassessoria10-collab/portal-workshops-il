-- 009 · IL Educação — publicação direta (sem revisão técnica) para pessoas indicadas
--
-- Somente aditiva: uma coluna com padrão "false", duas funções e um gatilho; a função de
-- transição da 007 é recriada com um caminho a mais. Sem ninguém marcado, nada muda.
--
-- A permissão é por pessoa e só pode ser ligada ou desligada direto no banco (SQL Editor):
--   update public."educationStaffRoles" r set "canPublishDirectly" = true
--     from auth.users u where u.id = r."userId" and u.email = '<e-mail>' and r.role = 'educationAdmin';

alter table public."educationStaffRoles"
  add column if not exists "canPublishDirectly" boolean not null default false;

create or replace function public.education_can_publish_directly()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public."educationStaffRoles" r
    where r."userId" = auth.uid() and r."isActive" and r."revokedAt" is null
      and r.role = 'educationAdmin' and r."canPublishDirectly"
  )
$$;

-- Nenhuma sessão do site liga a permissão, nem para si mesma: só o acesso direto ao banco.
create or replace function public.education_guard_direct_publish()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null
     and new."canPublishDirectly"
     and (tg_op = 'INSERT' or not old."canPublishDirectly" or new."userId" is distinct from old."userId") then
    raise exception 'A publicação direta só é liberada pelo banco de dados.' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;

drop trigger if exists "educationStaffRoles_direct_publish_guard" on public."educationStaffRoles";
create trigger "educationStaffRoles_direct_publish_guard" before insert or update on public."educationStaffRoles"
  for each row execute function public.education_guard_direct_publish();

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
  v_direct boolean := false;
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

  if (v_from in ('draft','changesRequested','inReview') and p_to = 'published' and public.education_can_publish_directly()) then
    -- Publicação direta: só para quem tem canPublishDirectly. Fica registrada como tal.
    v_direct := true;
    v_decision := 'published';
  elsif (v_from in ('draft','changesRequested') and p_to = 'inReview' and v_can_edit) then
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
    "approvedAt" = case when p_to = 'approved' or v_direct then now() when p_to in ('draft','inReview','changesRequested') then null else "approvedAt" end,
    "approvedBy" = case when p_to = 'approved' or v_direct then v_uid when p_to in ('draft','inReview','changesRequested') then null else "approvedBy" end,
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
  values (v.id, v_uid, v_decision, coalesce(nullif(trim(coalesce(p_note, '')), ''), case when v_direct then 'Publicada diretamente, sem revisão técnica.' end));

  insert into public."educationAuditLogs" ("actorUserId", action, "entityType", "entityId", details)
  values (v_uid, 'version.' || v_decision, 'educationExperienceVersion', v.id,
          jsonb_build_object('from', v_from, 'to', p_to, 'experienceId', v."experienceId", 'withoutReview', v_direct));

  return p_to;
end $$;

revoke all on function public.education_can_publish_directly() from public, anon;
grant execute on function public.education_can_publish_directly() to authenticated;
revoke all on function public.education_guard_direct_publish() from public, anon, authenticated;
revoke all on function public.education_transition_version(uuid, text, text) from public, anon;
grant execute on function public.education_transition_version(uuid, text, text) to authenticated;
