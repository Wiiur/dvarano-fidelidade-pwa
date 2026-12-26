/* D'Varano Fidelidade PWA — v1 (dados locais neste aparelho)
   Arquitetura pronta para backend: ver docs/ARQUITETURA.md */
(function () {
  "use strict";
  const CFG = window.DVARANO_CONFIG;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const KEY = "dvarano-fidelidade-v1";

  // ---------- Estado ----------
  const seedPromos = [
    {
      id: "promo-boas-vindas",
      title: "Bem-vindo ao clube D'Varano",
      text: "Junte 10 selos (1 por compra de R$ 15 ou mais) e ganhe 1 casquinha ou picolé de até R$ 12. Terça e quarta o selo vale em dobro!",
      cta: "whatsapp",
      createdAt: Date.now() - 86400000
    },
    {
      id: "promo-delivery",
      title: "Não quer sair de casa?",
      text: "Peça seu sorvete, açaí ou milkshake pelo delivery e continue juntando selos na próxima visita à loja.",
      cta: "food99",
      createdAt: Date.now() - 43200000
    }
  ];
  const defaultState = () => ({
    profile: { name: "", phone: "", consent: false },
    memberId: "DV-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
    stamps: 0,
    cycleStartedAt: null,
    history: [],
    promos: seedPromos.slice(),
    readPromos: [],
    settings: {
      food99Url: CFG.shop.food99Url,
      lat: CFG.shop.lat,
      lng: CFG.shop.lng,
      radius: CFG.shop.proximityRadiusMeters,
      pin: CFG.admin.defaultPin
    },
    cashback: { balanceCents: 0, ledger: [] }, // módulo futuro (feature flag)
    geoOptIn: false,
    nearNotifiedAt: 0
  });
  let state;
  try {
    state = Object.assign(defaultState(), JSON.parse(localStorage.getItem(KEY) || "{}"));
    state.settings = Object.assign(defaultState().settings, state.settings || {});
    state.profile = Object.assign(defaultState().profile, state.profile || {});
    if (!Array.isArray(state.promos) || !state.promos.length) state.promos = seedPromos.slice();
  } catch (e) { state = defaultState(); }
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  // ---------- Utilidades ----------
  const fmtDate = (ts) => new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) +
    " · " + new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4200);
  }
  const whatsLink = (text) => "https://wa.me/" + CFG.shop.whatsapp +
    (text ? "?text=" + encodeURIComponent(text) : "");
  function ctaLink(cta) {
    if (cta === "whatsapp") return { href: whatsLink("Olá! Vim pelo cartão fidelidade da D'Varano e quero fazer um pedido."), label: "Pedir no WhatsApp" };
    if (cta === "food99") {
      return state.settings.food99Url
        ? { href: state.settings.food99Url, label: "Pedir no 99Food" }
        : { href: whatsLink("Olá! Quero fazer um pedido."), label: "Pedir agora (99Food em configuração)" };
    }
    if (cta === "instagram") return { href: CFG.shop.instagram, label: "Ver no Instagram" };
    return null;
  }

  // ---------- Navegação ----------
  function showView(id) {
    $$(".view").forEach((v) => v.classList.toggle("active", v.id === id));
    $$(".bottom-nav button").forEach((b) => b.classList.toggle("active", b.dataset.view === id));
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (id === "view-promos") markPromosRead();
  }
  $$(".bottom-nav button").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));
  $("#bellBtn").addEventListener("click", () => showView("view-promos"));

  // ---------- Status aberto/fechado ----------
  function renderOpenStatus() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const open = mins >= 11 * 60 && mins < 22 * 60;
    const el = $("#openStatus");
    el.textContent = open ? "Aberto agora · até 22h" : "Fechado agora · abre às 11h";
    el.classList.toggle("closed", !open);
  }

  // ---------- Cartão de selos ----------
  const coneSvg = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 21h18l-9 20z" fill="currentColor" opacity=".85"/><circle cx="24" cy="15" r="8" fill="currentColor"/></svg>';
  function expiryDate() {
    if (!state.cycleStartedAt) return null;
    return state.cycleStartedAt + CFG.loyalty.expiryDays * 86400000;
  }
  function renderCard() {
    const total = CFG.loyalty.stampsTotal;
    const n = Math.min(state.stamps, total);
    $("#cardName").textContent = state.profile.name || "Cliente D'Varano";
    $("#memberCode").textContent = state.memberId;
    $("#ringText").textContent = n + "/" + total;
    const circumference = 169.6;
    $("#ringFg").style.strokeDashoffset = String(circumference * (1 - n / total));
    $("#progressBar").style.width = (n / total * 100) + "%";
    const wrap = $("#stamps");
    wrap.innerHTML = "";
    for (let i = 1; i <= total; i++) {
      const d = document.createElement("div");
      d.className = "stamp" + (i <= n ? " on" : "") + (i === total ? " reward" : "");
      d.innerHTML = i <= n || i === total ? coneSvg : String(i);
      d.setAttribute("aria-label", "Selo " + i + (i <= n ? " coletado" : ""));
      wrap.appendChild(d);
    }
    const missing = total - n;
    $("#cardStatus").innerHTML = n >= total
      ? "<strong>Cartão completo!</strong> Mostre no caixa e resgate: " + esc(CFG.loyalty.reward) + "."
      : "Faltam <strong>" + missing + (missing === 1 ? " selo" : " selos") + "</strong> para ganhar " + esc(CFG.loyalty.reward) + ".";
    const exp = expiryDate();
    $("#expiryText").textContent = exp
      ? "Selos deste ciclo valem até " + new Date(exp).toLocaleDateString("pt-BR") + " (" + CFG.loyalty.expiryDays + " dias do primeiro selo)."
      : "Validade: " + CFG.loyalty.expiryDays + " dias a partir do primeiro selo. Terça e quarta: selo em dobro.";
    // histórico
    const list = $("#historyList");
    list.innerHTML = state.history.length
      ? state.history.slice().reverse().slice(0, 20).map((h) =>
          "<li><div>" + esc(h.label) + "<small>" + fmtDate(h.at) + "</small></div>" +
          '<span class="amount">' + esc(h.amount) + "</span></li>").join("")
      : '<li class="empty">Nenhum selo ainda. Faça uma compra de R$ 15 ou mais e mostre seu QR no caixa.</li>';
    $("#cashBalance").textContent = (state.cashback.balanceCents / 100)
      .toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  // ---------- QR dinâmico rotativo ----------
  let qrSecondsLeft = 30;
  function rotatingCode() {
    const windowId = Math.floor(Date.now() / 30000);
    let hash = 0;
    const seed = state.memberId + ":" + windowId;
    for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
    return state.memberId + "-" + Math.abs(hash).toString(36).toUpperCase().slice(0, 6);
  }
  function drawQr() {
    const payload = JSON.stringify({ app: "dvarano-fidelidade", member: state.memberId, code: rotatingCode(), ts: Date.now() });
    const canvas = $("#qrCanvas");
    if (window.QRCode && QRCode.toCanvas) {
      QRCode.toCanvas(canvas, payload, { width: 196, margin: 1, color: { dark: "#063f3d", light: "#ffffff" } },
        (err) => { if (err) drawQrFallback(canvas); });
    } else drawQrFallback(canvas);
    qrSecondsLeft = 30;
    $("#qrCountdown").textContent = "30";
  }
  function drawQrFallback(canvas) {
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 196, 196);
    ctx.fillStyle = "#063f3d"; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Código do cliente", 98, 88);
    ctx.font = "bold 20px monospace";
    ctx.fillText(state.memberId, 98, 118);
  }
  setInterval(() => {
    qrSecondsLeft -= 1;
    if (qrSecondsLeft <= 0) drawQr();
    else $("#qrCountdown").textContent = String(qrSecondsLeft);
  }, 1000);
  $("#refreshQr").addEventListener("click", drawQr);

  // ---------- Perfil ----------
  function renderProfile() {
    const f = $("#profileForm");
    f.name.value = state.profile.name || "";
    f.phone.value = state.profile.phone || "";
    f.consent.checked = !!state.profile.consent;
  }
  $("#profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    state.profile = { name: f.name.value.trim(), phone: f.phone.value.trim(), consent: f.consent.checked };
    save(); renderCard(); renderAdmin();
    toast("Dados salvos. Bom te ver por aqui" + (state.profile.name ? ", " + state.profile.name.split(" ")[0] : "") + "!");
  });

  // ---------- Promoções / notificações ----------
  function unreadCount() {
    return state.promos.filter((p) => !state.readPromos.includes(p.id)).length;
  }
  function renderBadges() {
    const n = unreadCount();
    ["#bellBadge", "#promoBadge"].forEach((sel) => {
      const b = $(sel); b.textContent = String(n); b.hidden = n === 0;
    });
  }
  function renderPromos() {
    $("#promoFeed").innerHTML = state.promos.slice().reverse().map((p) => {
      const cta = ctaLink(p.cta);
      return '<article class="promo"><span class="tag">Promoção D\'Varano</span>' +
        "<h3>" + esc(p.title) + "</h3><p>" + esc(p.text) + "</p>" +
        (cta ? '<a class="btn btn-cta" target="_blank" rel="noopener" href="' + esc(cta.href) + '">' + esc(cta.label) + "</a>" : "") +
        "<time>" + fmtDate(p.createdAt) + "</time></article>";
    }).join("");
    renderBadges();
  }
  function markPromosRead() {
    state.readPromos = state.promos.map((p) => p.id);
    save(); renderBadges();
  }
  function notify(title, body) {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    const opts = { body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "dvarano-" + Date.now() };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)).catch(() => new Notification(title, opts));
    } else new Notification(title, opts);
    return true;
  }
  function renderNotifStatus() {
    const el = $("#notifStatus");
    if (!("Notification" in window)) el.textContent = "Este navegador não suporta notificações. As promoções continuam aparecendo aqui no app.";
    else if (Notification.permission === "granted") el.textContent = "Notificações ativadas neste aparelho. Promoções novas aparecem aqui e como aviso do celular (com o app instalado).";
    else if (Notification.permission === "denied") el.textContent = "Notificações bloqueadas no navegador. Libere nas configurações do site para receber avisos.";
    else el.textContent = "Ative para ser avisado das promoções. Sem spam: só novidade da loja.";
  }
  $("#notifBtn").addEventListener("click", async () => {
    if (!("Notification" in window)) { toast("Este navegador não suporta notificações."); return; }
    const perm = await Notification.requestPermission();
    renderNotifStatus();
    if (perm === "granted") { notify("D'Varano Fidelidade", "Notificações ativadas! Fique de olho nas promoções."); toast("Notificações ativadas!"); }
    else toast("Permissão não concedida. As promoções seguem aqui no app.");
  });
  $("#notifTest").addEventListener("click", () => {
    if (notify("Promoção D'Varano", "Teste: hoje tem selo em dobro na loja. Passa aqui!")) toast("Notificação de teste enviada.");
    else toast("Ative as notificações primeiro para receber o teste.");
  });

  // ---------- Proximidade ----------
  function haversineMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000, rad = (d) => d * Math.PI / 180;
    const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }
  function fmtDistance(m) {
    return m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(1).replace(".", ",") + " km";
  }
  function checkProximity(distanceMeters, simulated) {
    $("#distanceText").textContent = fmtDistance(distanceMeters);
    const radius = Number(state.settings.radius) || CFG.shop.proximityRadiusMeters;
    const near = distanceMeters <= radius;
    $("#geoStatus").textContent = near
      ? "Você está a " + fmtDistance(distanceMeters) + " da loja" + (simulated ? " (simulação)" : "") + ". Que tal um sorvete?"
      : "Você está a " + fmtDistance(distanceMeters) + " da loja. O lembrete dispara a menos de " + fmtDistance(radius) + ".";
    if (near) {
      $("#nearText").textContent = "A loja fica a " + fmtDistance(distanceMeters) + " de você e está aberta até 22h. Seu cartão tem " +
        state.stamps + " de " + CFG.loyalty.stampsTotal + " selos.";
      $("#nearBanner").hidden = false;
      const cooldown = 3 * 3600000;
      if (simulated || Date.now() - state.nearNotifiedAt > cooldown) {
        state.nearNotifiedAt = Date.now(); save();
        notify("Você está perto da D'Varano!", "Passa aqui: faltam " +
          Math.max(0, CFG.loyalty.stampsTotal - state.stamps) + " selos para o seu prêmio.");
      }
    }
    return near;
  }
  let watchId = null;
  $("#geoBtn").addEventListener("click", () => {
    if (!("geolocation" in navigator)) { toast("Este aparelho não suporta localização."); return; }
    state.geoOptIn = true; save();
    $("#geoStatus").textContent = "Buscando sua localização…";
    const onPos = (pos) => checkProximity(haversineMeters(
      pos.coords.latitude, pos.coords.longitude,
      Number(state.settings.lat), Number(state.settings.lng)), false);
    const onErr = () => { $("#geoStatus").textContent = "Não consegui acessar a localização. Verifique a permissão do navegador."; };
    navigator.geolocation.getCurrentPosition(onPos, onErr, { enableHighAccuracy: true, timeout: 12000 });
    if (watchId === null) watchId = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: false, maximumAge: 60000 });
    toast("Lembrete de proximidade ativado (com o app aberto).");
  });
  $("#geoSimulate").addEventListener("click", () => {
    checkProximity(280, true);
    showView("view-card");
    toast("Simulação: você está a 280 m da D'Varano.");
  });
  $("#nearDismiss").addEventListener("click", () => { $("#nearBanner").hidden = true; });

  // ---------- Links fixos ----------
  function renderLinks() {
    $("#nearWhats").href = whatsLink("Olá! Estou perto da loja e quero fazer um pedido.");
    $("#whatsBtn2").href = whatsLink("Olá! Vim pelo cartão fidelidade e quero fazer um pedido.");
    $("#routeBtn").href = "https://www.google.com/maps/dir/?api=1&destination=" +
      encodeURIComponent(CFG.shop.address);
  }

  // ---------- Instalação PWA ----------
  let deferredInstall = null;
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (isStandalone) $("#installCard").hidden = true;
  else if (isIos) $("#installHint").textContent =
    "No iPhone: toque em Compartilhar (quadrado com seta) e depois em “Adicionar à Tela de Início”.";
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; });
  $("#installBtn").addEventListener("click", async () => {
    if (deferredInstall) {
      deferredInstall.prompt();
      const choice = await deferredInstall.userChoice;
      if (choice.outcome === "accepted") { $("#installCard").hidden = true; toast("App instalado! Agora é só abrir pela tela inicial."); }
      deferredInstall = null;
    } else if (isIos) toast("No iPhone: Compartilhar → Adicionar à Tela de Início.");
    else toast("Use o menu do navegador: “Instalar app” ou “Adicionar à tela inicial”.");
  });

  // ---------- Admin ----------
  let adminUnlocked = false;
  function renderAdmin() {
    const totalStamps = state.history.filter((h) => h.type === "stamp").length;
    const rewards = state.history.filter((h) => h.type === "redeem").length;
    $("#adminStats").innerHTML =
      '<div class="stat"><strong>' + state.stamps + "/" + CFG.loyalty.stampsTotal + "</strong><span>selos do cartão atual</span></div>" +
      '<div class="stat"><strong>' + totalStamps + "</strong><span>selos dados (aparelho)</span></div>" +
      '<div class="stat"><strong>' + rewards + "</strong><span>prêmios resgatados</span></div>";
    $("#customerList").innerHTML =
      "<li><div>" + esc(state.profile.name || "Cliente sem nome") +
      "<small>" + esc(state.memberId) + (state.profile.phone ? " · " + esc(state.profile.phone) : "") +
      "</small></div><span class=\"amount\">" + state.stamps + " selos</span></li>";
    const f = $("#settingsForm");
    f.food99Url.value = state.settings.food99Url || "";
    f.lat.value = state.settings.lat;
    f.lng.value = state.settings.lng;
    f.radius.value = state.settings.radius;
  }
  $("#pinForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (e.target.pin.value.trim() === String(state.settings.pin)) {
      adminUnlocked = true;
      $("#pinForm").hidden = true;
      $("#adminArea").hidden = false;
      renderAdmin();
      toast("Bem-vindo à área da loja.");
    } else toast("PIN incorreto. Tente de novo.");
    e.target.pin.value = "";
  });
  $("#logoutBtn").addEventListener("click", () => {
    adminUnlocked = false;
    $("#pinForm").hidden = false;
    $("#adminArea").hidden = true;
    stopScan();
  });

  function parseCode(raw) {
    const text = String(raw || "").trim();
    try { const j = JSON.parse(text); if (j.member) return j.member; } catch (e) { /* texto puro */ }
    const m = text.toUpperCase().match(/DV-[A-Z0-9]+/);
    return m ? m[0] : text.toUpperCase();
  }
  function feedback(msg) { $("#adminFeedback").textContent = msg; toast(msg); }

  function addStamp() {
    if (!adminUnlocked) return;
    const code = parseCode($("#manualCode").value);
    if (code && code !== state.memberId) {
      feedback("Código " + code + " não é deste aparelho. Nesta versão demo, selo só entra no cartão aberto aqui; com backend, entra no cartão do cliente.");
      return;
    }
    const value = parseFloat(String($("#purchaseValue").value).replace(",", "."));
    if (!isNaN(value) && value < CFG.loyalty.minPurchaseBRL) {
      feedback("Compra de R$ " + value.toFixed(2).replace(".", ",") + " abaixo de R$ " + CFG.loyalty.minPurchaseBRL + ": sem selo desta vez.");
      return;
    }
    if (state.stamps >= CFG.loyalty.stampsTotal) {
      feedback("Cartão já completo! Resgate o prêmio antes de dar novos selos.");
      return;
    }
    const doubleDay = CFG.loyalty.doubleStampDays.includes(new Date().getDay());
    const gain = Math.min(doubleDay ? 2 : 1, CFG.loyalty.stampsTotal - state.stamps);
    if (!state.cycleStartedAt) state.cycleStartedAt = Date.now();
    state.stamps += gain;
    state.history.push({
      type: "stamp",
      label: "Selo adicionado" + (doubleDay ? " (dia de selo em dobro)" : "") +
        (!isNaN(value) ? " · compra de R$ " + value.toFixed(2).replace(".", ",") : ""),
      amount: "+" + gain,
      at: Date.now()
    });
    save(); renderCard(); renderAdmin();
    feedback("Selo registrado! Agora são " + state.stamps + " de " + CFG.loyalty.stampsTotal + ".");
    animateStamps();
  }
  function redeem() {
    if (!adminUnlocked) return;
    if (state.stamps < CFG.loyalty.stampsTotal) {
      feedback("Ainda faltam " + (CFG.loyalty.stampsTotal - state.stamps) + " selos para o prêmio.");
      return;
    }
    state.stamps = 0;
    state.cycleStartedAt = null;
    state.history.push({ type: "redeem", label: "Prêmio resgatado: " + CFG.loyalty.reward, amount: "🎁", at: Date.now() });
    save(); renderCard(); renderAdmin();
    feedback("Prêmio resgatado! Cartão zerado para o próximo ciclo.");
  }
  $("#addStampBtn").addEventListener("click", addStamp);
  $("#redeemBtn").addEventListener("click", redeem);

  // Scanner de câmera (BarcodeDetector quando disponível)
  let scanStream = null, scanRaf = null;
  async function startScan() {
    const video = $("#scanVideo");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      feedback("Câmera não disponível aqui. Digite o código do cliente manualmente.");
      return;
    }
    try {
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      video.srcObject = scanStream;
      video.hidden = false;
      await video.play();
      $("#scanBtn").hidden = true;
      $("#scanStop").hidden = false;
      if ("BarcodeDetector" in window) {
        const detector = new BarcodeDetector({ formats: ["qr_code"] });
        const tick = async () => {
          if (!scanStream) return;
          try {
            const codes = await detector.detect(video);
            if (codes.length) {
              $("#manualCode").value = parseCode(codes[0].rawValue);
              feedback("QR lido: " + $("#manualCode").value + ". Confira o valor e toque em Adicionar selo.");
              stopScan();
              return;
            }
          } catch (e) { /* segue tentando */ }
          scanRaf = requestAnimationFrame(tick);
        };
        tick();
      } else {
        feedback("Câmera aberta, mas este navegador não lê QR automaticamente. Digite o código do cliente.");
      }
    } catch (e) {
      feedback("Não consegui abrir a câmera (permissão negada?). Digite o código manualmente.");
    }
  }
  function stopScan() {
    if (scanRaf) cancelAnimationFrame(scanRaf);
    scanRaf = null;
    if (scanStream) scanStream.getTracks().forEach((t) => t.stop());
    scanStream = null;
    $("#scanVideo").hidden = true;
    $("#scanBtn").hidden = false;
    $("#scanStop").hidden = true;
  }
  $("#scanBtn").addEventListener("click", startScan);
  $("#scanStop").addEventListener("click", stopScan);

  $("#promoForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const promo = {
      id: "promo-" + Date.now(),
      title: f.title.value.trim(),
      text: f.text.value.trim(),
      cta: f.cta.value,
      createdAt: Date.now()
    };
    state.promos.push(promo);
    save(); renderPromos();
    if (f.notify.checked) notify("Promoção D'Varano: " + promo.title, promo.text);
    f.reset(); f.notify.checked = true;
    feedback("Promoção publicada! Ela já aparece na aba Promoções.");
  });

  $("#settingsForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    state.settings.food99Url = f.food99Url.value.trim();
    const lat = parseFloat(String(f.lat.value).replace(",", "."));
    const lng = parseFloat(String(f.lng.value).replace(",", "."));
    const radius = parseInt(f.radius.value, 10);
    if (!isNaN(lat)) state.settings.lat = lat;
    if (!isNaN(lng)) state.settings.lng = lng;
    if (!isNaN(radius) && radius > 0) state.settings.radius = radius;
    if (f.newPin.value.trim()) state.settings.pin = f.newPin.value.trim();
    f.newPin.value = "";
    save(); renderPromos(); renderAdmin();
    toast("Configurações salvas neste aparelho.");
  });

  // ---------- Animação de entrada (GSAP se disponível) ----------
  function animateStamps() {
    if (window.gsap && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.fromTo(".stamp.on", { scale: .6 }, { scale: 1, duration: .5, ease: "back.out(2.2)", stagger: .05 });
    }
  }
  function introAnimation() {
    if (window.gsap && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.from(".hero > *", { y: 22, autoAlpha: 0, duration: .7, ease: "power3.out", stagger: .09 });
      gsap.from(".loyalty-card", { y: 34, autoAlpha: 0, duration: .85, ease: "power3.out", delay: .25 });
      gsap.from(".stamp", { scale: .5, autoAlpha: 0, duration: .5, ease: "back.out(2)", stagger: .045, delay: .55 });
    }
  }

  // ---------- Service worker ----------
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* offline opcional */ });
  }

  // ---------- Init ----------
  renderOpenStatus();
  setInterval(renderOpenStatus, 60000);
  renderProfile();
  renderCard();
  renderPromos();
  renderNotifStatus();
  renderLinks();
  renderAdmin();
  drawQr();
  introAnimation();
  save();

  // ---------- Auto-teste (?test=1) ----------
  if (new URLSearchParams(location.search).has("test")) {
    const results = [];
    const check = (name, ok) => results.push((ok ? "PASS" : "FAIL") + " " + name);
    try {
      check("stamps-rendered", $$(".stamp").length === CFG.loyalty.stampsTotal);
      check("qr-canvas", !!$("#qrCanvas"));
      check("member-code", $("#memberCode").textContent.startsWith("DV-"));
      check("promos-seeded", state.promos.length >= 2);
      check("instagram-tile", !!$(".tile-insta"));
      check("cashback-tile", !!$(".tile-cashback"));
      check("manifest-link", !!$('link[rel="manifest"]'));
      // fluxo de selo via admin
      adminUnlocked = true;
      const before = state.stamps;
      $("#manualCode").value = state.memberId;
      $("#purchaseValue").value = "20";
      addStamp();
      check("stamp-flow", state.stamps > before);
      // promoção nova
      const promoBefore = state.promos.length;
      state.promos.push({ id: "promo-test", title: "Teste", text: "Teste", cta: "whatsapp", createdAt: Date.now() });
      renderPromos();
      check("promo-create", state.promos.length === promoBefore + 1 && $$(".promo").length === state.promos.length);
      state.promos = state.promos.filter((p) => p.id !== "promo-test");
      renderPromos();
      // proximidade simulada
      check("proximity-sim", checkProximity(280, true) === true && !$("#nearBanner").hidden);
      check("distance-calc", haversineMeters(-22.7899, -47.2947, -22.7899, -47.2947) < 1);
    } catch (err) {
      results.push("FAIL exception " + err.message);
    }
    const el = $("#testReport");
    el.hidden = false;
    el.textContent = results.join("\n");
    document.title = results.some((r) => r.startsWith("FAIL")) ? "TEST FAIL" : "TEST PASS";
  }
})();
