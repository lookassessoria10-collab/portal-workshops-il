-- 1. Crie o usuário no Supabase Auth com o e-mail abaixo.
-- 2. Depois execute este SQL no Supabase SQL Editor.
insert into public.profiles (id, "fullName", email, role, "isActive")
select
  id,
  'Caique Lopes',
  'caiquelopes39@gmail.com',
  'admin',
  true
from auth.users
where email = 'caiquelopes39@gmail.com'
on conflict (id) do update set
  "fullName" = excluded."fullName",
  email = excluded.email,
  role = 'admin',
  "isActive" = true,
  "updatedAt" = now();
