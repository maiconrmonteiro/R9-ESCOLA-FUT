create table public.whatsapp_birthday_gifts (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  athlete_name text not null,
  age integer not null,
  variant_index integer not null,
  created_at timestamptz not null default now(),
  status text not null default 'available'
    check (status in ('available', 'sending', 'accepted', 'review'))
);

alter table public.whatsapp_birthday_gifts enable row level security;
revoke all on public.whatsapp_birthday_gifts from public, anon, authenticated;
grant select, insert, update on public.whatsapp_birthday_gifts to service_role;
