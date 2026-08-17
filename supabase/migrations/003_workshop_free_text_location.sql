alter table public.workshops
  add column if not exists "unitName" text,
  add column if not exists "locationName" text;

update public.workshops as workshop
set "unitName" = unit.name
from public.units as unit
where workshop."unitId" = unit.id
  and nullif(trim(workshop."unitName"), '') is null;

update public.workshops as workshop
set "locationName" = concat_ws(' - ', venue.name, venue.city, venue.state)
from public.venues as venue
where workshop."venueId" = venue.id
  and nullif(trim(workshop."locationName"), '') is null;

