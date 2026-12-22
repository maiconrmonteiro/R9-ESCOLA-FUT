begin;

create table if not exists public.whatsapp_weekly_birthday_logs (
  registration_id uuid not null references public.registrations(id) on delete cascade,
  birthday_year integer not null,
  phone text not null,
  status text not null check (status in ('sending', 'accepted', 'failed', 'review')),
  provider_id text,
  detail text,
  sent_at timestamptz not null default now(),
  primary key (registration_id, birthday_year)
);

create index if not exists whatsapp_weekly_birthday_logs_year_idx
  on public.whatsapp_weekly_birthday_logs (birthday_year, sent_at desc);

alter table public.whatsapp_weekly_birthday_logs enable row level security;
revoke all on public.whatsapp_weekly_birthday_logs from public, anon, authenticated;
grant select on public.whatsapp_weekly_birthday_logs to authenticated;

drop policy if exists whatsapp_weekly_birthday_logs_admin on public.whatsapp_weekly_birthday_logs;
create policy whatsapp_weekly_birthday_logs_admin on public.whatsapp_weekly_birthday_logs
  for select to authenticated
  using (exists (select 1 from public.admin_profiles where id = auth.uid()));

commit;
