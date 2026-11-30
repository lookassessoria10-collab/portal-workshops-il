-- 005 · Audiência do portal
--
-- Migração somente aditiva:
--   * cria tabelas próprias de audiência (prefixo "portalAudience");
--   * cria funções de coleta, relatório e limpeza;
--   * cria um índice novo em "registrationStatusHistory" para ler a primeira confirmação.
-- Não altera, renomeia nem remove colunas, tabelas, políticas ou dados existentes.
-- A versão anterior da aplicação continua funcionando com o banco migrado, pois não
-- conhece nem depende destas estruturas.
--
-- Nenhuma tabela de audiência guarda IP, nome, telefone, e-mail, protocolo, respostas de
-- formulário ou URL completa. Visitante e sessão são identificadores aleatórios gerados pelo
-- servidor, gravados aqui apenas como HMAC (chave secreta fica somente no servidor).
-- Datas de relatório usam o fuso America/Bahia.

create extension if not exists "pgcrypto";

-- Períodos em que a coleta esteve ativa em cada ambiente. Fora deles não há medição.
create table if not exists public."portalAudienceCollectionPeriods" (
  id uuid primary key default gen_random_uuid(),
  environment text not null check (environment in ('production', 'preview', 'development')),
  "startedAt" timestamptz not null default now(),
  "endedAt" timestamptz,
  "lastEventAt" timestamptz,
  methodology text not null default 'il-audience-v1',
  note text,
  constraint "portalAudienceCollectionPeriods_range" check ("endedAt" is null or "endedAt" >= "startedAt")
);
create unique index if not exists "portalAudienceCollectionPeriods_open_idx"
  on public."portalAudienceCollectionPeriods" (environment) where "endedAt" is null;

-- Visualizações agregadas por dia (America/Bahia), tipo de página e workshop. Somáveis entre dias.
-- "workshopId" não tem FK de propósito: excluir um workshop sem inscrições continua funcionando
-- e a visita já contada permanece no total do portal.
create table if not exists public."portalAudienceDailyViews" (
  environment text not null check (environment in ('production', 'preview', 'development')),
  day date not null,
  "pageType" text not null check ("pageType" in ('home', 'workshop_detail', 'registration_form', 'registration_success', 'privacy', 'other')),
  "workshopId" uuid,
  views integer not null default 0 check (views >= 0),
  "updatedAt" timestamptz not null default now(),
  constraint "portalAudienceDailyViews_key" unique nulls not distinct (environment, day, "pageType", "workshopId")
);
create index if not exists "portalAudienceDailyViews_workshop_day_idx"
  on public."portalAudienceDailyViews" (environment, "workshopId", day);

-- Presença de um visitante (identificador aleatório) em um dia. "workshopId" nulo = portal inteiro.
-- Permite contar visitantes únicos deduplicados em qualquer intervalo dentro da retenção.
create table if not exists public."portalAudienceVisitorDays" (
  environment text not null check (environment in ('production', 'preview', 'development')),
  day date not null,
  "workshopId" uuid,
  "visitorKey" text not null check (char_length("visitorKey") between 16 and 128),
  constraint "portalAudienceVisitorDays_key" unique nulls not distinct (environment, day, "workshopId", "visitorKey")
);
create index if not exists "portalAudienceVisitorDays_workshop_day_idx"
  on public."portalAudienceVisitorDays" (environment, "workshopId", day);

-- Sessões: período de navegação encerrado após 30 minutos sem atividade.
-- A sessão pertence ao dia (America/Bahia) em que começou, mesmo que atravesse a meia-noite.
create table if not exists public."portalAudienceSessions" (
  environment text not null check (environment in ('production', 'preview', 'development')),
  "sessionKey" text not null check (char_length("sessionKey") between 16 and 128),
  "visitorKey" text,
  "startedAt" timestamptz not null default now(),
  "startedDay" date not null,
  "lastSeenAt" timestamptz not null default now(),
  "landingPageType" text not null,
  channel text not null,
  "utmSource" text check ("utmSource" is null or char_length("utmSource") <= 64),
  "utmMedium" text check ("utmMedium" is null or char_length("utmMedium") <= 64),
  "utmCampaign" text check ("utmCampaign" is null or char_length("utmCampaign") <= 64),
  "referrerDomain" text check ("referrerDomain" is null or char_length("referrerDomain") <= 253),
  "pageViews" integer not null default 0,
  primary key (environment, "sessionKey")
);
create index if not exists "portalAudienceSessions_day_idx"
  on public."portalAudienceSessions" (environment, "startedDay");

