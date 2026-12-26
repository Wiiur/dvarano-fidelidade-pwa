# D'Varano Fidelidade — cartão de selos digital (PWA)

Cartão fidelidade digital da **D'Varano Sorvetes** (R. Jequitibás, 380 — Jardim Alvorada,
Nova Odessa/SP · todos os dias 11h–22h), feito como **PWA gratuito**: o cliente instala
na tela inicial do iPhone/Android **sem loja de aplicativos e sem pagar Apple Developer**.
Não é Apple/Google Wallet — é um app web instalável com a cara da loja
(turquesa/teal + laranja-vermelho + dourado).

## O que já funciona

- **Cartão de 10 selos**: 1 selo por compra de R$ 15 ou mais, prêmio de 1 casquinha ou
  picolé de até R$ 12, validade de 90 dias do primeiro selo, selo em dobro terça/quarta.
- **QR dinâmico rotativo** (renova a cada 30s, anti-print) para o caixa escanear,
  anel e barra de progresso, histórico de selos/resgates, nome/WhatsApp do cliente.
- **Promoções/notificações**: central de promoções no app com selo de não lidas;
  a loja lança promoção na Área da loja com botão para **WhatsApp** ou **99Food**;
  Notification API + service worker prontos para push.
- **Lembrete de proximidade**: com permissão de localização, mostra a distância da loja
  e avisa quando o cliente está perto (com o app aberto — ver limites).
- **Quadrado do Instagram**: tile grande para seguir
  [@dvaranosorvetes_alvorada](https://instagram.com/dvaranosorvetes_alvorada).
- **Cashback (em breve)**: módulo visual desativado + modelo de dados pronto
  (`features.cashback` em `js/config.js`).
- **Área da loja (PIN)**: escanear QR com a câmera (BarcodeDetector) ou digitar código,
  adicionar selo, resgatar prêmio, publicar promoção, configurações e estatísticas.
- **PWA completo**: manifest, service worker com cache offline, ícones, tela de instalação
  (Android) e instruções "Adicionar à Tela de Início" (iPhone).

## Como rodar

Sem build. Qualquer servidor estático:

```bash
cd dvarano-fidelidade
python3 -m http.server 8080
# abra http://localhost:8080
```

> Câmera, localização, notificações e instalação exigem **HTTPS** (ou localhost).

## Como publicar

- **GitHub Pages**: Settings → Pages → Deploy from branch `main` / root.
  URL fica `https://<usuario>.github.io/dvarano-fidelidade-pwa/`.
- **Cloudflare Pages**: conectar o repositório, sem comando de build, saída `/`.

Depois de publicar, gere um QR Code da URL e coloque no balcão + link na bio do Instagram.

## Configuração — itens EDITAR

Em `js/config.js` (e também na Área da loja → Configurações, salvo no aparelho):

| Item | O que fazer |
|---|---|
| `shop.food99Url` | Colar o **link oficial da loja no 99Food** (hoje vazio de propósito) |
| `shop.lat` / `shop.lng` | **Coordenadas exatas da loja** (hoje aproximadas de Nova Odessa, só demo) |
| `admin.defaultPin` | PIN inicial `1234` — **trocar** na Área da loja → Configurações |
| `push.vapidPublicKey` | Futuro: chave VAPID do backend para push real |

## Limites honestos desta versão (v1)

- **Dados locais**: selos, perfil e promoções ficam no `localStorage` do aparelho.
  O selo dado no caixa entra no cartão aberto naquele aparelho (demo/validação).
  Para clientes reais em vários aparelhos é preciso o backend (ver `docs/ARQUITETURA.md`).
- **Push real** para todos os clientes exige backend com VAPID/Web Push.
  Hoje a notificação dispara neste aparelho (app aberto/instalado).
- **Proximidade em segundo plano**: PWA não faz geofence com o app fechado como
  Apple/Google Wallet. O lembrete funciona com o app aberto ou ao abri-lo perto da loja.
- **PIN é trava de demonstração**, não segurança de verdade (fica no navegador).

## Roadmap

1. Validar na loja com QR no balcão (meta: 50 cartões instalados).
2. Backend Supabase (clientes, selos, promoções, push) — desenho em `docs/ARQUITETURA.md`.
3. Cashback: ligar `features.cashback` (ex.: 5% de volta, uso mínimo, validade).
4. Híbrido Wallet: assinar passes Apple/Google via terceiro ou conta Apple Developer
   quando o volume justificar; o backend continua o mesmo.
5. Multi-loja: vender o sistema para outros comércios locais por assinatura mensal.

## Estrutura

```
index.html            telas (Cartão, Promoções, Perto, Loja)
css/styles.css        design system da marca
js/config.js          configuração da loja (EDITAR)
js/app.js             lógica do app
sw.js                 service worker (offline + push-ready)
manifest.webmanifest  instalação PWA
icons/                ícones do app
docs/ARQUITETURA.md   backend, cashback, LGPD e multi-tenant
```
