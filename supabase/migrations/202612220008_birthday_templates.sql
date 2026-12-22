-- Textos editáveis das mensagens de aniversário. Sem registro, o sistema usa o texto padrão.
create table public.whatsapp_birthday_templates (
  key text primary key
    check (key ~ '^(dia|semanal):(convite:[0-4]|presente)$' or key ~ '^dia:arte:[0-4]$'),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  updated_at timestamptz not null default now()
);

alter table public.whatsapp_birthday_templates enable row level security;
revoke all on public.whatsapp_birthday_templates from public, anon, authenticated;
grant select, insert, update on public.whatsapp_birthday_templates to service_role;

notify pgrst, 'reload schema';