-- Etapas por sessão e workshop: detalhe aberto, formulário iniciado e inscrição concluída.
-- O período é o dia (America/Bahia) do primeiro contato da sessão com o workshop.
create table if not exists public."portalAudienceSessionWorkshops" (
  environment text not null check (environment in ('production', 'preview', 'development')),
  "sessionKey" text not null,
  "workshopId" uuid not null,
  "firstSeenAt" timestamptz not null default now(),
  "firstSeenDay" date not null,
  "detailViewedAt" timestamptz,
  "formStartedAt" timestamptz,
  "registrationCompletedAt" timestamptz,
  "registrationId" uuid,
  primary key (environment, "sessionKey", "workshopId")
);
create index if not exists "portalAudienceSessionWorkshops_day_idx"
  on public."portalAudienceSessionWorkshops" (environment, "firstSeenDay", "workshopId");
create index if not exists "portalAudienceSessionWorkshops_registration_idx"
  on public."portalAudienceSessionWorkshops" ("registrationId") where "registrationId" is not null;

-- Recibos de eventos para descartar reenvios do mesmo evento (retenção curta).
create table if not exists public."portalAudienceEventReceipts" (
  "eventId" uuid primary key,
  environment text not null,
  "receivedAt" timestamptz not null default now()
);
create index if not exists "portalAudienceEventReceipts_received_idx"
  on public."portalAudienceEventReceipts" ("receivedAt");

-- Limite de requisições por origem de rede (chave HMAC do IP + janela de 1 minuto). Retenção curta.
create table if not exists public."portalAudienceRateLimits" (
  "bucketKey" text primary key,
  "windowStart" timestamptz not null,
  hits integer not null default 0
);
create index if not exists "portalAudienceRateLimits_window_idx"
  on public."portalAudienceRateLimits" ("windowStart");

-- Índice novo (aditivo) para localizar a primeira confirmação de cada inscrição por data.
create index if not exists "registrationStatusHistory_newStatus_changedAt_idx"
  on public."registrationStatusHistory" ("newStatus", "changedAt", "registrationId");

-- RLS ligado e nenhuma política: visitantes e usuários comuns não leem nem escrevem diretamente.
alter table public."portalAudienceCollectionPeriods" enable row level security;
alter table public."portalAudienceDailyViews" enable row level security;
alter table public."portalAudienceVisitorDays" enable row level security;
alter table public."portalAudienceSessions" enable row level security;
alter table public."portalAudienceSessionWorkshops" enable row level security;
alter table public."portalAudienceEventReceipts" enable row level security;
alter table public."portalAudienceRateLimits" enable row level security;

revoke all on table public."portalAudienceCollectionPeriods" from anon, authenticated;
revoke all on table public."portalAudienceDailyViews" from anon, authenticated;
revoke all on table public."portalAudienceVisitorDays" from anon, authenticated;
revoke all on table public."portalAudienceSessions" from anon, authenticated;
revoke all on table public."portalAudienceSessionWorkshops" from anon, authenticated;
revoke all on table public."portalAudienceEventReceipts" from anon, authenticated;
revoke all on table public."portalAudienceRateLimits" from anon, authenticated;

-- Quem pode ler relatórios: chamadas do servidor (service_role) ou perfis internos ativos.
create or replace function public.can_read_portal_audience()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role'
    or public.is_internal()
$$;

create or replace function public.portal_audience_is_service_role()
returns boolean
language sql
stable
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role'
$$;

-- Coleta: grava um evento de forma atômica e idempotente.
-- Retorna 'recorded', 'duplicate', 'rate_limited' ou 'ignored'.
create or replace function public.record_portal_audience_event(
  p_event_id uuid,
  p_environment text,
  p_event_type text,
  p_page_type text,
  p_workshop_id uuid default null,
  p_session_key text default null,
  p_visitor_key text default null,
  p_channel text default 'unidentified',
  p_utm_source text default null,
  p_utm_medium text default null,
  p_utm_campaign text default null,
  p_referrer_domain text default null,
  p_rate_key text default null,
  p_rate_limit integer default 120,
  p_registration_id uuid default null
)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_day date := (clock_timestamp() at time zone 'America/Bahia')::date;
  v_hits integer;
  v_workshop uuid := p_workshop_id;
  v_page_type text := p_page_type;
  v_session_exists boolean := false;
