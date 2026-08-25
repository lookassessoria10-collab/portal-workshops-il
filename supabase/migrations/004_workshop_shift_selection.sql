alter table public.workshops
  add column if not exists "shiftSelectionEnabled" boolean not null default false,
  add column if not exists "shiftOptions" jsonb not null default '[]'::jsonb;

alter table public.registrations
  add column if not exists "selectedShift" text;

do $$
begin
  alter table public.workshops
    add constraint workshops_shift_options_array
    check (jsonb_typeof("shiftOptions") = 'array');
exception
  when duplicate_object then null;
end $$;
