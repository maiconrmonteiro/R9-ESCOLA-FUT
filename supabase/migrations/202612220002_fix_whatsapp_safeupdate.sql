-- Supabase ativa pg-safeupdate, que exige cláusula WHERE em todo UPDATE.
-- Corrige os UPDATEs em public.whatsapp_dispatch nas funções claim_whatsapp e finish_whatsapp.

create or replace function public.claim_whatsapp()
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
  if found then
    update public.whatsapp_dispatch set next_at = now() + interval '60 seconds' where singleton;
  end if;
end $$;

create or replace function public.finish_whatsapp(p_id bigint, p_status text, p_provider text, p_detail text, p_delay integer)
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
