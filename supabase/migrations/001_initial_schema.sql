create extension if not exists "pgcrypto";

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  "fullName" text not null,
  email text not null unique,
  role text not null check (role in ('admin','editor','support','readOnly')),
  "isActive" boolean not null default true,
  "lastLoginAt" timestamptz,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  state text not null,
  address text,
  phone text,
  whatsapp text,
  "isActive" boolean not null default true,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  "unitId" uuid references public.units(id),
  name text not null,
  city text not null,
  state text not null,
  address text,
  "mapsUrl" text,
  capacity integer,
  "accessibilityNotes" text,
  "isActive" boolean not null default true
);

create table public.instructors (
  id uuid primary key default gen_random_uuid(),
  "fullName" text not null,
  "jobTitle" text,
  specialty text,
  bio text,
  "photoUrl" text,
  "instagramUrl" text,
  "isActive" boolean not null default true
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  "colorToken" text,
  "isActive" boolean not null default true
);

create table public.workshops (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  "shortDescription" text not null,
  "fullDescription" text,
  "categoryId" uuid references public.categories(id),
  format text not null check (format in ('presential','online')),
  "unitId" uuid references public.units(id),
  "venueId" uuid references public.venues(id),
  "onlineUrl" text,
  "coverUrl" text,
  "coverStoragePath" text,
  "coverWidth" integer,
  "coverHeight" integer,
  "coverAlt" text,
  "startsAt" timestamptz not null,
  "endsAt" timestamptz not null,
  "registrationOpensAt" timestamptz not null,
  "registrationClosesAt" timestamptz not null,
  capacity integer not null check (capacity > 0),
  "registrationLimit" integer check ("registrationLimit" is null or "registrationLimit" > 0),
  "lastSpotsThreshold" integer default 5,
  "waitlistEnabled" boolean not null default true,
  "publicCapacityEnabled" boolean not null default false,
  "certificateEnabled" boolean not null default false,
  featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft','scheduled','published','registrationClosed','soldOut','inProgress','completed','cancelled','archived')),
  "scheduleContent" text,
  "targetAudience" text,
  prerequisites text,
  "participantInstructions" text,
  "cancellationReason" text,
  "createdBy" uuid references public.profiles(id),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "publishedAt" timestamptz,
  "archivedAt" timestamptz,
  constraint workshops_publish_required check (
    status <> 'published' or (
      title <> '' and "startsAt" is not null and "endsAt" is not null and "registrationClosesAt" is not null and format is not null
    )
  )
);

create table public."workshopInstructors" (
  id uuid primary key default gen_random_uuid(),
  "workshopId" uuid not null references public.workshops(id) on delete cascade,
  "instructorId" uuid not null references public.instructors(id),
  "roleLabel" text,
  "displayOrder" integer not null default 1
);

create table public."formFields" (
  id uuid primary key default gen_random_uuid(),
  "workshopId" uuid not null references public.workshops(id) on delete cascade,
  "fieldKey" text not null,
  "fieldType" text not null check ("fieldType" in ('shortText','longText','email','phone','number','date','singleChoice','multipleChoice','select','checkbox','heading','paragraph')),
  label text not null,
  "helpText" text,
  placeholder text,
  "isRequired" boolean not null default false,
  "isActive" boolean not null default true,
  "optionsJson" jsonb,
  "conditionJson" jsonb,
  "displayOrder" integer not null default 1,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  protocol text not null unique,
  "workshopId" uuid not null references public.workshops(id),
  "fullName" text not null,
  whatsapp text not null,
  "normalizedWhatsapp" text not null,
  email text,
  "normalizedEmail" text,
  profession text not null,
  specialty text,
  "companyName" text,
  "relatedUnit" text,
  "consultantName" text,
  "instagramProfile" text,
  "professionalCouncil" text,
  "councilNumber" text,
  cpf text,
  "birthDate" date,
  city text not null,
  state text not null,
  status text not null check (status in ('new','awaitingContact','contacted','awaitingResponse','confirmed','waitlisted','cancelledByParticipant','cancelledByTeam','present','absent','invalid')),
  "assignedTo" uuid references public.profiles(id),
  source text,
  "sourceDetail" text,
  "campaignSource" text,
  "campaignMedium" text,
  "campaignName" text,
  "privacyAcceptedAt" timestamptz not null,
  "marketingAcceptedAt" timestamptz,
  "lastContactAt" timestamptz,
  "checkedInAt" timestamptz,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "archivedAt" timestamptz
);

