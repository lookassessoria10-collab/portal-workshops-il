-- 006 · Espaços de anúncio no portal
--
-- Migração somente aditiva: cria a tabela de anúncios, o agregado diário de exibições e cliques,
-- o bucket público das artes e as funções de registro/relatório. Não altera tabelas, dados,
-- políticas ou migrações anteriores. A versão anterior da aplicação ignora estas estruturas.
--
-- A medição de anúncios segue as mesmas regras da audiência (005): sem IP, sem dados pessoais,
-- deduplicação por ID de evento e limite por origem de rede (reaproveita as tabelas temporárias).

create table if not exists public."adCampaigns" (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  advertiser text not null check (char_length(advertiser) between 2 and 80),
  kind text not null default 'sponsored' check (kind in ('sponsored', 'house')),
  placement text not null check (placement in ('home_hero', 'home_feed', 'home_strip', 'workshop_sidebar', 'success_page')),
  headline text check (headline is null or char_length(headline) <= 90),
  body text check (body is null or char_length(body) <= 220),
  "ctaLabel" text check ("ctaLabel" is null or char_length("ctaLabel") <= 30),
  "targetUrl" text not null check (char_length("targetUrl") <= 500 and ("targetUrl" ~ '^https://' or "targetUrl" ~ '^/[^/]')),
  "imageUrl" text,
  "imageStoragePath" text,
  "imageAlt" text check ("imageAlt" is null or char_length("imageAlt") <= 160),
  "workshopId" uuid references public.workshops(id) on delete set null,
  "startsAt" timestamptz not null default now(),
  "endsAt" timestamptz,
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  weight integer not null default 1 check (weight between 1 and 10),
  "createdBy" uuid references public.profiles(id),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "archivedAt" timestamptz,
  constraint "adCampaigns_period" check ("endsAt" is null or "endsAt" > "startsAt")
);
create index if not exists "adCampaigns_placement_idx"
  on public."adCampaigns" (placement, status, "startsAt");

-- Exibições visíveis e cliques por dia (America/Bahia), anúncio e ambiente. Somáveis entre dias.
create table if not exists public."adDailyStats" (
  environment text not null check (environment in ('production', 'preview', 'development')),
  day date not null,
  "adId" uuid not null references public."adCampaigns"(id),
  impressions integer not null default 0 check (impressions >= 0),
  clicks integer not null default 0 check (clicks >= 0),
  "updatedAt" timestamptz not null default now(),
  primary key (environment, day, "adId")
);
create index if not exists "adDailyStats_ad_day_idx" on public."adDailyStats" ("adId", day);

alter table public."adCampaigns" enable row level security;
alter table public."adDailyStats" enable row level security;
revoke all on table public."adCampaigns" from anon, authenticated;
revoke all on table public."adDailyStats" from anon, authenticated;

-- Perfis internos leem os anúncios pelo cliente autenticado; escrita só pelo servidor.
drop policy if exists "internal read ads" on public."adCampaigns";
create policy "internal read ads" on public."adCampaigns" for select to authenticated using (public.is_internal());
grant select on table public."adCampaigns" to authenticated;

-- Bucket público para as artes (somente imagens). Upload e remoção pelo servidor (service role).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ad-creatives', 'ad-creatives', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

do $$
begin
  create policy "public read ad creatives" on storage.objects for select using (bucket_id = 'ad-creatives');
exception
  when duplicate_object then null;
end $$;

-- Registra exibição visível ou clique de forma atômica e idempotente.
-- Retorna 'recorded', 'duplicate', 'rate_limited' ou 'ignored'.
create or replace function public.record_ad_event(
  p_event_id uuid,
  p_environment text,
  p_ad_id uuid,
  p_event_type text,
  p_rate_key text default null,
  p_rate_limit integer default 120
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
begin
  if not public.portal_audience_is_service_role() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if p_event_id is null or p_ad_id is null
    or p_environment not in ('production', 'preview', 'development')
    or p_event_type not in ('impression', 'click') then
    return 'ignored';
  end if;
  if not exists (select 1 from public."adCampaigns" a where a.id = p_ad_id and a.status <> 'archived') then
    return 'ignored';
  end if;

  if p_rate_key is not null then
    insert into public."portalAudienceRateLimits" as rl ("bucketKey", "windowStart", hits)
    values ('ad:' || p_rate_key || ':' || to_char(date_trunc('minute', v_now at time zone 'UTC'), 'YYYYMMDDHH24MI'), date_trunc('minute', v_now), 1)
    on conflict ("bucketKey") do update set hits = rl.hits + 1
    returning hits into v_hits;
    if v_hits > greatest(coalesce(p_rate_limit, 120), 1) then
      return 'rate_limited';
    end if;
  end if;

  insert into public."portalAudienceEventReceipts" ("eventId", environment, "receivedAt")
  values (p_event_id, p_environment, v_now)
  on conflict ("eventId") do nothing;
  if not found then
    return 'duplicate';
  end if;

  insert into public."adDailyStats" as s (environment, day, "adId", impressions, clicks, "updatedAt")
  values (
    p_environment, v_day, p_ad_id,
    case when p_event_type = 'impression' then 1 else 0 end,
    case when p_event_type = 'click' then 1 else 0 end,
    v_now
  )
  on conflict (environment, day, "adId") do update set
    impressions = s.impressions + excluded.impressions,
    clicks = s.clicks + excluded.clicks,
    "updatedAt" = excluded."updatedAt";

  return 'recorded';
end;
$$;

-- Resultado por anúncio no intervalo (inclusive), agregado no banco.
create or replace function public.ad_performance_report(p_environment text, p_start date, p_end date)
returns table ("adId" uuid, impressions bigint, clicks bigint, "firstDay" date, "lastDay" date)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.can_read_portal_audience() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  if p_start is null or p_end is null or p_end < p_start or p_end - p_start > 1100 then
    raise exception 'Intervalo inválido' using errcode = '22023';
  end if;
  return query
    select s."adId", sum(s.impressions)::bigint, sum(s.clicks)::bigint, min(s.day), max(s.day)
    from public."adDailyStats" s
    where s.environment = p_environment and s.day between p_start and p_end
    group by s."adId";
end;
$$;

revoke all on function public.record_ad_event(uuid, text, uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.ad_performance_report(text, date, date) from public, anon;
grant execute on function public.record_ad_event(uuid, text, uuid, text, text, integer) to service_role;
grant execute on function public.ad_performance_report(text, date, date) to authenticated, service_role;
