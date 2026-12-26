# Arquitetura — do PWA local ao sistema completo

## Hoje (v1)

PWA estático (HTML/CSS/JS, sem build) + `localStorage`. Serve para validar
design, fluxo de selos, promoções e proximidade na loja sem custo de servidor.

## Backend recomendado (v2): Supabase

Postgres + Auth + Edge Functions + Row Level Security. Multi-tenant desde o início
para poder vender para outros comércios depois.

### Tabelas

```sql
tenants        (id, name, slug, brand jsonb, whatsapp, instagram, food99_url,
                lat, lng, proximity_radius_m, plan, created_at)
customers      (id, tenant_id, name, phone, consent_at, created_at)
loyalty_cards  (id, tenant_id, customer_id, member_code unique,
                stamps int, cycle_started_at, expires_at, status)
stamp_events   (id, tenant_id, card_id, type 'stamp'|'redeem'|'expire',
                amount_cents, staff_id, created_at)
promotions     (id, tenant_id, title, body, cta 'whatsapp'|'food99'|'instagram',
                starts_at, ends_at, created_by)
push_subscriptions (id, tenant_id, customer_id, endpoint, keys jsonb, user_agent)
cashback_wallets   (id, tenant_id, customer_id, balance_cents)
cashback_ledger    (id, tenant_id, wallet_id, type 'earn'|'burn'|'expire',
                    amount_cents, order_ref, expires_at, created_at)
staff          (id, tenant_id, name, pin_hash, role 'cashier'|'admin')
```

Regras no servidor (nunca confiar no navegador):
- Selo só entra com sessão de funcionário + código rotativo válido (janela de 30s,
  assinatura HMAC do `member_code + janela` com segredo do tenant).
- Compra mínima, selo em dobro por dia da semana e validade de 90 dias validados na função.
- Resgate zera o ciclo e registra `stamp_events.type = 'redeem'`.
- RLS: cliente só lê o próprio cartão; funcionário só acessa o próprio tenant.

### Push real (Web Push / VAPID)

1. Gerar par de chaves VAPID e guardar a privada só no servidor.
2. No PWA, `pushManager.subscribe({ applicationServerKey })` após o cliente aceitar.
3. Ao publicar promoção, Edge Function envia para `push_subscriptions` do tenant.
4. iPhone: push web só funciona com o PWA **instalado** na tela inicial (iOS 16.4+).

### Proximidade

PWA não tem geofence em segundo plano. Opções futuras, em ordem de custo:
1. Lembrete ao abrir o app perto da loja (já funciona).
2. Push segmentado por bairro/horário (ex.: sexta 17h para quem mora perto).
3. Passes Apple/Google Wallet com localização (híbrido via terceiro ou conta própria),
   que mostram o cartão na tela de bloqueio perto da loja.

## Cashback (módulo futuro, já desenhado)

- Feature flag: `features.cashback` em `js/config.js` (hoje `false`).
- Regra sugerida para validar: **5% de volta** em compras acima de R$ 15,
  uso a partir de R$ 5 de saldo, validade de 60 dias, não acumula com prêmio de selos
  na mesma compra.
- Saldo nunca é editado direto: só via `cashback_ledger` (earn/burn/expire),
  com `balance_cents` como cache recalculável.
- UI já existe desativada ("Cashback — em breve" + saldo R$ 0,00).

## LGPD

- Consentimento explícito no cadastro (checkbox já presente), finalidade única:
  programa de fidelidade e promoções da loja.
- Coletar o mínimo: nome + WhatsApp. Localização só com opt-in, sem armazenar trilha.
- Direitos: sair do programa e apagar dados pelo WhatsApp da loja; no backend,
  exclusão apaga `customers` e anonimiza eventos financeiros agregados.
- QR do cliente não carrega CPF nem dado pessoal — só código de membro rotativo.

## Multi-tenant (vender para outros comércios)

- Cada loja = 1 `tenant` com marca própria (cores/logo), regras próprias e slug
  (`/loja/<slug>` ou subdomínio).
- Planos sugeridos: Essencial R$ 49/mês (selos + promoções), Completo R$ 79/mês
  (+ push, cashback, relatórios). Custo marginal por loja: próximo de zero.
- O PWA atual vira o template: `js/config.js` passa a vir do banco por tenant.