begin
  if not public.portal_audience_is_service_role() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if p_event_id is null
    or p_environment not in ('production', 'preview', 'development')
    or p_event_type not in ('page_view', 'form_start', 'registration_completed')
    or p_page_type not in ('home', 'workshop_detail', 'registration_form', 'registration_success', 'privacy', 'other') then
    return 'ignored';
  end if;

  -- Limite de abuso por janela de 1 minuto.
  if p_rate_key is not null then
    insert into public."portalAudienceRateLimits" as rl ("bucketKey", "windowStart", hits)
    values (p_rate_key || ':' || to_char(date_trunc('minute', v_now at time zone 'UTC'), 'YYYYMMDDHH24MI'), date_trunc('minute', v_now), 1)
    on conflict ("bucketKey") do update set hits = rl.hits + 1
    returning hits into v_hits;
    if v_hits > greatest(coalesce(p_rate_limit, 120), 1) then
      return 'rate_limited';
    end if;
  end if;

  -- Reenvio do mesmo evento não conta de novo.
  insert into public."portalAudienceEventReceipts" ("eventId", environment, "receivedAt")
  values (p_event_id, p_environment, v_now)
  on conflict ("eventId") do nothing;
  if not found then
    return 'duplicate';
  end if;

  -- O workshop precisa existir; o ID estável é o que fica registrado.
  if v_workshop is not null and not exists (select 1 from public.workshops w where w.id = v_workshop) then
    v_workshop := null;
  end if;
  if v_workshop is null and v_page_type in ('workshop_detail', 'registration_form') then
    if p_event_type <> 'page_view' then
      return 'ignored';
    end if;
    v_page_type := 'other';
  end if;
  if p_event_type in ('form_start', 'registration_completed') and v_workshop is null then
    return 'ignored';
  end if;

  -- Conclusão de inscrição só é atribuída a uma sessão já existente.
  if p_event_type = 'registration_completed' then
    if p_session_key is null then
      return 'ignored';
    end if;
    select true into v_session_exists
    from public."portalAudienceSessions" s
    where s.environment = p_environment and s."sessionKey" = p_session_key;
    if not coalesce(v_session_exists, false) then
      return 'ignored';
    end if;
  end if;

  if p_session_key is not null then
    insert into public."portalAudienceSessions" as s (
      environment, "sessionKey", "visitorKey", "startedAt", "startedDay", "lastSeenAt", "landingPageType",
      channel, "utmSource", "utmMedium", "utmCampaign", "referrerDomain", "pageViews"
    )
    values (
      p_environment, p_session_key, p_visitor_key, v_now, v_day, v_now, v_page_type,
      coalesce(nullif(p_channel, ''), 'unidentified'), p_utm_source, p_utm_medium, p_utm_campaign, p_referrer_domain,
      case when p_event_type = 'page_view' then 1 else 0 end
    )
    on conflict (environment, "sessionKey") do update set
      "lastSeenAt" = excluded."lastSeenAt",
      "visitorKey" = coalesce(s."visitorKey", excluded."visitorKey"),
      "pageViews" = s."pageViews" + case when p_event_type = 'page_view' then 1 else 0 end;
  end if;

  if p_event_type = 'page_view' then
    insert into public."portalAudienceDailyViews" as v (environment, day, "pageType", "workshopId", views, "updatedAt")
    values (p_environment, v_day, v_page_type, v_workshop, 1, v_now)
    on conflict on constraint "portalAudienceDailyViews_key"
    do update set views = v.views + 1, "updatedAt" = excluded."updatedAt";

    if p_visitor_key is not null then
      insert into public."portalAudienceVisitorDays" (environment, day, "workshopId", "visitorKey")
      values (p_environment, v_day, null, p_visitor_key)
      on conflict on constraint "portalAudienceVisitorDays_key" do nothing;
      if v_page_type = 'workshop_detail' and v_workshop is not null then
        insert into public."portalAudienceVisitorDays" (environment, day, "workshopId", "visitorKey")
        values (p_environment, v_day, v_workshop, p_visitor_key)
        on conflict on constraint "portalAudienceVisitorDays_key" do nothing;
      end if;
    end if;
  end if;

  if p_session_key is not null and v_workshop is not null then
    insert into public."portalAudienceSessionWorkshops" as sw (
      environment, "sessionKey", "workshopId", "firstSeenAt", "firstSeenDay",
      "detailViewedAt", "formStartedAt", "registrationCompletedAt", "registrationId"
    )
    values (
      p_environment, p_session_key, v_workshop, v_now, v_day,
      case when p_event_type = 'page_view' and v_page_type = 'workshop_detail' then v_now end,
      case when p_event_type = 'form_start' then v_now end,
      case when p_event_type = 'registration_completed' then v_now end,
      case when p_event_type = 'registration_completed' then p_registration_id end
    )
    on conflict (environment, "sessionKey", "workshopId") do update set
      "detailViewedAt" = coalesce(sw."detailViewedAt", excluded."detailViewedAt"),
      "formStartedAt" = coalesce(sw."formStartedAt", excluded."formStartedAt"),
      "registrationCompletedAt" = coalesce(sw."registrationCompletedAt", excluded."registrationCompletedAt"),
      "registrationId" = coalesce(sw."registrationId", excluded."registrationId");
  end if;

  -- Abre o período de cobertura na primeira coleta e registra a última coleta (no máximo a cada 5 min).
  insert into public."portalAudienceCollectionPeriods" (environment, "startedAt", "lastEventAt")
  values (p_environment, v_now, v_now)
  on conflict (environment) where "endedAt" is null do nothing;
  update public."portalAudienceCollectionPeriods"
  set "lastEventAt" = v_now
  where environment = p_environment and "endedAt" is null
    and ("lastEventAt" is null or "lastEventAt" < v_now - interval '5 minutes');

  return 'recorded';
