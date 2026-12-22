# Plataforma RS9 — primeira versão

Aplicativo Next.js para inscrição pública e gestão administrativa de atletas da Escola de Futebol RS9.

## O que está incluído

- Formulário público em cinco etapas, sem conta para a família.
- Validação compartilhada no cliente e no servidor e armadilha antispam.
- Login administrativo com Supabase Auth.
- Dashboard com totais reais, lista recente e estados vazios.
- Busca, filtro, paginação, ficha completa, aprovação/recusa e dados internos da escola.
- Histórico de decisões e alterações importantes.
- Migration PostgreSQL com restrições, índices e RLS.

## Configurar o Supabase

1. Crie um projeto no Supabase.
2. No SQL Editor, execute `supabase/migrations/202609230001_initial_schema.sql`.
3. Em Authentication > Users, crie manualmente o primeiro usuário. Não habilite cadastro público.
4. Copie o UUID desse usuário e execute uma versão preenchida de `supabase/seed-admin.sql`.
5. Copie `.env.example` para `.env.local` e preencha a URL e a chave `anon` do projeto. Nunca coloque a chave `service_role` no navegador ou no repositório.

## Executar

### Fila de WhatsApp

Aplique `supabase/migrations/202612220001_whatsapp_queue.sql` no banco da escola depois das migrations existentes. Configure no ambiente do servidor as variáveis de [.env.example](.env.example) para a instância da RS9. `Z_API_CLIENT_TOKEN` é o token de segurança da conta. `SUPABASE_SERVICE_ROLE_KEY` é a chave privada do projeto da escola e `CRON_SECRET` é um segredo aleatório exclusivo do agendador.

O painel pode criar lotes com a sessão administrativa usando `POST /api/whatsapp/lotes` e JSON como o exemplo abaixo. Gere um UUID por disparo e reutilize o mesmo UUID ao repetir uma requisição interrompida. Cada lote aceita até 500 números brasileiros com DDD e uma mensagem de até 4.096 caracteres. Números repetidos no lote recebem uma única mensagem.

```json
{
  "loteId": "b308fb12-c8c9-41b3-a84e-2d92fba95755",
  "mensagem": "Lembrete da escola de futebol.",
  "telefones": ["(11) 99999-0000"]
}
```

Consulte `GET /api/whatsapp/lotes?loteId=<UUID>` com a mesma sessão administrativa. Cada destinatário tem um estado: `pending` (na fila), `sending` (reservado), `accepted` (Z-API retornou o ID da mensagem), `failed` (recusado) ou `review` (resultado incerto). O campo `stage` traz a confirmação do WhatsApp: 1 enviada, 2 entregue, 3 lida. Ele depende do webhook de status da Z-API, descrito abaixo.

Agende `GET /api/cron/whatsapp` a cada minuto, com o cabeçalho `Authorization: Bearer <CRON_SECRET>`. Na Vercel Pro ou Enterprise, incorpore [a configuração de cron](docs/vercel-cron.example.json) ao `vercel.json`. Em desenvolvimento ou em hospedagem com agendador externo, use a mesma rota. Para pausar, desative o agendamento.

Cada execução reserva no máximo um envio. A reserva e o intervalo mínimo de 60 segundos são compartilhados entre todos os lotes. Com HTTP 429, o envio volta à fila com espera progressiva e respeita o prazo indicado pela Z-API, até cinco tentativas. Uma reserva interrompida por mais de dois minutos passa para `review` na próxima execução. Confira esses casos na instância antes de criar outro disparo.

### Mensagens de aniversário

Aplique, em ordem, as migrations `202612220003` a `202612220007`. O [vercel.json](vercel.json) agenda o envio diário (`/api/cron/aniversariantes`) e o aviso diário para quem faz aniversário dali a 5 dias (`/api/cron/aniversariantes-antecipado`).

Cada família recebe um convite com imagem e o botão "Quero receber presente". O cupom é enviado quando o responsável toca no botão. Defina `Z_API_WEBHOOK_SECRET` com um segredo aleatório e cadastre na instância da Z-API:

- Ao receber: `https://<domínio>/api/whatsapp/recebido?token=<Z_API_WEBHOOK_SECRET>`
- Status da mensagem: `https://<domínio>/api/whatsapp/status?token=<Z_API_WEBHOOK_SECRET>`

`NEXT_PUBLIC_SITE_URL` precisa ser o endereço HTTPS público, pois a Z-API busca a imagem nele. O painel de comunicados mostra se o convite e o cupom foram enviados, entregues e lidos.

### Aplicativo

```bash
npm install
npm run dev
```

Abra `http://localhost:3000/inscricao`. O painel fica em `/admin/login`.

## Publicar na Vercel

Importe o repositório GitHub na Vercel e cadastre as mesmas variáveis de `.env.example`. Defina `NEXT_PUBLIC_SITE_URL` com o domínio final. O comando padrão de build é `npm run build`.

## Pendências antes da produção

- Adicionar a logo oficial como `public/logo-rs9.png` e substituir o marcador textual no componente `Brand`, preservando proporção e arte original.
- Submeter a versão `RS9-2026-01` do termo de responsabilidade e a obrigatoriedade da autorização de imagem à revisão jurídica antes da publicação.
- Definir contato oficial da escola e contato de privacidade nas variáveis correspondentes.
- Para volume público maior, complementar o honeypot com CAPTCHA/Turnstile e limitação de frequência na borda.
- Revisar juridicamente bases legais, prazo de retenção e processo de atendimento aos titulares conforme a LGPD.

Matrícula, categoria, turma, dias, horário e data de início ficam corretamente separados como dados administrativos.
