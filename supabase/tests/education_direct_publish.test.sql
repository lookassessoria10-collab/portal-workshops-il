-- Testes da migração 009 (publicação direta). Roda depois dos demais, em banco descartável.
\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

\set u_eduadmin '''30000000-0000-0000-0000-000000000003'''
\set u_editor '''30000000-0000-0000-0000-000000000001'''

reset role;
select tests.login(:u_eduadmin);
insert into public."educationExperiences" (id, slug, kind, "createdBy") values
  ('b0000000-0000-0000-0000-000000000001', 'direta-teste', 'interactiveLesson', :u_eduadmin);
insert into public."educationExperienceVersions" (id, "experienceId", "versionNumber", title, "createdBy") values
  ('b1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 1, 'Direta teste', :u_eduadmin);
select tests.fails($$select public.education_transition_version('b1000000-0000-0000-0000-000000000001', 'published')$$,
  'admin sem a permissão individual não publica rascunho');
select tests.fails($$update public."educationStaffRoles" set "canPublishDirectly" = true where "userId" = auth.uid()$$,
  'admin não libera a publicação direta para si mesmo pelo site');
reset role;

select set_config('request.jwt.claims', '', false);
update public."educationStaffRoles" set "canPublishDirectly" = true where "userId" = :u_eduadmin and role = 'educationAdmin';
update public."educationStaffRoles" set "canPublishDirectly" = true where "userId" = :u_editor;

select tests.login(:u_editor);
select tests.ok(not public.education_can_publish_directly(), 'a permissão não vale para quem não é admin educacional');
reset role;

select tests.login(:u_eduadmin);
select tests.ok(public.education_can_publish_directly(), 'admin marcado pode publicar direto');
select public.education_transition_version('b1000000-0000-0000-0000-000000000001', 'inReview');
select tests.fails($$select public.education_transition_version('b1000000-0000-0000-0000-000000000001', 'approved')$$,
  'aprovar a própria versão continua bloqueado');
select public.education_transition_version('b1000000-0000-0000-0000-000000000001', 'published');
select tests.ok((select "currentVersionId" = 'b1000000-0000-0000-0000-000000000001' from public."educationExperiences" where id = 'b0000000-0000-0000-0000-000000000001'),
  'publicação direta põe a versão no ar');
select tests.ok((select "reviewerId" is null and "approvedBy" = auth.uid() from public."educationExperienceVersions" where id = 'b1000000-0000-0000-0000-000000000001'),
  'publicação direta não finge que houve revisor');
select tests.ok(exists(select 1 from public."educationReviews" where "versionId" = 'b1000000-0000-0000-0000-000000000001' and decision = 'published' and note like '%sem revisão%'),
  'histórico mostra que não houve revisão');
select public.education_create_version_from('b1000000-0000-0000-0000-000000000001') as v2 \gset
select public.education_transition_version(:'v2', 'published');
select tests.ok((select "editorialStatus" = 'archived' from public."educationExperienceVersions" where id = 'b1000000-0000-0000-0000-000000000001'),
  'publicar a nova versão direto do rascunho arquiva a anterior');
reset role;
select tests.ok(exists(select 1 from public."educationAuditLogs" where action = 'version.published' and details->>'withoutReview' = 'true'),
  'auditoria registra a publicação sem revisão');
\echo 'education_direct_publish.test.sql: todos os testes passaram'