end;
$$;

-- Fecha o período aberto quando a coleta é desativada no ambiente.
create or replace function public.close_portal_audience_collection_period(p_environment text, p_note text default null)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.portal_audience_is_service_role() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  update public."portalAudienceCollectionPeriods"
  set "endedAt" = greatest(coalesce("lastEventAt", "startedAt"), "startedAt"),
      note = coalesce(p_note, note)
  where environment = p_environment and "endedAt" is null;
  return found;
end;
$$;

-- Limpeza dos dados temporários. Visualizações, sessões e origens agregadas permanecem;
-- identificadores de visitante e vínculo com inscrição são removidos após a retenção.
create or replace function public.purge_portal_audience_temporary_data(p_identifier_retention_days integer default 395)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_cutoff date := (now() at time zone 'America/Bahia')::date - greatest(coalesce(p_identifier_retention_days, 395), 31);
  v_receipts integer;
  v_rates integer;
  v_visitors integer;
  v_sessions integer;
  v_links integer;
begin
  if not public.portal_audience_is_service_role() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  delete from public."portalAudienceEventReceipts" where "receivedAt" < now() - interval '2 days';
  get diagnostics v_receipts = row_count;
  delete from public."portalAudienceRateLimits" where "windowStart" < now() - interval '2 hours';
  get diagnostics v_rates = row_count;
  delete from public."portalAudienceVisitorDays" where day < v_cutoff;
  get diagnostics v_visitors = row_count;
  update public."portalAudienceSessions" set "visitorKey" = null where "startedDay" < v_cutoff and "visitorKey" is not null;
  get diagnostics v_sessions = row_count;
  update public."portalAudienceSessionWorkshops" set "registrationId" = null where "firstSeenDay" < v_cutoff and "registrationId" is not null;
  get diagnostics v_links = row_count;
  return jsonb_build_object('receipts', v_receipts, 'rateLimits', v_rates, 'visitorDays', v_visitors,
    'sessionVisitorKeys', v_sessions, 'registrationLinks', v_links, 'identifierCutoff', v_cutoff);
end;
$$;

