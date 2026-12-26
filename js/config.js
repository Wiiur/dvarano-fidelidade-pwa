// ============================================================
// D'Varano Fidelidade — CONFIGURAÇÃO DA LOJA
// Edite os itens marcados EDITAR antes de divulgar aos clientes.
// ============================================================
window.DVARANO_CONFIG = {
  shop: {
    name: "D'Varano Sorvetes",
    address: "R. Jequitibás, 380 — Jardim Alvorada, Nova Odessa/SP",
    hours: "Todos os dias, 11h às 22h",
    whatsapp: "5519991897778", // (19) 99189-7778
    instagram: "https://instagram.com/dvaranosorvetes_alvorada",
    instagramHandle: "@dvaranosorvetes_alvorada",
    // EDITAR: cole aqui o link oficial da loja no 99Food.
    // Enquanto estiver vazio, o botão 99Food mostra aviso de configuração.
    food99Url: "",
    // EDITAR: coordenadas exatas da loja (Google Maps > botão direito > copiar).
    // Valor abaixo é aproximado de Nova Odessa, só para demonstração.
    lat: -22.7899,
    lng: -47.2947,
    coordsArePlaceholder: true,
    proximityRadiusMeters: 600
  },
  loyalty: {
    stampsTotal: 10,
    minPurchaseBRL: 15,
    reward: "1 casquinha ou picolé de até R$ 12",
    expiryDays: 90,
    doubleStampDays: [2, 3] // terça e quarta (0=domingo)
  },
  admin: {
    // EDITAR: troque o PIN no painel Admin > Configurações (fica salvo no aparelho).
    // Este é apenas o PIN inicial de demonstração.
    defaultPin: "1234"
  },
  features: {
    cashback: false, // futuro: ligar quando o módulo de cashback entrar
    pushBackend: false // futuro: true quando houver backend + VAPID
  },
  push: {
    // EDITAR (futuro): chave pública VAPID do backend de push.
    // Sem backend, notificações funcionam dentro do app e via
    // Notification API com o app aberto/instalado.
    vapidPublicKey: ""
  }
};
