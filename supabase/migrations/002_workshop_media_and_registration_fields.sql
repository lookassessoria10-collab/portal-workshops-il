alter table public.workshops
  add column if not exists "coverStoragePath" text,
  add column if not exists "coverWidth" integer,
  add column if not exists "coverHeight" integer,
  add column if not exists "coverAlt" text;

alter table public.registrations
  add column if not exists "companyName" text,
  add column if not exists "relatedUnit" text,
  add column if not exists "consultantName" text,
  add column if not exists "instagramProfile" text,
  add column if not exists "professionalCouncil" text,
  add column if not exists "councilNumber" text,
  add column if not exists cpf text,
  add column if not exists "birthDate" date;

update storage.buckets
set file_size_limit = 10485760
where id = 'workshop-covers';