-- Totais de um intervalo de datas (inclusive) em America/Bahia. Uso interno do relatório.
create or replace function public.portal_audience_totals(
  p_environment text,
  p_start date,
  p_end date,
  p_workshop_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_from timestamptz := p_start::timestamp at time zone 'America/Bahia';
  v_to timestamptz := (p_end + 1)::timestamp at time zone 'America/Bahia';
  v_result jsonb;
begin
  if not public.can_read_portal_audience() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  with
  views as (
    select
      coalesce(sum(v.views), 0) as views,
      coalesce(sum(v.views) filter (where v."pageType" = 'workshop_detail'), 0) as detail_views
    from public."portalAudienceDailyViews" v
    where v.environment = p_environment and v.day between p_start and p_end
      and (p_workshop_id is null or v."workshopId" = p_workshop_id)
  ),
  sessions as (
    select count(*) as sessions
    from public."portalAudienceSessions" s
    where p_workshop_id is null and s.environment = p_environment and s."startedDay" between p_start and p_end
    union all
    select count(*)
    from public."portalAudienceSessionWorkshops" sw
    where p_workshop_id is not null and sw.environment = p_environment and sw."workshopId" = p_workshop_id
      and sw."firstSeenDay" between p_start and p_end
  ),
  visitors as (
    select count(distinct vd."visitorKey") as visitors
    from public."portalAudienceVisitorDays" vd
    where vd.environment = p_environment and vd.day between p_start and p_end
      and ((p_workshop_id is null and vd."workshopId" is null) or vd."workshopId" = p_workshop_id)
  ),
  regs as (
    select
      count(*) as registrations,
      count(*) filter (where coalesce(r.source, '') <> 'admin') as registrations_portal,
      count(*) filter (where r.source = 'admin') as registrations_panel
    from public.registrations r
    where r."createdAt" >= v_from and r."createdAt" < v_to and r."archivedAt" is null
      and (p_workshop_id is null or r."workshopId" = p_workshop_id)
  ),
  first_confirmation as (
    select h."registrationId", min(h."changedAt") as confirmed_at
    from public."registrationStatusHistory" h
    where h."newStatus" = 'confirmed' and h."changedAt" < v_to
    group by h."registrationId"
  ),
  confirmations as (
    select count(*) as confirmations
    from first_confirmation fc
    join public.registrations r on r.id = fc."registrationId"
    where fc.confirmed_at >= v_from and r."archivedAt" is null
      and (p_workshop_id is null or r."workshopId" = p_workshop_id)
  ),
  legacy as (
    select count(*) as legacy_confirmed
    from public.registrations r
    where r."createdAt" >= v_from and r."createdAt" < v_to and r."archivedAt" is null
      and r.status in ('confirmed', 'present')
      and (p_workshop_id is null or r."workshopId" = p_workshop_id)
      and not exists (
        select 1 from public."registrationStatusHistory" h
        where h."registrationId" = r.id and h."newStatus" = 'confirmed'
      )
  )
  select jsonb_build_object(
    'start', p_start,
    'end', p_end,
    'views', (select views from views),
    'detailViews', (select detail_views from views),
    'sessions', (select coalesce(sum(sessions), 0) from sessions),
    'uniqueVisitors', (select visitors from visitors),
    'registrations', (select registrations from regs),
    'registrationsPortal', (select registrations_portal from regs),
    'registrationsPanel', (select registrations_panel from regs),
    'confirmations', (select confirmations from confirmations),
    'currentlyConfirmedWithoutHistory', (select legacy_confirmed from legacy)
  ) into v_result;

  return v_result;
end;
$$;

-- Relatório completo para o painel: totais, período anterior, série, workshops, origem e cobertura.
create or replace function public.portal_audience_report(
  p_environment text,
  p_start date,
  p_end date,
  p_workshop_id uuid default null,
  p_grain text default 'day',
  p_previous_start date default null,
  p_previous_end date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_from timestamptz := p_start::timestamp at time zone 'America/Bahia';
  v_to timestamptz := (p_end + 1)::timestamp at time zone 'America/Bahia';
  v_coverage jsonb;
  v_series jsonb;
  v_workshops jsonb;
  v_channels jsonb;
  v_campaigns jsonb;
begin
  if not public.can_read_portal_audience() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if p_environment not in ('production', 'preview', 'development') then
    raise exception 'Ambiente inválido' using errcode = '22023';
  end if;
  if p_start is null or p_end is null or p_end < p_start or p_end - p_start > 1100 then
    raise exception 'Intervalo inválido' using errcode = '22023';
  end if;
  if p_grain not in ('day', 'week', 'month') then
    raise exception 'Agrupamento inválido' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'startedAt', p."startedAt", 'endedAt', p."endedAt", 'lastEventAt', p."lastEventAt", 'methodology', p.methodology
    ) order by p."startedAt"), '[]'::jsonb)
  into v_coverage
  from public."portalAudienceCollectionPeriods" p
  where p.environment = p_environment;

  with
  days as (
    select d::date as day,
      case p_grain
        when 'day' then d::date
        when 'week' then date_trunc('week', d)::date
        else date_trunc('month', d)::date
      end as bucket,
      exists (
        select 1 from public."portalAudienceCollectionPeriods" p
        where p.environment = p_environment
          and d::date >= (p."startedAt" at time zone 'America/Bahia')::date
          and (p."endedAt" is null or d::date <= (p."endedAt" at time zone 'America/Bahia')::date)
      ) as measured
    from generate_series(p_start::timestamp, p_end::timestamp, interval '1 day') d
  ),
  buckets as (
    select bucket, min(day) as bucket_start, max(day) as bucket_end, count(*) as days,
      count(*) filter (where measured) as measured_days
    from days group by bucket
  ),
  v as (
    select d.bucket, sum(x.views) as views
    from public."portalAudienceDailyViews" x join days d on d.day = x.day
    where x.environment = p_environment and (p_workshop_id is null or x."workshopId" = p_workshop_id)
    group by d.bucket
  ),
  s as (
    select d.bucket, count(*) as sessions
    from public."portalAudienceSessions" x join days d on d.day = x."startedDay"
    where p_workshop_id is null and x.environment = p_environment
    group by d.bucket
    union all
    select d.bucket, count(*)
    from public."portalAudienceSessionWorkshops" x join days d on d.day = x."firstSeenDay"
    where p_workshop_id is not null and x.environment = p_environment and x."workshopId" = p_workshop_id
    group by d.bucket
  ),
  u as (
    select d.bucket, count(distinct x."visitorKey") as visitors
    from public."portalAudienceVisitorDays" x join days d on d.day = x.day
    where x.environment = p_environment
      and ((p_workshop_id is null and x."workshopId" is null) or x."workshopId" = p_workshop_id)
    group by d.bucket
  ),
  r as (
    select d.bucket, count(*) as registrations
    from public.registrations x join days d on d.day = (x."createdAt" at time zone 'America/Bahia')::date
    where x."createdAt" >= v_from and x."createdAt" < v_to and x."archivedAt" is null
      and (p_workshop_id is null or x."workshopId" = p_workshop_id)
    group by d.bucket
  ),
  fc as (
    select h."registrationId", min(h."changedAt") as confirmed_at
    from public."registrationStatusHistory" h
    where h."newStatus" = 'confirmed' and h."changedAt" < v_to
    group by h."registrationId"
  ),
  c as (
    select d.bucket, count(*) as confirmations
    from fc join public.registrations x on x.id = fc."registrationId"
    join days d on d.day = (fc.confirmed_at at time zone 'America/Bahia')::date
    where fc.confirmed_at >= v_from and x."archivedAt" is null
      and (p_workshop_id is null or x."workshopId" = p_workshop_id)
    group by d.bucket
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'bucket', b.bucket,
      'start', b.bucket_start,
      'end', b.bucket_end,
      'days', b.days,
      'measuredDays', b.measured_days,
      'views', coalesce(v.views, 0),
      'sessions', coalesce((select sum(s.sessions) from s where s.bucket = b.bucket), 0),
      'uniqueVisitors', coalesce(u.visitors, 0),
      'registrations', coalesce(r.registrations, 0),
      'confirmations', coalesce(c.confirmations, 0)
    ) order by b.bucket), '[]'::jsonb)
  into v_series
  from buckets b
  left join v on v.bucket = b.bucket
  left join u on u.bucket = b.bucket
  left join r on r.bucket = b.bucket
  left join c on c.bucket = b.bucket;

  with
  fc as (
    select h."registrationId", min(h."changedAt") as confirmed_at
    from public."registrationStatusHistory" h
    where h."newStatus" = 'confirmed' and h."changedAt" < v_to
    group by h."registrationId"
  ),
  ids as (
    select x."workshopId" as id from public."portalAudienceDailyViews" x
    where x.environment = p_environment and x.day between p_start and p_end and x."workshopId" is not null
    union
    select x."workshopId" from public."portalAudienceSessionWorkshops" x
    where x.environment = p_environment and x."firstSeenDay" between p_start and p_end
    union
    select x."workshopId" from public.registrations x
    where x."createdAt" >= v_from and x."createdAt" < v_to and x."archivedAt" is null
    union
    select x."workshopId" from fc join public.registrations x on x.id = fc."registrationId"
    where fc.confirmed_at >= v_from and x."archivedAt" is null
    union
    select p_workshop_id where p_workshop_id is not null
  ),
  filtered as (
    select id from ids where id is not null and (p_workshop_id is null or id = p_workshop_id)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'workshopId', f.id,
      'title', w.title,
      'slug', w.slug,
      'startsAt', w."startsAt",
      'status', w.status,
      'detailViews', coalesce(dv.detail_views, 0),
      'formViews', coalesce(dv.form_views, 0),
      'detailVisitors', coalesce(vis.visitors, 0),
      'registrations', coalesce(rg.registrations, 0),
      'registrationsPortal', coalesce(rg.registrations_portal, 0),
      'registrationsPanel', coalesce(rg.registrations_panel, 0),
      'confirmations', coalesce(cf.confirmations, 0),
      'sessionsWithDetail', coalesce(fn.sessions_detail, 0),
      'sessionsDetailFormStarted', coalesce(fn.sessions_detail_form, 0),
      'sessionsDetailCompleted', coalesce(fn.sessions_detail_completed, 0),
      'completedWithoutDetail', coalesce(fn.completed_without_detail, 0),
      'unattributedPortalRegistrations', coalesce(ua.unattributed, 0)
    ) order by coalesce(dv.detail_views, 0) desc, w."startsAt" desc nulls last), '[]'::jsonb)
  into v_workshops
  from filtered f
  left join public.workshops w on w.id = f.id
  left join lateral (
    select
      sum(x.views) filter (where x."pageType" = 'workshop_detail') as detail_views,
      sum(x.views) filter (where x."pageType" = 'registration_form') as form_views
    from public."portalAudienceDailyViews" x
    where x.environment = p_environment and x."workshopId" = f.id and x.day between p_start and p_end
  ) dv on true
  left join lateral (
    select count(distinct x."visitorKey") as visitors
    from public."portalAudienceVisitorDays" x
    where x.environment = p_environment and x."workshopId" = f.id and x.day between p_start and p_end
  ) vis on true
  left join lateral (
    select count(*) as registrations,
      count(*) filter (where coalesce(x.source, '') <> 'admin') as registrations_portal,
      count(*) filter (where x.source = 'admin') as registrations_panel
    from public.registrations x
    where x."workshopId" = f.id and x."createdAt" >= v_from and x."createdAt" < v_to and x."archivedAt" is null
  ) rg on true
  left join lateral (
    select count(*) as confirmations
    from fc join public.registrations x on x.id = fc."registrationId"
    where x."workshopId" = f.id and fc.confirmed_at >= v_from and x."archivedAt" is null
  ) cf on true
  left join lateral (
    select
      count(*) filter (where sw."detailViewedAt" is not null) as sessions_detail,
      count(*) filter (where sw."detailViewedAt" is not null and sw."formStartedAt" is not null
        and sw."formStartedAt" >= sw."detailViewedAt") as sessions_detail_form,
      count(*) filter (where sw."detailViewedAt" is not null and sw."registrationCompletedAt" is not null
        and sw."detailViewedAt" <= sw."registrationCompletedAt"
        and (sw."registrationId" is null or reg.id is not null)) as sessions_detail_completed,
      count(*) filter (where sw."registrationCompletedAt" is not null
        and (sw."detailViewedAt" is null or sw."detailViewedAt" > sw."registrationCompletedAt")
        and (sw."registrationId" is null or reg.id is not null)) as completed_without_detail
    from public."portalAudienceSessionWorkshops" sw
    left join public.registrations reg on reg.id = sw."registrationId" and reg."archivedAt" is null
    where sw.environment = p_environment and sw."workshopId" = f.id and sw."firstSeenDay" between p_start and p_end
  ) fn on true
  left join lateral (
    select count(*) as unattributed
    from public.registrations x
    where x."workshopId" = f.id and x."createdAt" >= v_from and x."createdAt" < v_to and x."archivedAt" is null
      and coalesce(x.source, '') <> 'admin'
      and not exists (
        select 1 from public."portalAudienceSessionWorkshops" sw
        where sw.environment = p_environment and sw."registrationId" = x.id
      )
  ) ua on true;

  with sess as (
    select s.channel, s."utmSource", s."utmMedium", s."utmCampaign"
    from public."portalAudienceSessions" s
    where p_workshop_id is null and s.environment = p_environment and s."startedDay" between p_start and p_end
    union all
    select s.channel, s."utmSource", s."utmMedium", s."utmCampaign"
    from public."portalAudienceSessionWorkshops" sw
    join public."portalAudienceSessions" s on s.environment = sw.environment and s."sessionKey" = sw."sessionKey"
    where p_workshop_id is not null and sw.environment = p_environment and sw."workshopId" = p_workshop_id
      and sw."firstSeenDay" between p_start and p_end
  )
  select
    coalesce((select jsonb_agg(jsonb_build_object('channel', channel, 'sessions', n) order by n desc, channel)
      from (select channel, count(*) as n from sess group by channel) ch), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('source', "utmSource", 'medium', "utmMedium", 'campaign', "utmCampaign", 'sessions', n)
        order by n desc, "utmCampaign" nulls last)
      from (
        select "utmSource", "utmMedium", "utmCampaign", count(*) as n from sess
        where coalesce("utmSource", "utmMedium", "utmCampaign") is not null
        group by 1, 2, 3 order by n desc limit 50
      ) cp), '[]'::jsonb)
  into v_channels, v_campaigns;

  return jsonb_build_object(
    'environment', p_environment,
    'timezone', 'America/Bahia',
    'grain', p_grain,
    'generatedAt', now(),
    'coverage', v_coverage,
    'totals', public.portal_audience_totals(p_environment, p_start, p_end, p_workshop_id),
    'previousTotals', case
      when p_previous_start is not null and p_previous_end is not null and p_previous_end >= p_previous_start
        then public.portal_audience_totals(p_environment, p_previous_start, p_previous_end, p_workshop_id)
      else null
    end,
    'series', v_series,
    'workshops', v_workshops,
    'channels', v_channels,
    'campaigns', v_campaigns
  );
