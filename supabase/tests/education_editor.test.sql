-- Testes da migração 008 (salvamento atômico do editor). Roda depois de education_rls.test.sql,
-- reaproveitando usuários e papéis criados lá. Banco descartável apenas.
\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

\set u_a '''20000000-0000-0000-0000-00000000000a'''
\set u_editor '''30000000-0000-0000-0000-000000000001'''
\set u_reviewer '''30000000-0000-0000-0000-000000000002'''
\set u_eduadmin '''30000000-0000-0000-0000-000000000003'''

reset role;
select tests.login(:u_editor);
insert into public."educationExperiences" (id, slug, kind, "createdBy") values
  ('a0000000-0000-0000-0000-000000000001', 'editor-teste', 'interactiveLesson', :u_editor);
insert into public."educationExperienceVersions" (id, "experienceId", "versionNumber", title, "createdBy") values
  ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 1, 'Editor teste', :u_editor);
select "updatedAt" as stamp from public."educationExperienceVersions" where id = 'a1000000-0000-0000-0000-000000000001' \gset

select public.education_save_draft('a1000000-0000-0000-0000-000000000001', :'stamp',
  '{"title":"Título salvo","summary":"Resumo","estimatedMinutes":"7","isSimulation":true}'::jsonb,
  '[{"blockKey":"intro","blockType":"richText","props":{"body":"Texto"}},
    {"blockKey":"q1","blockType":"multipleChoice","props":{"prompt":"?","options":[{"id":"a","label":"A"},{"id":"b","label":"B"}]},"answerKey":{"correctOptionId":"b"}}]'::jsonb) as stamp2 \gset
select tests.ok((select title = 'Título salvo' and "estimatedMinutes" = 7 and "isSimulation" from public."educationExperienceVersions" where id = 'a1000000-0000-0000-0000-000000000001'),
  'editor salva metadados do rascunho');
select tests.ok((select string_agg("blockKey", ',' order by position) from public."educationBlocks" where "versionId" = 'a1000000-0000-0000-0000-000000000001') = 'intro,q1',
  'blocos salvos na ordem enviada');
select tests.ok((select count(*) from public."educationBlockSecrets" s join public."educationBlocks" b on b.id = s."blockId"
                 where b."versionId" = 'a1000000-0000-0000-0000-000000000001') = 1, 'gabarito salvo junto');
select tests.fails($$select public.education_save_draft('a1000000-0000-0000-0000-000000000001', now() - interval '1 day', '{}', '[]')$$,
  'gravação concorrente desatualizada é recusada');
select tests.fails($$select public.education_save_draft('a1000000-0000-0000-0000-000000000001', null, '{}',
  '[{"blockKey":"x","blockType":"richText","props":{}},{"blockKey":"x","blockType":"richText","props":{}}]')$$,
  'chave de bloco repetida desfaz a gravação inteira');
select tests.ok((select count(*) from public."educationBlocks" where "versionId" = 'a1000000-0000-0000-0000-000000000001') = 2,
  'falha não deixa o rascunho pela metade (transação)');
select public.education_save_draft('a1000000-0000-0000-0000-000000000001', :'stamp2', '{}', '[{"blockKey":"so-um","blockType":"richText","props":{"body":"x"}}]');
select tests.ok((select count(*) from public."educationBlocks" where "versionId" = 'a1000000-0000-0000-0000-000000000001') = 1,
  'blocos removidos no editor são removidos no banco');
select public.education_transition_version('a1000000-0000-0000-0000-000000000001', 'inReview');
select tests.fails($$select public.education_save_draft('a1000000-0000-0000-0000-000000000001', null, '{"title":"x"}', '[]')$$,
  'versão em revisão não é salva pelo editor');
reset role;

select tests.login(:u_reviewer);
select tests.fails($$select public.education_save_draft('a1000000-0000-0000-0000-000000000001', null, '{}', '[]')$$,
  'revisor técnico não edita conteúdo');
select public.education_write_audit('review.opened', 'educationExperienceVersion', 'a1000000-0000-0000-0000-000000000001', '{}');
select tests.fails($$select public.education_write_audit('x;drop', 'y', null, '{}')$$, 'ação de auditoria com formato inválido é recusada');
reset role;

select tests.login(:u_a);
select tests.fails($$select public.education_save_draft('a1000000-0000-0000-0000-000000000001', null, '{}', '[]')$$, 'aluno não usa o editor');
select tests.fails($$select public.education_write_audit('x.y', 'z', null, '{}')$$, 'aluno não grava auditoria');
reset role;

select tests.ok((select count(*) from public."educationAuditLogs" where action in ('version.saved','review.opened')) >= 3,
  'salvamentos e ações da equipe registrados na auditoria');
\echo 'education_editor.test.sql: todos os testes passaram'