create table public."registrationAnswers" (
  id uuid primary key default gen_random_uuid(),
  "registrationId" uuid not null references public.registrations(id) on delete cascade,
  "formFieldId" uuid not null references public."formFields"(id),
  "answerText" text,
  "answerJson" jsonb,
  "createdAt" timestamptz not null default now()
);

create table public."registrationStatusHistory" (
  id uuid primary key default gen_random_uuid(),
  "registrationId" uuid not null references public.registrations(id) on delete cascade,
  "previousStatus" text,
  "newStatus" text not null,
  note text,
  "changedBy" uuid references public.profiles(id),
  "changedAt" timestamptz not null default now()
);

create table public."contactLogs" (
  id uuid primary key default gen_random_uuid(),
  "registrationId" uuid not null references public.registrations(id) on delete cascade,
  channel text not null,
  action text not null,
  result text,
  note text,
  "performedBy" uuid references public.profiles(id),
  "createdAt" timestamptz not null default now()
);

create table public."internalNotes" (
  id uuid primary key default gen_random_uuid(),
  "registrationId" uuid not null references public.registrations(id) on delete cascade,
  content text not null,
  "authorId" uuid references public.profiles(id),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public."messageTemplates" (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  "eventType" text not null,
  content text not null,
  "isDefault" boolean not null default false,
  "isActive" boolean not null default true,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public."auditLogs" (
  id uuid primary key default gen_random_uuid(),
  "actorId" uuid references public.profiles(id),
  action text not null,
  "entityType" text not null,
  "entityId" uuid,
  "previousData" jsonb,
  "newData" jsonb,
  "createdAt" timestamptz not null default now()
);

create table public."appSettings" (
  id uuid primary key default gen_random_uuid(),
  "settingKey" text not null unique,
  "settingValue" jsonb not null default '{}'::jsonb,
  "updatedBy" uuid references public.profiles(id),
  "updatedAt" timestamptz not null default now()
);

create unique index registrations_unique_active_whatsapp on public.registrations("workshopId","normalizedWhatsapp") where "archivedAt" is null;
create index registrations_workshop_idx on public.registrations("workshopId");
create index registrations_status_idx on public.registrations(status);
create index registrations_created_idx on public.registrations("createdAt");
create index registrations_email_idx on public.registrations("normalizedEmail");
create index registrations_protocol_idx on public.registrations(protocol);
create index registrations_city_idx on public.registrations(city);
create index registrations_assigned_idx on public.registrations("assignedTo");
create index workshops_status_starts_idx on public.workshops(status,"startsAt");
create index workshops_slug_idx on public.workshops(slug);

alter table public.profiles enable row level security;
alter table public.units enable row level security;
alter table public.venues enable row level security;
alter table public.instructors enable row level security;
alter table public.categories enable row level security;
alter table public.workshops enable row level security;
alter table public."workshopInstructors" enable row level security;
alter table public."formFields" enable row level security;
alter table public.registrations enable row level security;
alter table public."registrationAnswers" enable row level security;
alter table public."registrationStatusHistory" enable row level security;
alter table public."contactLogs" enable row level security;
alter table public."internalNotes" enable row level security;
alter table public."messageTemplates" enable row level security;
alter table public."auditLogs" enable row level security;
alter table public."appSettings" enable row level security;

create or replace function public.current_profile_role()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid() and "isActive" = true
$$;

create or replace function public.is_internal()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists(select 1 from public.profiles where id = auth.uid() and "isActive" = true)
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.current_profile_role() = 'admin'
$$;

create policy "public active categories" on public.categories for select using ("isActive" = true);
create policy "public active units" on public.units for select using ("isActive" = true);
create policy "public active venues" on public.venues for select using ("isActive" = true);
create policy "public active instructors" on public.instructors for select using ("isActive" = true);
create policy "public published workshops" on public.workshops for select using (status in ('published','registrationClosed','soldOut','completed','cancelled'));
create policy "public workshop instructors" on public."workshopInstructors" for select using (
  exists(select 1 from public.workshops w where w.id = "workshopId" and w.status in ('published','registrationClosed','soldOut','completed','cancelled'))
);
create policy "public active form fields" on public."formFields" for select using (
  "isActive" = true and exists(select 1 from public.workshops w where w.id = "workshopId" and w.status in ('published','registrationClosed','soldOut'))
);

create policy "internal read profiles" on public.profiles for select using (public.is_internal());
create policy "admin manage profiles" on public.profiles for all using (public.is_admin()) with check (public.is_admin());

create policy "internal read units" on public.units for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor'));
create policy "internal read venues" on public.venues for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor'));
create policy "internal read instructors" on public.instructors for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor'));
create policy "internal read categories" on public.categories for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor'));
create policy "internal manage workshops" on public.workshops for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor'));
create policy "internal manage workshop instructors" on public."workshopInstructors" for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor'));
create policy "internal manage form fields" on public."formFields" for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor'));
create policy "internal manage registrations" on public.registrations for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor','support'));
create policy "internal manage answers" on public."registrationAnswers" for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor','support'));
create policy "internal manage history" on public."registrationStatusHistory" for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor','support'));
create policy "internal manage contacts" on public."contactLogs" for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor','support'));
create policy "internal manage notes" on public."internalNotes" for all using (public.is_internal()) with check (public.current_profile_role() in ('admin','editor','support'));
create policy "internal read templates" on public."messageTemplates" for select using (public.is_internal());
create policy "admin manage templates" on public."messageTemplates" for all using (public.is_admin()) with check (public.is_admin());
create policy "admin audit" on public."auditLogs" for all using (public.is_admin()) with check (public.is_admin());
create policy "admin settings" on public."appSettings" for all using (public.is_admin()) with check (public.is_admin());

insert into public.categories (name, slug, description, "colorToken") values
  ('Produtos estéticos', 'produtos-esteticos', 'Workshops sobre produtos e práticas do mercado estético.', 'gold'),
  ('Hands-on', 'hands-on', 'Encontros práticos com demonstrações e orientação técnica.', 'black'),
  ('Relacionamento', 'relacionamento', 'Conteúdos para equipes, parceiros e consultores.', 'paper')
on conflict (slug) do nothing;

insert into public."messageTemplates" (name, "eventType", content, "isDefault") values
  ('Primeiro contato', 'firstContact', 'Olá, {primeiroNome}. Tudo bem? Aqui é da IL Distribuidora. Recebemos sua inscrição no workshop {tituloWorkshop}, que acontecerá em {data}, às {horario}, em {local}. Estamos entrando em contato para confirmar sua participação. Você poderá comparecer?', true),
  ('Confirmação da vaga', 'confirmation', 'Sua participação no workshop {tituloWorkshop} foi confirmada. Esperamos você em {data}, às {horario}, em {local}. Protocolo: {protocolo}.', true),
  ('Lista de espera', 'waitlist', 'Olá, {primeiroNome}. Sua inscrição no workshop {tituloWorkshop} está na lista de espera. Avisaremos se uma vaga for liberada.', true),
  ('Cancelamento do workshop', 'workshopCancellation', 'Olá, {primeiroNome}. O workshop {tituloWorkshop} foi cancelado. Motivo: {motivo}.', true),
  ('Agradecimento após o evento', 'thanks', 'Obrigado por participar do workshop {tituloWorkshop}. Foi um prazer receber você.', true);

insert into public."appSettings" ("settingKey", "settingValue") values
  ('institutional', '{"name":"IL Distribuidora","timezone":"America/Bahia"}'),
  ('privacy', '{"publicLookupEnabled":false,"retentionMonths":24}'),
  ('automationProtection', '{"honeypot":true,"captcha":false,"rateLimitWindowMinutes":15}');
