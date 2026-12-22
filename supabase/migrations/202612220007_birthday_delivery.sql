alter table public.whatsapp_birthday_gifts
  add column invitation_provider_id text,
  add column gift_provider_id text,
  add column invitation_result text,
  add column gift_result text,
  add column is_preview boolean;

create index whatsapp_birthday_gifts_recent
  on public.whatsapp_birthday_gifts (campaign, created_at desc);

-- Receipts can arrive before the outbound HTTP response provides the message ID.
create table public.whatsapp_delivery_receipts (
  provider_id text not null,
  stage smallint not null check (stage between 1 and 3),
  primary key (provider_id, stage)
);
alter table public.whatsapp_delivery_receipts enable row level security;
revoke all on public.whatsapp_delivery_receipts from public, anon, authenticated;
grant select, insert on public.whatsapp_delivery_receipts to service_role;

create view public.whatsapp_birthday_delivery with (security_invoker = true) as
select g.id, g.campaign, g.created_at, g.athlete_name, g.is_preview,
       right(g.phone, 4) as phone_suffix, g.invitation_result, g.gift_result, g.status as gift_status,
       (select max(stage) from public.whatsapp_delivery_receipts where provider_id = g.invitation_provider_id) as invitation_stage,
       (select max(stage) from public.whatsapp_delivery_receipts where provider_id = g.gift_provider_id) as gift_stage
from public.whatsapp_birthday_gifts g;
revoke all on public.whatsapp_birthday_delivery from public, anon, authenticated;
grant select on public.whatsapp_birthday_delivery to service_role;