end;
$$;

-- Permissões: coleta, fechamento e limpeza apenas pelo servidor (service_role).
-- Relatórios: servidor ou usuários autenticados que sejam perfis internos ativos (checado na função).
revoke all on function public.can_read_portal_audience() from public, anon;
revoke all on function public.portal_audience_is_service_role() from public, anon;
revoke all on function public.record_portal_audience_event(uuid, text, text, text, uuid, text, text, text, text, text, text, text, text, integer, uuid) from public, anon, authenticated;
revoke all on function public.close_portal_audience_collection_period(text, text) from public, anon, authenticated;
revoke all on function public.purge_portal_audience_temporary_data(integer) from public, anon, authenticated;
revoke all on function public.portal_audience_totals(text, date, date, uuid) from public, anon;
revoke all on function public.portal_audience_report(text, date, date, uuid, text, date, date) from public, anon;

grant execute on function public.can_read_portal_audience() to authenticated, service_role;
grant execute on function public.portal_audience_is_service_role() to authenticated, service_role;
grant execute on function public.record_portal_audience_event(uuid, text, text, text, uuid, text, text, text, text, text, text, text, text, integer, uuid) to service_role;
grant execute on function public.close_portal_audience_collection_period(text, text) to service_role;
grant execute on function public.purge_portal_audience_temporary_data(integer) to service_role;
grant execute on function public.portal_audience_totals(text, date, date, uuid) to authenticated, service_role;
grant execute on function public.portal_audience_report(text, date, date, uuid, text, date, date) to authenticated, service_role;
