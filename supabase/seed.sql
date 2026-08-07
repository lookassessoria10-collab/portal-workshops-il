-- Dados mínimos sem informações pessoais reais.
insert into public.units (name, city, state, address, "isActive") values
  ('Unidade de exemplo', 'Salvador', 'BA', 'Endereço a cadastrar', true)
on conflict do nothing;

insert into public.venues ("unitId", name, city, state, address, capacity, "isActive")
select id, 'Auditório de exemplo', city, state, address, 30, true
from public.units
where name = 'Unidade de exemplo'
limit 1;
