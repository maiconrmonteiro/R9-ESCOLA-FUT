begin;

create table public.whatsapp_batches (
  id uuid primary key,
  created_by uuid not null references public.admin_profiles(id),
  message text not null check (length(trim(message)) between 1 and 4096),
  created_at timestamptz not null default now()
);
create table public.whatsapp_queue (
  id bigint generated always as identity primary key,
  batch_id uuid not null references public.whatsapp_batches(id),
  phone text not null check (phone ~ '^55[1-9][0-9]{9,10}$'),
  status text not null default 'pending' check (status in ('pending','sending','accepted','failed','review')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  started_at timestamptz,
  provider_id text,
  detail text,
  unique (batch_id, phone)
);
create index whatsapp_ready on public.whatsapp_queue (available_at, id) where status = 'pending';
create unique index whatsapp_one_sender on public.whatsapp_queue (status) where status = 'sending';
create table public.whatsapp_dispatch (
  singleton boolean primary key default true check (singleton),
  next_at timestamptz not null default now()
);
insert into public.whatsapp_dispatch default values;

alter table public.whatsapp_batches enable row level security;
alter table public.whatsapp_queue enable row level security;
alter table public.whatsapp_dispatch enable row level security;
revoke all on public.whatsapp_batches, public.whatsapp_queue, public.whatsapp_dispatch from public, anon, authenticated;
grant select on public.whatsapp_batches, public.whatsapp_queue to authenticated;
create policy whatsapp_batch_admin on public.whatsapp_batches for select to authenticated
using (exists (select 1 from public.admin_profiles where id = auth.uid()));
create policy whatsapp_queue_admin on public.whatsapp_queue for select to authenticated
using (exists (select 1 from public.admin_profiles where id = auth.uid()));

create function public.enqueue_whatsapp(p_id uuid, p_message text, p_phones text[])
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admin_profiles where id = auth.uid()) then
    raise insufficient_privilege;
  end if;
  if p_phones is null or cardinality(p_phones) not between 1 and 500 then
    raise exception 'invalid batch size' using errcode = '22023';
  end if;
  insert into public.whatsapp_batches(id, created_by, message) values (p_id, auth.uid(), p_message)
    on conflict (id) do nothing;
  if found then
    insert into public.whatsapp_queue(batch_id, phone)
      select p_id, phone from unnest(p_phones) as phone group by phone order by min(array_position(p_phones, phone));
    return true;
  end if;
  if not exists (select 1 from public.whatsapp_batches where id = p_id and created_by = auth.uid() and message = p_message)
    or (select array_agg(phone order by phone) from public.whatsapp_queue where batch_id = p_id)
       is distinct from array(select distinct phone from unnest(p_phones) as phone order by phone) then
    raise exception 'batch conflict' using errcode = '23505';
  end if;
  return false;
end $$;

create function public.claim_whatsapp()
returns table(item_id bigint, phone text, message text, attempts integer)
language plpgsql security definer set search_path = '' as $$
declare
  slot timestamptz;
begin
  select next_at into slot from public.whatsapp_dispatch where singleton for update;
  update public.whatsapp_queue set status = 'review', detail = 'Processamento interrompido'
    where status = 'sending' and started_at < now() - interval '2 minutes';
  if slot > now() or exists (select 1 from public.whatsapp_queue where status = 'sending') then return; end if;
  return query
    with claimed as (
      update public.whatsapp_queue q set status = 'sending', started_at = now(), attempts = q.attempts + 1
      where q.id = (select r.id from public.whatsapp_queue r where r.status = 'pending' and r.available_at <= now()
                    order by r.available_at, r.id limit 1)
      returning q.*
    ) select c.id, c.phone, b.message, c.attempts from claimed c join public.whatsapp_batches b on b.id = c.batch_id;
  if found then update public.whatsapp_dispatch set next_at = now() + interval '60 seconds' where singleton; end if;
end $$;

create function public.finish_whatsapp(p_id bigint, p_status text, p_provider text, p_detail text, p_delay integer)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.whatsapp_dispatch where singleton for update;
  update public.whatsapp_queue set status = p_status, provider_id = p_provider, detail = p_detail,
    available_at = now() + make_interval(secs => p_delay)
    where id = p_id and status = 'sending';
  if not found then return false; end if;
  if p_delay > 0 then
    update public.whatsapp_dispatch set next_at = greatest(next_at, now() + make_interval(secs => p_delay)) where singleton;
  end if;
  return true;
end $$;

revoke all on function public.enqueue_whatsapp(uuid,text,text[]), public.claim_whatsapp(), public.finish_whatsapp(bigint,text,text,text,integer) from public, anon, authenticated;
grant execute on function public.enqueue_whatsapp(uuid,text,text[]) to authenticated;
grant execute on function public.claim_whatsapp(), public.finish_whatsapp(bigint,text,text,text,integer) to service_role;
commit;
