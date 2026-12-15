-- 008 · IL Educação — salvamento atômico de rascunhos do editor
--
-- Somente aditiva: cria uma função. Não altera tabelas, políticas ou dados.
--
-- education_save_draft roda com os privilégios de QUEM CHAMA (security invoker): as políticas
-- RLS e os gatilhos da 007 continuam valendo (só editores, só versões em rascunho/ajustes).
-- Tudo acontece em uma transação: metadados, blocos e gabaritos são substituídos juntos, e a
-- gravação é recusada se outra pessoa salvou a versão depois que o editor a abriu.

-- Registro de auditoria pela equipe educacional (a tabela não tem grant de escrita direta).
create or replace function public.education_write_audit(p_action text, p_entity_type text, p_entity_id uuid, p_details jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.education_is_staff() then
    raise exception 'Sem permissão.' using errcode = 'insufficient_privilege';
  end if;
  if p_action !~ '^[a-zA-Z]+\.[a-zA-Z]+$' or char_length(p_action) > 60 then
    raise exception 'Ação inválida.' using errcode = 'check_violation';
  end if;
  insert into public."educationAuditLogs" ("actorUserId", action, "entityType", "entityId", details)
  values (auth.uid(), p_action, left(p_entity_type, 60), p_entity_id, coalesce(p_details, '{}'::jsonb));
end $$;

revoke all on function public.education_write_audit(text, text, uuid, jsonb) from public, anon;
grant execute on function public.education_write_audit(text, text, uuid, jsonb) to authenticated;

create or replace function public.education_save_draft(
  p_version_id uuid,
  p_expected_updated_at timestamptz,
  p_metadata jsonb,
  p_blocks jsonb
)
returns timestamptz
language plpgsql
security invoker
set search_path = public
as $$
declare
  v record;
  b jsonb;
  v_block uuid;
  v_position integer := 0;
  v_updated timestamptz;
begin
  if not public.education_can_edit() then
    raise exception 'Sem permissão para editar.' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_blocks) <> 'array' or jsonb_array_length(p_blocks) > 200 then
    raise exception 'Lista de blocos inválida.' using errcode = 'check_violation';
  end if;

  select * into v from public."educationExperienceVersions" where id = p_version_id for update;
  if not found then
    raise exception 'Versão não encontrada.' using errcode = 'no_data_found';
  end if;
  if v."editorialStatus" not in ('draft','changesRequested') then
    raise exception 'Somente rascunhos podem ser editados.' using errcode = 'check_violation';
  end if;
  if p_expected_updated_at is not null and date_trunc('milliseconds', v."updatedAt") <> date_trunc('milliseconds', p_expected_updated_at) then
    raise exception 'Outra pessoa salvou esta versão. Recarregue antes de continuar.' using errcode = 'serialization_failure';
  end if;

  update public."educationExperienceVersions" set
    title = coalesce(p_metadata->>'title', title),
    summary = case when p_metadata ? 'summary' then nullif(p_metadata->>'summary', '') else summary end,
    "learningObjective" = case when p_metadata ? 'learningObjective' then nullif(p_metadata->>'learningObjective', '') else "learningObjective" end,
    difficulty = coalesce(p_metadata->>'difficulty', difficulty),
    "estimatedMinutes" = case when p_metadata ? 'estimatedMinutes' then nullif(p_metadata->>'estimatedMinutes', '')::integer else "estimatedMinutes" end,
    "authorName" = case when p_metadata ? 'authorName' then nullif(p_metadata->>'authorName', '') else "authorName" end,
    "authorInstructorId" = case when p_metadata ? 'authorInstructorId' then nullif(p_metadata->>'authorInstructorId', '')::uuid else "authorInstructorId" end,
    "coverMediaId" = case when p_metadata ? 'coverMediaId' then nullif(p_metadata->>'coverMediaId', '')::uuid else "coverMediaId" end,
    "isSimulation" = coalesce((p_metadata->>'isSimulation')::boolean, "isSimulation"),
    "entryBlockKey" = case when p_metadata ? 'entryBlockKey' then nullif(p_metadata->>'entryBlockKey', '') else "entryBlockKey" end,
    "changeSummary" = case when p_metadata ? 'changeSummary' then nullif(p_metadata->>'changeSummary', '') else "changeSummary" end,
    "references" = coalesce(p_metadata->'references', "references")
  where id = p_version_id
  returning "updatedAt" into v_updated;

  -- Substitui os blocos (gabaritos saem em cascata). As chaves (blockKey) são preservadas.
  delete from public."educationBlocks" where "versionId" = p_version_id;
  for b in select value from jsonb_array_elements(p_blocks) loop
    insert into public."educationBlocks" ("versionId", "blockKey", "blockType", "schemaVersion", position, props, navigation)
    values (
      p_version_id,
      b->>'blockKey',
      b->>'blockType',
      coalesce((b->>'schemaVersion')::integer, 1),
      v_position,
      coalesce(b->'props', '{}'::jsonb),
      coalesce(b->'navigation', '{}'::jsonb)
    )
    returning id into v_block;
    if b ? 'answerKey' and jsonb_typeof(b->'answerKey') = 'object' then
      insert into public."educationBlockSecrets" ("blockId", "answerKey") values (v_block, b->'answerKey');
    end if;
    v_position := v_position + 1;
  end loop;

  perform public.education_write_audit('version.saved', 'educationExperienceVersion', p_version_id,
          jsonb_build_object('blocks', jsonb_array_length(p_blocks)));
  return v_updated;
end $$;

revoke all on function public.education_save_draft(uuid, timestamptz, jsonb, jsonb) from public, anon;
grant execute on function public.education_save_draft(uuid, timestamptz, jsonb, jsonb) to authenticated;
