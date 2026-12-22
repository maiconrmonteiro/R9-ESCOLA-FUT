alter table public.whatsapp_birthday_gifts
  add column campaign text not null default 'dia'
    check (campaign in ('dia', 'semanal'));
