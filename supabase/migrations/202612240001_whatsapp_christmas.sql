begin;

alter table public.whatsapp_queue
  add column christmas_athlete_id uuid,
  add column christmas_name text,
  add constraint whatsapp_christmas_identity check ((christmas_athlete_id is null) = (christmas_name is null)),
  drop constraint whatsapp_queue_batch_id_phone_key;
create unique index whatsapp_text_recipient on public.whatsapp_queue(batch_id, phone) where christmas_athlete_id is null;
create unique index whatsapp_christmas_recipient on public.whatsapp_queue(batch_id, christmas_athlete_id) where christmas_athlete_id is not null;

create function public.enqueue_christmas(p_id uuid, p_athletes uuid[])
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  inserted integer;
begin
  if not exists (select 1 from public.admin_profiles where id = auth.uid()) then
    raise insufficient_privilege;
  end if;
  if p_athletes is null or cardinality(p_athletes) not between 1 and 500 then
    raise exception 'invalid recipients' using errcode = '22023';
  end if;
  insert into public.whatsapp_batches(id, created_by, message) values (p_id, auth.uid(), 'Cartão de Natal RS9 · Ano Novo 2027')
    on conflict (id) do nothing;
  if not found then
    if not exists (select 1 from public.whatsapp_batches where id = p_id and created_by = auth.uid())
      or (select array_agg(christmas_athlete_id order by christmas_athlete_id) from public.whatsapp_queue where batch_id = p_id)
        is distinct from array(select id from unnest(p_athletes) as id order by id) then
      raise exception 'batch conflict' using errcode = '23505';
    end if;
    return false;
  end if;
  insert into public.whatsapp_queue(batch_id, phone, christmas_athlete_id, christmas_name)
    select p_id, case when length(digits) in (10,11) then '55' || digits else digits end, id, first_name
    from (
      select id, regexp_replace(guardian_phone, '[^0-9]', '', 'g') as digits,
        substring(athlete_name from '[^[:space:]]+') as first_name
      from public.registrations where id = any(p_athletes) and status = 'approved' and archived_at is null
        and trim(guardian_phone) ~ '^[+]?[0-9 ().-]+$'
    ) as recipients where first_name is not null order by array_position(p_athletes, id);
  get diagnostics inserted = row_count;
  if inserted <> cardinality(p_athletes) then raise exception 'invalid recipients' using errcode = '22023'; end if;
  return true;
end $$;

create function public.claim_whatsapp_notice()
returns table(item_id bigint, phone text, message text, attempts integer, christmas_name text)
language sql security definer set search_path = '' as $$
  select c.*, q.christmas_name from public.claim_whatsapp() c join public.whatsapp_queue q on q.id = c.item_id;
$$;
revoke all on function public.enqueue_christmas(uuid,uuid[]), public.claim_whatsapp_notice() from public, anon, authenticated;
grant execute on function public.enqueue_christmas(uuid,uuid[]) to authenticated;
grant execute on function public.claim_whatsapp_notice() to service_role;
commit;
