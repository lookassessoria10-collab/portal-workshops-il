insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('workshop-covers', 'workshop-covers', true, 10485760, array['image/jpeg','image/png','image/webp']),
  ('internal-exports', 'internal-exports', false, 10485760, array['text/csv','application/pdf'])
on conflict (id) do nothing;

create policy "public read workshop covers"
on storage.objects for select
using (bucket_id = 'workshop-covers');

create policy "internal manage workshop covers"
on storage.objects for all
using (bucket_id = 'workshop-covers' and public.is_internal())
with check (bucket_id = 'workshop-covers' and public.is_internal());

create policy "admin read internal exports"
on storage.objects for select
using (bucket_id = 'internal-exports' and public.is_admin());
