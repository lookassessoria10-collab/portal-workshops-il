-- Testes de segurança da IL Educação (RLS, grants, funções e imutabilidade editorial).
-- Executar SOMENTE em banco descartável: scripts/test-education-db.sh
-- Cada verificação imprime "ok - ..." ou interrompe com "FALHOU: ...".

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

create schema if not exists tests;
grant usage on schema tests to anon, authenticated, service_role;

create or replace function tests.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

create or replace function tests.fails(stmt text, msg text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'ok - % [%]', msg, sqlerrm;
    return;
  end;
  raise exception 'FALHOU (deveria ter sido bloqueado): %', msg;
end $$;

create or replace function tests.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
  select set_config('role', 'authenticated', false);
$$;
create or replace function tests.visitor() returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
  select set_config('role', 'anon', false);
$$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Identidades
\set u_admin_internal '''10000000-0000-0000-0000-000000000001'''
\set u_support '''10000000-0000-0000-0000-000000000002'''
\set u_a '''20000000-0000-0000-0000-00000000000a'''
\set u_b '''20000000-0000-0000-0000-00000000000b'''
\set u_c '''20000000-0000-0000-0000-00000000000c'''
\set u_editor '''30000000-0000-0000-0000-000000000001'''
\set u_reviewer '''30000000-0000-0000-0000-000000000002'''
\set u_eduadmin '''30000000-0000-0000-0000-000000000003'''
\set u_noprofile '''40000000-0000-0000-0000-000000000001'''

-- ---------------------------------------------------------------- dados base (superusuário)
reset role;
insert into auth.users (id, email) values
  (:u_admin_internal, 'admin@exemplo.test'), (:u_support, 'suporte@exemplo.test'),
  (:u_a, 'aluno.a@exemplo.test'), (:u_b, 'aluno.b@exemplo.test'), (:u_c, 'aluno.c@exemplo.test'),
  (:u_editor, 'editor@exemplo.test'), (:u_reviewer, 'revisor@exemplo.test'),
  (:u_eduadmin, 'eduadmin@exemplo.test'), (:u_noprofile, 'semperfil@exemplo.test');
insert into public.profiles (id, "fullName", email, role) values
  (:u_admin_internal, 'Admin Interno', 'admin@exemplo.test', 'admin'),
  (:u_support, 'Suporte Interno', 'suporte@exemplo.test', 'support');
insert into public.workshops (id, title, slug, "shortDescription", format, "startsAt", "endsAt",
  "registrationOpensAt", "registrationClosesAt", capacity, status)
values ('50000000-0000-0000-0000-000000000001', 'Workshop Demo', 'workshop-demo', 'Demo', 'presential',
  now() - interval '10 days', now() - interval '9 days', now() - interval '40 days', now() - interval '11 days', 20, 'completed');
insert into public.registrations (id, protocol, "workshopId", "fullName", whatsapp, "normalizedWhatsapp", email,
  "normalizedEmail", profession, city, state, status, "privacyAcceptedAt")
values ('60000000-0000-0000-0000-000000000001', 'IL-TESTE-1', '50000000-0000-0000-0000-000000000001',
  'Participante Fictícia', '(71) 90000-0000', '5571900000000', 'aluno.a@exemplo.test', 'aluno.a@exemplo.test',
  'Biomédica', 'Salvador', 'BA', 'present', now());
insert into public."internalNotes" ("registrationId", content) values ('60000000-0000-0000-0000-000000000001', 'nota interna');

-- ---------------------------------------------------------------- papéis educacionais
select tests.login(:u_editor);
select tests.fails($$insert into public."educationStaffRoles" ("userId", role) values ('30000000-0000-0000-0000-000000000001','educationAdmin')$$,
  'usuário sem papel não se autoconcede papel educacional');
reset role;
select tests.login(:u_admin_internal);
insert into public."educationStaffRoles" ("userId", role, "grantedBy") values
  (:u_eduadmin, 'educationAdmin', :u_admin_internal);
select tests.ok(not public.education_is_staff(), 'admin interno NÃO recebe papel editorial educacional implicitamente');
select tests.ok((select count(*) from public."educationBlockSecrets") = 0, 'admin interno sem papel educacional não lê gabaritos');
reset role;
select tests.login(:u_eduadmin);
insert into public."educationStaffRoles" ("userId", role, "grantedBy") values
  (:u_editor, 'educationEditor', :u_eduadmin), (:u_reviewer, 'technicalReviewer', :u_eduadmin);
select tests.ok(not public.is_internal(), 'admin educacional não é usuário interno do portal');
select tests.ok((select count(*) from public.registrations) = 0, 'admin educacional não lê inscrições');
reset role;

-- ---------------------------------------------------------------- cadastro de alunos
select tests.login(:u_a);
insert into public."educationProfiles" (id, "fullName", profession, state) values (:u_a, 'Aluna A', 'Biomédica', 'BA');
select tests.ok(public.education_is_active_student(), 'aluno A cadastrado e ativo');
select tests.ok(not public.is_internal(), 'perfil educacional NÃO torna o aluno interno');
select tests.fails($$insert into public."educationProfiles" (id, "fullName", profession) values ('20000000-0000-0000-0000-00000000000b','Outra','Biomédica')$$,
  'aluno não cria perfil para outro usuário');
select tests.fails($$update public."educationProfiles" set status = 'active', "statusReason" = 'x' where id = auth.uid()$$,
  'aluno não altera o próprio status');
select tests.fails($$insert into public.profiles (id, "fullName", email, role) values (auth.uid(), 'x', 'x@x.test', 'admin')$$,
  'aluno não se insere em profiles');
reset role;
select tests.login(:u_b);
select tests.fails($$insert into public."educationProfiles" (id, "fullName", profession, status) values ('20000000-0000-0000-0000-00000000000b','Aluno B','Dentista','active')$$,
  'coluna status não é gravável pelo aluno no cadastro');
insert into public."educationProfiles" (id, "fullName", profession) values (:u_b, 'Aluno B', 'Dentista');
reset role;
select tests.login(:u_c);
insert into public."educationProfiles" (id, "fullName", profession) values (:u_c, 'Aluno C', 'Enfermeira');
reset role;

-- ---------------------------------------------------------------- aluno x dados administrativos
select tests.login(:u_a);
select tests.ok((select count(*) from public.registrations) = 0, 'aluno não lê inscrições (inclusive a própria)');
select tests.ok((select count(*) from public."registrationAnswers") = 0, 'aluno não lê respostas de inscrição');
select tests.ok((select count(*) from public."internalNotes") = 0, 'aluno não lê notas internas');
select tests.ok((select count(*) from public."contactLogs") = 0, 'aluno não lê contatos');
select tests.ok((select count(*) from public.profiles) = 0, 'aluno não lê perfis internos');
select tests.ok((select count(*) from public."auditLogs") = 0, 'aluno não lê auditoria do portal');
select tests.ok((select count(*) from public."appSettings") = 0, 'aluno não lê configurações');
select tests.ok((select count(*) from public."messageTemplates") = 0, 'aluno não lê modelos de mensagem');
select tests.fails($$select * from public."portalAudienceSessions"$$, 'aluno não lê audiência do portal');
select tests.fails($$select * from public."adDailyStats"$$, 'aluno não lê estatísticas de anúncios');
select tests.fails($$select public.portal_audience_totals('production', current_date - 7, current_date, null)$$,
  'aluno não executa relatório de audiência') ;
update public.workshops set title = 'alterado por aluno';
reset role;
select tests.ok((select title from public.workshops limit 1) = 'Workshop Demo', 'aluno não altera workshops');
select tests.login('20000000-0000-0000-0000-00000000000a');
select tests.ok((select count(*) from public."educationProfiles") = 1, 'aluno vê apenas o próprio perfil educacional');
select tests.ok((select count(*) from public."educationStaffRoles") = 0, 'aluno não vê papéis da equipe');
select tests.fails($$insert into public."educationAccessGrants" ("userId", source, "scopeType") values (auth.uid(), 'manual', 'allPremium')$$,
  'aluno não libera acesso premium para si');
select tests.fails($$insert into public."educationProgress" ("userId", "experienceId", "versionId") values (auth.uid(), gen_random_uuid(), gen_random_uuid())$$,
  'aluno não grava progresso diretamente');
select tests.fails($$insert into public."educationAuditLogs" (action, "entityType") values ('x','y')$$,
  'aluno não grava auditoria educacional');
select tests.fails($$select * from public."educationInvitationAttempts"$$, 'aluno não lê tentativas de convite');
select tests.ok((select count(*) from public."educationInvitations") = 0, 'aluno não lista convites (nem hashes)');
reset role;

-- usuário Auth sem perfil algum
select tests.login(:u_noprofile);
select tests.ok(not public.education_is_active_student() and not public.is_internal(), 'conta Auth sem perfil não tem papel nenhum');
select tests.ok((public.education_redeem_invitation('x'))->>'status' = 'profileRequired', 'resgate exige perfil educacional');
reset role;

-- ---------------------------------------------------------------- conteúdo e fluxo editorial
select tests.login(:u_editor);
insert into public."educationExperiences" (id, slug, kind, "accessLevel", "createdBy") values
  ('70000000-0000-0000-0000-000000000001', 'demo-publica', 'visualChallenge', 'public', :u_editor),
  ('70000000-0000-0000-0000-000000000002', 'demo-gratuita', 'anatomy', 'free', :u_editor),
  ('70000000-0000-0000-0000-000000000003', 'demo-premium', 'simulatedCase', 'premium', :u_editor),
  ('70000000-0000-0000-0000-000000000004', 'demo-rascunho', 'productLab', 'free', :u_editor);
insert into public."educationExperienceVersions" (id, "experienceId", "versionNumber", title, "createdBy") values
  ('71000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', 1, 'Demonstração pública', :u_editor),
  ('71000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000002', 1, 'Demonstração gratuita', :u_editor),
  ('71000000-0000-0000-0000-000000000003', '70000000-0000-0000-0000-000000000003', 1, 'Demonstração premium', :u_editor),
  ('71000000-0000-0000-0000-000000000004', '70000000-0000-0000-0000-000000000004', 1, 'Rascunho', :u_editor);
insert into public."educationBlocks" (id, "versionId", "blockKey", "blockType", position, props) values
  ('72000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000001', 'pergunta-1', 'multipleChoice', 0, '{"prompt":"Marcador demonstrativo"}'),
  ('72000000-0000-0000-0000-000000000002', '71000000-0000-0000-0000-000000000002', 'texto-1', 'richText', 0, '{"body":"Marcador"}'),
  ('72000000-0000-0000-0000-000000000003', '71000000-0000-0000-0000-000000000003', 'decisao-1', 'branchingDecision', 0, '{"prompt":"Marcador"}'),
  ('72000000-0000-0000-0000-000000000004', '71000000-0000-0000-0000-000000000004', 'texto-1', 'richText', 0, '{"body":"Rascunho"}');
insert into public."educationBlockSecrets" ("blockId", "answerKey") values
  ('72000000-0000-0000-0000-000000000001', '{"correct":["b"]}'),
  ('72000000-0000-0000-0000-000000000003', '{"correct":["a"]}');
select tests.fails($$update public."educationExperienceVersions" set "editorialStatus" = 'published' where id = '71000000-0000-0000-0000-000000000001'$$,
  'editor não muda estado editorial por UPDATE direto');
select tests.fails($$update public."educationExperiences" set "currentVersionId" = '71000000-0000-0000-0000-000000000001' where id = '70000000-0000-0000-0000-000000000001'$$,
  'editor não aponta versão publicada manualmente');
select public.education_transition_version('71000000-0000-0000-0000-000000000001', 'inReview');
select public.education_transition_version('71000000-0000-0000-0000-000000000002', 'inReview');
select public.education_transition_version('71000000-0000-0000-0000-000000000003', 'inReview');
select tests.fails($$select public.education_transition_version('71000000-0000-0000-0000-000000000001', 'approved')$$,
  'editor não aprova');
update public."educationBlocks" set props = '{"prompt":"alterado"}' where id = '72000000-0000-0000-0000-000000000001';
select tests.ok((select props->>'prompt' from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000001') = 'Marcador demonstrativo',
  'bloco em revisão não é alterado pelo editor (RLS)');
reset role;

select tests.login(:u_reviewer);
select tests.ok((select count(*) from public."educationBlockSecrets") = 2, 'revisor técnico lê gabaritos para revisar');
select tests.fails($$select public.education_transition_version('71000000-0000-0000-0000-000000000001', 'changesRequested', '')$$,
  'pedido de ajuste exige justificativa');
select public.education_transition_version('71000000-0000-0000-0000-000000000001', 'approved', 'Conferido (teste).');
select public.education_transition_version('71000000-0000-0000-0000-000000000002', 'approved');
select public.education_transition_version('71000000-0000-0000-0000-000000000003', 'approved');
select tests.fails($$select public.education_transition_version('71000000-0000-0000-0000-000000000001', 'published')$$,
  'revisor não publica');
select tests.ok(not public.is_internal() and (select count(*) from public.registrations) = 0,
  'revisor técnico externo não acessa dados do portal');
reset role;

select tests.login(:u_eduadmin);
select public.education_transition_version('71000000-0000-0000-0000-000000000001', 'published');
select public.education_transition_version('71000000-0000-0000-0000-000000000002', 'published');
select public.education_transition_version('71000000-0000-0000-0000-000000000003', 'published');
reset role;

-- service_role/superusuário também não altera versão publicada (gatilho)
select tests.fails($$update public."educationBlocks" set props = '{}' where id = '72000000-0000-0000-0000-000000000001'$$,
  'nem o servidor altera bloco publicado silenciosamente');
select tests.fails($$update public."educationExperienceVersions" set title = 'x' where id = '71000000-0000-0000-0000-000000000001'$$,
  'nem o servidor altera metadados de versão publicada');
select tests.ok((select count(*) from public."educationReviews" where "versionId" = '71000000-0000-0000-0000-000000000001') = 3,
  'histórico de revisão registrado (envio, aprovação, publicação)');

-- autor não revisa a própria versão
select tests.login(:u_eduadmin);
insert into public."educationExperiences" (id, slug, kind, "createdBy") values
  ('70000000-0000-0000-0000-000000000005', 'autoria-propria', 'interactiveLesson', :u_eduadmin);
insert into public."educationExperienceVersions" (id, "experienceId", "versionNumber", title, "createdBy") values
  ('71000000-0000-0000-0000-000000000005', '70000000-0000-0000-0000-000000000005', 1, 'Autoria própria', :u_eduadmin);
select public.education_transition_version('71000000-0000-0000-0000-000000000005', 'inReview');
select tests.fails($$select public.education_transition_version('71000000-0000-0000-0000-000000000005', 'approved')$$,
  'autor (mesmo admin) não aprova a própria versão');
reset role;

-- ---------------------------------------------------------------- visitante (anon)
select tests.visitor();
select tests.ok((select count(*) from public."educationBlocks") = 1, 'visitante vê apenas blocos da experiência pública');
select tests.ok((select count(*) from public."educationExperienceVersions") = 1, 'visitante vê apenas metadados da versão pública');
select tests.fails($$select * from public."educationBlockSecrets"$$, 'visitante não lê gabaritos');
select tests.fails($$select * from public."educationProfiles"$$, 'visitante não lê perfis educacionais');
reset role;

-- ---------------------------------------------------------------- aluno x conteúdo
select tests.login(:u_a);
select tests.ok((select count(*) from public."educationBlockSecrets") = 0, 'aluno não lê gabaritos');
select tests.ok((select count(*) from public."educationExperiences") = 3, 'catálogo mostra publicadas (inclusive premium bloqueada), não rascunho');
select tests.ok((select count(*) from public."educationExperienceVersions" where "editorialStatus" not in ('published','archived')) = 0,
  'aluno não vê rascunhos/versões em revisão');
select tests.ok(exists(select 1 from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000002'), 'aluno vê bloco gratuito');
select tests.ok(not exists(select 1 from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000003'), 'aluno sem acesso não vê bloco premium');
select tests.ok(not exists(select 1 from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000004'), 'aluno não vê bloco de rascunho');
insert into public."educationFavorites" ("userId", "experienceId") values (:u_a, '70000000-0000-0000-0000-000000000002');
select tests.fails($$insert into public."educationFavorites" ("userId", "experienceId") values (auth.uid(), '70000000-0000-0000-0000-000000000004')$$,
  'aluno não favorita experiência não publicada');
select tests.fails($$insert into public."educationFavorites" ("userId", "experienceId") values ('20000000-0000-0000-0000-00000000000b', '70000000-0000-0000-0000-000000000002')$$,
  'aluno não cria favorito em nome de outro');
reset role;

-- ---------------------------------------------------------------- convites e acessos
-- token de teste (o servidor gera 32 bytes aleatórios; aqui um valor fixo fictício)
select tests.login(:u_eduadmin);
insert into public."educationInvitations" (id, "tokenHash", label, origin, "workshopId", "registrationId", "accessDurationDays", "expiresAt", "maxUses", "createdBy")
values
  ('80000000-0000-0000-0000-000000000001', encode(sha256(convert_to('convite-teste-valido-0001', 'UTF8')), 'hex'),
   'Piloto teste', 'workshop', '50000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 30, now() + interval '7 days', 1, :u_eduadmin),
  ('80000000-0000-0000-0000-000000000002', encode(sha256(convert_to('convite-teste-expirado-01', 'UTF8')), 'hex'),
   'Expirado', 'manual', null, null, 30, now() - interval '1 minute', 5, :u_eduadmin),
  ('80000000-0000-0000-0000-000000000003', encode(sha256(convert_to('convite-teste-revogado-01', 'UTF8')), 'hex'),
   'Revogado', 'manual', null, null, null, now() + interval '7 days', 5, :u_eduadmin);
update public."educationInvitations" set "revokedAt" = now(), "revokedBy" = :u_eduadmin where id = '80000000-0000-0000-0000-000000000003';
select tests.fails($$update public."educationInvitations" set "useCount" = 0$$, 'nem o admin zera contador de uso por UPDATE');
reset role;

select tests.login(:u_a);
select tests.ok((public.education_redeem_invitation('token-inexistente-123456'))->>'status' = 'invalid', 'token inexistente → invalid');
select tests.ok((public.education_redeem_invitation('convite-teste-expirado-01'))->>'status' = 'unavailable', 'convite expirado → unavailable');
select tests.ok((public.education_redeem_invitation('convite-teste-revogado-01'))->>'status' = 'unavailable', 'convite revogado → unavailable');
select tests.ok((public.education_redeem_invitation('convite-teste-valido-0001'))->>'status' = 'ok', 'convite válido resgatado');
select tests.ok((public.education_redeem_invitation('convite-teste-valido-0001'))->>'status' = 'alreadyRedeemed', 'segundo resgate do mesmo aluno não duplica');
select tests.ok((select count(*) from public."educationAccessGrants") = 1, 'aluno vê o próprio acesso concedido');
select tests.ok((select "endsAt" > now() + interval '29 days' from public."educationAccessGrants" limit 1), 'acesso temporário de 30 dias');
select tests.ok(exists(select 1 from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000003'), 'com acesso, aluno vê bloco premium');
select tests.ok((select count(*) from public.registrations) = 0, 'convite de workshop não expõe a inscrição ao aluno');
reset role;

select tests.login(:u_b);
select tests.ok((public.education_redeem_invitation('convite-teste-valido-0001'))->>'status' = 'unavailable', 'convite de uso único não serve a outro aluno');
select tests.ok((select count(*) from public."educationAccessGrants") = 0, 'aluno B não vê acessos do aluno A');
select tests.ok((select count(*) from public."educationFavorites") = 0, 'aluno B não vê favoritos do aluno A');
select tests.ok(not exists(select 1 from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000003'), 'aluno B continua sem premium');
reset role;

-- limite de tentativas
select tests.login(:u_c);
do $$ begin for i in 1..10 loop perform public.education_redeem_invitation('tentativa-errada-' || lpad(i::text, 8, '0')); end loop; end $$;
select tests.ok((public.education_redeem_invitation('convite-teste-valido-0001'))->>'status' = 'rateLimited', 'tentativas excessivas → rateLimited');
reset role;

-- revogação e expiração
select tests.login(:u_eduadmin);
update public."educationAccessGrants" set "revokedAt" = now(), "revokedBy" = :u_eduadmin, "revokeReason" = 'teste'
 where "userId" = :u_a;
insert into public."educationAccessGrants" ("userId", source, "scopeType", "startsAt", "endsAt", "grantedBy")
values (:u_b, 'manual', 'allPremium', now() - interval '10 days', now() - interval '1 day', :u_eduadmin);
insert into public."educationAccessGrants" ("userId", source, "scopeType", "scopeId", "startsAt", "grantedBy")
values (:u_c, 'manual', 'experience', '70000000-0000-0000-0000-000000000003', now() + interval '1 day', :u_eduadmin);
select tests.fails($$insert into public."educationAccessGrants" ("userId", source, "scopeType") values ('20000000-0000-0000-0000-00000000000c', 'invitation', 'allPremium')$$,
  'acesso do tipo convite só nasce pelo resgate');
reset role;
select tests.login(:u_a);
select tests.ok(not exists(select 1 from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000003'), 'acesso revogado bloqueia premium');
reset role;
select tests.login(:u_b);
select tests.ok(not exists(select 1 from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000003'), 'acesso expirado bloqueia premium');
reset role;
select tests.login(:u_c);
select tests.ok(not exists(select 1 from public."educationBlocks" where id = '72000000-0000-0000-0000-000000000003'), 'acesso com início futuro ainda não vale');
reset role;

-- ---------------------------------------------------------------- progresso fixado na versão
-- servidor (superusuário/service_role) grava progresso do aluno A na versão 1 da gratuita
insert into public."educationProgress" (id, "userId", "experienceId", "versionId", "currentBlockKey")
values ('90000000-0000-0000-0000-000000000001', :u_a, '70000000-0000-0000-0000-000000000002', '71000000-0000-0000-0000-000000000002', 'texto-1');
insert into public."educationResponses" ("userId", "progressId", "versionId", "blockKey", response, "isCorrect")
values (:u_a, '90000000-0000-0000-0000-000000000001', '71000000-0000-0000-0000-000000000002', 'texto-1', '{"seen":true}', null);

select tests.login(:u_editor);
select public.education_create_version_from('71000000-0000-0000-0000-000000000002') as v2 \gset
select tests.ok((select "versionNumber" from public."educationExperienceVersions" where id = :'v2') = 2, 'nova versão criada como v2');
select tests.ok((select count(*) from public."educationBlocks" where "versionId" = :'v2') = 1, 'blocos copiados para a nova versão');
update public."educationBlocks" set props = '{"body":"Marcador v2"}' where "versionId" = :'v2';
select public.education_transition_version(:'v2', 'inReview');
reset role;
select tests.login(:u_reviewer);
select public.education_transition_version(:'v2', 'approved');
reset role;
select tests.login(:u_eduadmin);
select public.education_transition_version(:'v2', 'published');
reset role;
select tests.ok((select "editorialStatus" from public."educationExperienceVersions" where id = '71000000-0000-0000-0000-000000000002') = 'archived',
  'versão anterior arquivada ao publicar a nova');
select tests.ok((select props->>'body' from public."educationBlocks" where "versionId" = '71000000-0000-0000-0000-000000000002') = 'Marcador',
  'conteúdo da versão anterior preservado');

select tests.login(:u_a);
select tests.ok(exists(select 1 from public."educationBlocks" where "versionId" = '71000000-0000-0000-0000-000000000002'),
  'aluno com progresso continua vendo a versão em que começou');
select tests.ok((select count(*) from public."educationProgress") = 1 and (select count(*) from public."educationResponses") = 1,
  'aluno lê o próprio progresso e respostas');
reset role;
select tests.login(:u_b);
select tests.ok(not exists(select 1 from public."educationBlocks" where "versionId" = '71000000-0000-0000-0000-000000000002'),
  'aluno novo não vê a versão arquivada');
select tests.ok(exists(select 1 from public."educationBlocks" where "versionId" = :'v2'), 'aluno novo vê a versão atual');
select tests.ok((select count(*) from public."educationProgress") = 0 and (select count(*) from public."educationResponses") = 0,
  'aluno B não consulta progresso/respostas do aluno A');
reset role;

-- ---------------------------------------------------------------- suspensão
update public."educationProfiles" set status = 'suspended', "statusReason" = 'teste' where id = :u_b;
select tests.login(:u_b);
select tests.ok(not public.education_is_active_student(), 'aluno suspenso não é ativo');
select tests.ok(not exists(select 1 from public."educationBlocks" where "versionId" = :'v2'), 'aluno suspenso perde acesso a conteúdo gratuito');
reset role;

-- ---------------------------------------------------------------- termos e exclusão
select tests.login(:u_a);
select tests.ok(not public.education_has_accepted_current_terms(), 'termos ainda não aceitos');
select public.education_accept_terms(id) from public."educationTermsVersions" where "isCurrent";
select tests.ok(public.education_has_accepted_current_terms(), 'aceite registrado com a versão vigente');
select public.education_request_account_deletion();
select tests.ok((select "deletionRequestedAt" is not null from public."educationProfiles" where id = auth.uid()), 'pedido de exclusão registrado');
reset role;

-- ---------------------------------------------------------------- equipe interna continua funcionando
select tests.login(:u_support);
select tests.ok((select count(*) from public.registrations) = 1, 'suporte interno continua lendo inscrições');
select tests.ok((select count(*) from public."educationProfiles") = 0, 'suporte interno sem papel educacional não lê alunos');
reset role;

select tests.login(:u_editor);
select tests.ok((select count(*) from public."educationProfiles") = 0, 'editor educacional não lê dados de alunos');
select tests.ok((select count(*) from public."educationInvitations") = 0, 'editor educacional não lê convites');
reset role;

\echo 'education_rls.test.sql: todos os testes passaram'
